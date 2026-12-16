import { PrismaService } from '../../database/prisma.service';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { hash } from 'argon2';
import { ContractsController } from '../../contracts/contracts.controller';
import { ContractsService } from '../../contracts/contracts.service';
import { InvoicesController } from '../../invoices/invoices.controller';
import { InvoicesService } from '../../invoices/invoices.service';
import { RoomsController } from '../../rooms/rooms.controller';
import { RoomsService } from '../../rooms/rooms.service';
import { UploadService } from '../../upload/upload.service';
import {
  type RefreshTokenState,
  UsersService,
} from '../../users/users.service';
import { AuthController } from '../auth.controller';
import { AuthService, REFRESH_GRACE_MS } from '../auth.service';
import { JwtStrategy } from '../strategies/jwt.strategy';
import { RefreshStrategy } from '../strategies/refresh.strategy';
import { SecurityLogModule } from '../../security/security-log.module';
import {
  SecurityLog,
  type SecurityEvent,
} from '../../security/security-log.service';

type TokenPair = { access_token: string; refresh_token: string };

/** Access token from the body, refresh token from the httpOnly cookie. */
function withCookie(response: request.Response): TokenPair {
  const cookies = ([] as string[]).concat(response.headers['set-cookie'] ?? []);
  const refresh = cookies
    .find((cookie) => cookie.startsWith('ea_refresh='))
    ?.split(';')[0]
    .slice('ea_refresh='.length);
  if (!refresh) throw new Error('Missing refresh cookie');
  return { access_token: response.body.access_token, refresh_token: refresh };
}

describe('Apartment resource access', () => {
  const secret = 'resource-access-test-only';
  const refreshSecret = 'refresh-test-only';
  const tenantA = '00000000-0000-4000-8000-000000000001';
  const tenantB = '00000000-0000-4000-8000-000000000002';
  const admin = '00000000-0000-4000-8000-000000000003';
  const recordA = {
    _id: '00000000-0000-4000-8000-000000000011',
    tenantId: tenantA,
  };
  const recordB = {
    _id: '00000000-0000-4000-8000-000000000012',
    tenantId: tenantB,
  };
  const records = [recordA, recordB];

  type Filter = { id: string; tenantId?: string };
  const room = { id: '00000000-0000-4000-8000-000000000099', amenities: [] };
  const lookup = (filter: Filter) => {
    const record = records.find(
      (record) =>
        record._id === filter.id &&
        (filter.tenantId === undefined || record.tenantId === filter.tenantId),
    );
    return record
      ? {
          ...record,
          id: record._id,
          status: 'pending',
          room,
          tenant: { id: record.tenantId },
          contractId: record._id,
          updatedAt: new Date('2026-01-01'),
        }
      : null;
  };
  const findFirst = jest.fn(async ({ where }: { where: Filter }) =>
    lookup(where),
  );
  const updateInvoice = jest.fn(async ({ where }: { where: Filter }) => ({
    count: lookup(where) ? 1 : 0,
  }));
  const uploadImage = jest.fn(async () => ({
    secure_url: 'https://example.invalid/slip.png',
    public_id: 'test-slip',
  }));
  const deleteImage = jest.fn(async () => undefined);
  const rooms = [
    { _id: '00000000-0000-4000-8000-000000000021', roomNumber: '101' },
  ];
  const jwt = new JwtService({ secret });
  const token = (sub: string, role = 'tenant') =>
    jwt.sign({ sub, role, version: sub === tenantA ? user.sessionVersion : 0 });
  const credentials = {
    email: 'tenant@example.invalid',
    password: 'test-password',
  };
  const user = {
    _id: tenantA,
    email: credentials.email,
    role: 'tenant',
    passwordHash: '',
    sessionVersion: 0,
    refreshTokenHash: null as string | null,
    previousRefreshTokenHash: null as string | null,
    refreshTokenId: null as string | null,
    refreshFamilyId: null as string | null,
    refreshRotatedAt: null as Date | null,
  };
  let app: INestApplication<App>;
  const events: SecurityEvent[] = [];

  beforeAll(async () => {
    user.passwordHash = await hash(credentials.password);
    const moduleRef = await Test.createTestingModule({
      imports: [
        SecurityLogModule,
        PassportModule,
        ConfigModule.forRoot({
          ignoreEnvFile: true,
          skipProcessEnv: true,
          load: [
            () => ({
              JWT_ACCESS_SECRET: secret,
              JWT_REFRESH_SECRET: refreshSecret,
            }),
          ],
        }),
      ],
      controllers: [
        AuthController,
        InvoicesController,
        ContractsController,
        RoomsController,
      ],
      providers: [
        AuthService,
        JwtService,
        JwtStrategy,
        RefreshStrategy,
        InvoicesService,
        ContractsService,
        UsersService,
        {
          provide: PrismaService,
          useValue: {
            $transaction: async (write: (tx: unknown) => Promise<unknown>) =>
              write({
                invoice: { updateMany: updateInvoice },
                invoiceReviewEvent: { create: jest.fn() },
              }),
            invoice: {
              findFirst,
              findMany: async () =>
                records.map((record) => lookup({ id: record._id })),
              updateMany: updateInvoice,
            },
            contract: { findFirst },
            user: {
              findUnique: async ({
                where,
              }: {
                where: { id?: string; email?: string };
              }) => {
                if (where.email || where.id === tenantA)
                  return { ...user, id: user._id };
                if (where.id === tenantB || where.id === admin)
                  return {
                    ...user,
                    id: where.id,
                    sessionVersion: 0,
                    role: where.id === admin ? 'admin' : 'tenant',
                  };
                return null;
              },
              updateMany: async ({
                where,
                data,
              }: {
                where: {
                  id: string;
                  refreshTokenHash?: string;
                  refreshFamilyId?: string;
                  sessionVersion?: number;
                };
                data: Partial<RefreshTokenState> & {
                  refreshTokenHash: string | null;
                  sessionVersion?: { increment: number };
                };
              }) => {
                if (
                  where.id !== user._id ||
                  (where.sessionVersion !== undefined &&
                    where.sessionVersion !== user.sessionVersion) ||
                  (where.refreshFamilyId !== undefined &&
                    where.refreshFamilyId !== user.refreshFamilyId) ||
                  (where.refreshTokenHash !== undefined &&
                    where.refreshTokenHash !== user.refreshTokenHash)
                )
                  return { count: 0 };
                const { sessionVersion, ...state } = data;
                Object.assign(user, state);
                if (sessionVersion)
                  user.sessionVersion += sessionVersion.increment;
                return { count: 1 };
              },
            },
          },
        },
        {
          provide: RoomsService,
          useValue: { findAll: () => rooms, findOne: () => rooms[0] },
        },
        { provide: UploadService, useValue: { uploadImage, deleteImage } },
      ],
    }).compile();
    moduleRef.get(SecurityLog).sink = (line) =>
      events.push(JSON.parse(line) as SecurityEvent);
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('renews access to an invoice and rejects the refresh token after logout', async () => {
    events.length = 0;
    const http = request(app.getHttpServer());
    const invoicePath = `/api/v1/invoices/${recordA._id}`;
    const refresh = (value: string) =>
      http
        .post('/api/v1/auth/refresh')
        .set('Cookie', `ea_refresh=${value}`)
        .set('X-Requested-With', 'XMLHttpRequest');
    await http
      .post('/api/v1/auth/signin')
      .send({ ...credentials, password: 'wrong-password' })
      .expect(401);
    expect(events.shift()).toMatchObject({
      event: 'auth.login.failure',
      reason: 'wrong_password',
      user_id: tenantA,
      email_hash: expect.stringMatching(/^[0-9a-f]{16}$/),
    });
    const response = await http
      .post('/api/v1/auth/signin')
      .send(credentials)
      .expect(201);
    expect(response.body.refresh_token).toBeUndefined();
    const initial = withCookie(response);
    expect(response.headers['set-cookie'][0]).toMatch(
      /^ea_refresh=[^;]+; Max-Age=604800; Path=\/api\/v1\/auth; Expires=[^;]+; HttpOnly; SameSite=Lax$/,
    );
    // A request without the header (for example a cross-site form) is refused.
    await http
      .post('/api/v1/auth/refresh')
      .set('Cookie', `ea_refresh=${initial.refresh_token}`)
      .expect(403)
      // ...and does not clear the cookie (no forced logout by another site).
      .expect(({ headers }) => expect(headers['set-cookie']).toBeUndefined());
    // The refresh token is not accepted from an Authorization header.
    await http
      .post('/api/v1/auth/refresh')
      .auth(initial.refresh_token, { type: 'bearer' })
      .set('X-Requested-With', 'XMLHttpRequest')
      .expect(401);
    const expired = jwt.sign(
      { sub: tenantA, role: 'tenant' },
      { expiresIn: -1 },
    );
    await http.get(invoicePath).auth(expired, { type: 'bearer' }).expect(401);

    const attempts = await Promise.all([
      refresh(initial.refresh_token),
      refresh(initial.refresh_token),
    ]);
    // Both callers get the same replacement, so neither is signed out.
    expect(attempts.map((response) => response.status)).toEqual([201, 201]);
    const [renewed, alsoRenewed] = attempts.map(withCookie);
    expect(alsoRenewed.refresh_token).toBe(renewed.refresh_token);
    expect(renewed.refresh_token).not.toBe(initial.refresh_token);
    await http
      .get(invoicePath)
      .auth(renewed.access_token, { type: 'bearer' })
      .expect(200)
      .expect(({ body }) => expect(body._id).toBe(recordA._id));
    await http
      .post('/api/v1/auth/logout')
      .auth(renewed.access_token, { type: 'bearer' })
      .expect(201, { success: true })
      .expect(({ headers }) =>
        expect(headers['set-cookie'][0]).toMatch(
          /^ea_refresh=;.*Expires=Thu, 01 Jan 1970/,
        ),
      );
    await refresh(renewed.refresh_token).expect(403);
    await http
      .get(invoicePath)
      .auth(renewed.access_token, { type: 'bearer' })
      .expect(401);

    // Each step is a security event with its reason and no secrets.
    const seen = events.map((e) => [e.event, e.reason ?? '']);
    expect(seen[0]).toEqual(['auth.login.success', '']);
    expect(seen).toContainEqual([
      'auth.refresh.failure',
      'missing_csrf_header',
    ]);
    expect(seen).toContainEqual(['auth.refresh.success', '']);
    expect(seen).toContainEqual(['auth.refresh.success', 'grace_reissue']);
    expect(seen).toContainEqual(['auth.logout', '']);
    expect(seen.at(-1)).toEqual(['auth.refresh.failure', 'session_revoked']);
    // A refused refresh is logged once, not again as a generic 403.
    expect(seen.filter(([e]) => e === 'access.denied')).toHaveLength(0);
    for (const event of events) {
      expect(event).toMatchObject({ log_type: 'security', user_id: tenantA });
      expect(event.request_id).toMatch(/^[0-9a-f-]{36}$/);
    }
    const logged = JSON.stringify(events);
    for (const secret of [
      initial.refresh_token,
      initial.access_token,
      renewed.refresh_token,
      renewed.access_token,
      credentials.password,
      credentials.email,
    ])
      expect(logged).not.toContain(secret);
  });

  describe('refresh token rotation', () => {
    const signIn = async () =>
      withCookie(
        await request(app.getHttpServer())
          .post('/api/v1/auth/signin')
          .send(credentials)
          .expect(201),
      );
    const refresh = (value: string) =>
      request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', `ea_refresh=${value}`)
        .set('X-Requested-With', 'XMLHttpRequest');
    const rotate = async (value: string) =>
      withCookie(await refresh(value).expect(201));
    const profile = (accessToken: string) =>
      request(app.getHttpServer())
        .get('/api/v1/auth/profile')
        .auth(accessToken, { type: 'bearer' });
    const age = (milliseconds: number) => {
      user.refreshRotatedAt = new Date(
        user.refreshRotatedAt!.getTime() - milliseconds,
      );
    };
    beforeEach(() => {
      events.length = 0;
    });

    it('returns the lost replacement within the grace window', async () => {
      const initial = await signIn();
      const lost = await rotate(initial.refresh_token);
      const rotatedAt = user.refreshRotatedAt;
      const recovered = await rotate(initial.refresh_token);
      expect(recovered.refresh_token).toBe(lost.refresh_token);
      // Reissuing must not extend the window.
      expect(user.refreshRotatedAt).toBe(rotatedAt);
      await profile(recovered.access_token).expect(200);
      await rotate(recovered.refresh_token);
    });

    it('ends the session when a token is replayed after the window', async () => {
      const initial = await signIn();
      const current = await rotate(initial.refresh_token);
      age(REFRESH_GRACE_MS + 1_000);
      await refresh(initial.refresh_token).expect(403);
      expect(events.at(-1)).toMatchObject({ reason: 'token_reuse' });
      await refresh(current.refresh_token).expect(403);
      await profile(current.access_token).expect(401);
    });

    it('ends the session at once for a token older than the previous one', async () => {
      const initial = await signIn();
      const second = await rotate(initial.refresh_token);
      const third = await rotate(second.refresh_token);
      await refresh(initial.refresh_token).expect(403);
      expect(events.at(-1)).toMatchObject({ reason: 'token_reuse' });
      await refresh(third.refresh_token).expect(403);
    });

    it('keeps a newer sign-in when an older device refreshes', async () => {
      const older = await signIn();
      const newer = await signIn();
      await refresh(older.refresh_token).expect(403);
      expect(events.at(-1)).toMatchObject({ reason: 'session_replaced' });
      await profile(newer.access_token).expect(200);
      await rotate(newer.refresh_token);
    });

    it('does not reissue after logout, even inside the window', async () => {
      const initial = await signIn();
      const current = await rotate(initial.refresh_token);
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .auth(current.access_token, { type: 'bearer' })
        .expect(201);
      await refresh(initial.refresh_token).expect(403);
      expect(events.at(-1)).toMatchObject({ reason: 'session_revoked' });
    });

    it('continues a session issued before token families existed', async () => {
      await signIn();
      const legacy = jwt.sign(
        {
          sub: tenantA,
          email: user.email,
          role: user.role,
          version: user.sessionVersion,
        },
        { secret: refreshSecret, expiresIn: 60, jwtid: 'legacy' },
      );
      Object.assign(user, {
        refreshTokenHash: await hash(legacy),
        refreshTokenId: null,
        refreshFamilyId: null,
      });
      const lost = await rotate(legacy);
      const recovered = await rotate(legacy);
      expect(recovered.refresh_token).toBe(lost.refresh_token);
      await rotate(recovered.refresh_token);
    });
  });

  it('records a refused request with the user, route and status', async () => {
    events.length = 0;
    await request(app.getHttpServer())
      .get('/api/v1/rooms')
      .auth(token(tenantA), { type: 'bearer' })
      .expect(403)
      .expect(({ headers }) =>
        expect(headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/),
      );
    expect(events).toEqual([
      expect.objectContaining({
        event: 'access.denied',
        outcome: 'failure',
        severity: 'medium',
        status: 403,
        method: 'GET',
        path: '/api/v1/rooms',
        user_id: tenantA,
        role: 'tenant',
      }),
    ]);
  });

  it.each(['invoices', 'contracts'])(
    'scopes %s detail to its owner or an admin',
    async (resource) => {
      const path = `/api/v1/${resource}/${recordA._id}`;
      const http = request(app.getHttpServer());

      await http.get(path).expect(401);
      await http
        .get(path)
        .auth(token(tenantA), { type: 'bearer' })
        .expect(200)
        .expect(({ body }) => expect(body._id).toBe(recordA._id));
      await http.get(path).auth(token(tenantB), { type: 'bearer' }).expect(404);
      await http
        .get(path)
        .auth(token(admin, 'admin'), { type: 'bearer' })
        .expect(200)
        .expect(({ body }) => expect(body._id).toBe(recordA._id));
    },
  );

  it('only allows admins to list all invoices', async () => {
    const http = request(app.getHttpServer());

    await http
      .get('/api/v1/invoices')
      .auth(token(tenantA), { type: 'bearer' })
      .expect(403);
    await http
      .get('/api/v1/invoices')
      .auth(token(admin, 'admin'), { type: 'bearer' })
      .expect(200)
      .expect(({ body }) =>
        expect(body.map((item: { _id: string }) => item._id)).toEqual(
          records.map((item) => item._id),
        ),
      );
  });

  it('checks invoice ownership before uploading and in the update filter', async () => {
    const submitSlip = (subject: string) =>
      request(app.getHttpServer())
        .patch(`/api/v1/invoices/${recordA._id}/pay`)
        .auth(token(subject), { type: 'bearer' })
        .field('paidAt', '2026-11-14')
        .attach('file', Buffer.from('test upload'), 'slip.png');

    await submitSlip(tenantB).expect(404);
    expect(uploadImage).not.toHaveBeenCalled();
    expect(updateInvoice).not.toHaveBeenCalled();

    await submitSlip(tenantA)
      .expect(200)
      .expect(({ body }) => expect(body._id).toBe(recordA._id));
    expect(uploadImage).toHaveBeenCalledTimes(1);
    expect(updateInvoice.mock.calls[0][0].where).toEqual(
      expect.objectContaining({
        id: recordA._id,
        tenantId: tenantA,
        status: 'pending',
      }),
    );
  });

  it.each(['/api/v1/rooms', `/api/v1/rooms/${rooms[0]._id}`])(
    'requires an admin to read %s',
    async (path) => {
      const http = request(app.getHttpServer());

      await http.get(path).expect(401);
      await http.get(path).auth(token(tenantA), { type: 'bearer' }).expect(403);
      await http
        .get(path)
        .auth(token(admin, 'admin'), { type: 'bearer' })
        .expect(200);
    },
  );

  it('rejects a token without a valid account ID', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/invoices/${recordA._id}`)
      .auth(jwt.sign({ role: 'tenant' }), { type: 'bearer' })
      .expect(401);
  });
});
