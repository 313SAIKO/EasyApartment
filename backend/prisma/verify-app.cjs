require('dotenv').config({ quiet: true });
require('reflect-metadata');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Test } = require('@nestjs/testing');
const argon2 = require('argon2');
const { ThrottlerGuard } = require('@nestjs/throttler');
const { AppModule } = require('../dist/app.module');
const { configureApp } = require('../dist/app.setup');
const { PrismaService } = require('../dist/database/prisma.service');
const { UploadService } = require('../dist/upload/upload.service');
const { SecurityLog } = require('../dist/security/security-log.service');
const request = require('supertest');

// A one-pixel PNG; uploads are checked by their first bytes.
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC',
  'base64',
);

async function main() {
  let realUploads;
  if (new URL(process.env.DATABASE_URL).pathname !== '/easyapartment_dev') {
    throw new Error('Integration verification requires easyapartment_dev');
  }
  let uploaded = 0;
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(ThrottlerGuard)
    .useValue({ canActivate: () => true })
    .overrideProvider(UploadService)
    .useValue({
      // Real file validation; only the Cloudinary calls are replaced.
      assertImage: (file) => realUploads.assertImage(file),
      uploadImage: async (file) => {
        realUploads.assertImage(file);
        return {
          secure_url: 'https://example.invalid/test.png',
          public_id: `test-${++uploaded}`,
        };
      },
      deleteImage: async () => undefined,
    })
    .compile();
  const app = configureApp(moduleRef.createNestApplication());
  await app.init();
  const db = app.get(PrismaService);
  // The real file checks, with security events, behind the Cloudinary stub.
  realUploads = new UploadService(app.get(SecurityLog));
  const events = [];
  app.get(SecurityLog).sink = (line) => events.push(JSON.parse(line));
  const suffix = randomUUID();
  const emails = ['admin', 'tenant-a', 'tenant-b', 'reviewer', 'staff'].map(
    (role) => `${role}-${suffix}@example.invalid`,
  );
  const password = randomUUID();
  const roomNumber = `verify-${suffix}`;
  const http = request(app.getHttpServer());
  const api = '/api/v1';
  const auth = (call, token) => call.auth(token, { type: 'bearer' });
  // Sign in and return the body plus the refresh token from its httpOnly cookie.
  const signIn = async (email, secret) => {
    const response = await http
      .post(`${api}/auth/signin`)
      .send({ email, password: secret })
      .expect(201);
    return { ...response.body, refresh_token: refreshCookie(response) };
  };
  const refreshCookie = (response) => {
    assert.equal(response.body.refresh_token, undefined);
    const cookie = []
      .concat(response.headers['set-cookie'] ?? [])
      .find((value) => value.startsWith('ea_refresh='));
    assert.match(cookie, /; HttpOnly; SameSite=Lax$/);
    return cookie.split(';')[0].slice('ea_refresh='.length);
  };
  const refresh = (value) =>
    http
      .post(`${api}/auth/refresh`)
      .set('Cookie', `ea_refresh=${value}`)
      .set('X-Requested-With', 'XMLHttpRequest');
  try {
    const readiness = await http.get(`${api}/health`).expect(200);
    assert.deepEqual(readiness.body, { status: 'ok' });
    assert.equal(readiness.headers['cache-control'], 'no-store');
    // helmet response headers
    assert.equal(readiness.headers['x-content-type-options'], 'nosniff');
    assert.equal(readiness.headers['x-frame-options'], 'SAMEORIGIN');
    assert.match(
      readiness.headers['content-security-policy'],
      /default-src 'self'/,
    );
    // There is no public self-registration; accounts come from an admin.
    await http
      .post(`${api}/auth/createAccount`)
      .send({ email: `self-${suffix}@example.invalid`, password })
      .expect(404);
    const passwordHash = await argon2.hash(password);
    await db.user.createMany({
      data: emails.map((email) => ({ email, passwordHash, role: 'tenant' })),
    });
    // Unknown email and wrong password give the same answer.
    const failures = await Promise.all([
      http
        .post(`${api}/auth/signin`)
        .send({ email: `missing-${suffix}@example.invalid`, password }),
      http
        .post(`${api}/auth/signin`)
        .send({ email: emails[1], password: `${password}-wrong` }),
    ]);
    assert.deepEqual(
      failures.map((r) => [r.status, r.body.message]),
      [
        [401, 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'],
        [401, 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'],
      ],
    );
    await db.user.updateMany({
      where: { email: { in: [emails[0], emails[3]] } },
      data: { role: 'admin' },
    });
    await db.user.update({
      where: { email: emails[4] },
      data: { role: 'staff' },
    });
    const users = await Promise.all(
      emails.map((email) => db.user.findUniqueOrThrow({ where: { email } })),
    );
    const logins = [];
    for (const email of emails) logins.push(await signIn(email, password));
    let [admin, tenantA, tenantB] = logins.map((login) => login.access_token);
    const profilePatch = {
      fullName: '  UI Test Tenant  ',
      phone: '0800000001',
    };
    await http.patch(`${api}/users/me/profile`).send(profilePatch).expect(401);
    await auth(http.patch(`${api}/users/me/profile`), tenantA)
      .send({ ...profilePatch, role: 'admin', id: users[2].id })
      .expect(400);
    await auth(http.patch(`${api}/users/me/profile`), tenantA)
      .send({ fullName: ' ', phone: 'invalid' })
      .expect(400);
    const updatedProfile = await auth(
      http.patch(`${api}/users/me/profile`),
      tenantA,
    )
      .send(profilePatch)
      .expect(200);
    assert.equal(updatedProfile.body.profile.fullName, 'UI Test Tenant');
    assert.equal(updatedProfile.body.passwordHash, undefined);
    const persistedProfile = await db.user.findUniqueOrThrow({
      where: { id: users[1].id },
    });
    assert.equal(persistedProfile.fullName, 'UI Test Tenant');
    assert.equal(persistedProfile.phone, profilePatch.phone);
    assert.equal(persistedProfile.role, 'tenant');
    assert.equal(
      (await db.user.findUniqueOrThrow({ where: { id: users[2].id } })).phone,
      users[2].phone,
    );
    await auth(http.patch(`${api}/users/me/profile`), admin)
      .send({ fullName: 'UI Test Admin', phone: '0800000002' })
      .expect(200);
    const managedEmail = `managed-${suffix}@example.invalid`;
    emails.push(managedEmail);
    const managedDto = {
      email: managedEmail,
      role: 'tenant',
      profile: {
        fullName: 'Integration Managed Tenant',
        phone: '0000000000',
        idCardNumber: 'TEST-ONLY',
      },
    };
    await auth(http.post(`${api}/users/admin/create-user`), tenantA)
      .send(managedDto)
      .expect(403);
    // An admin cannot link an existing Cloudinary file as a new account's avatar.
    await auth(http.post(`${api}/users/admin/create-user`), admin)
      .send({
        ...managedDto,
        profile: {
          ...managedDto.profile,
          avatarPublicId: 'EasyApartment/invoice-slips/test-only',
        },
      })
      .expect(400);
    const managed = await auth(
      http.post(`${api}/users/admin/create-user`),
      admin,
    )
      .send(managedDto)
      .expect(201);
    assert(managed.body.temporaryPassword.length >= 12);
    assert.equal(managed.body.user.passwordHash, undefined);
    await http
      .post(`${api}/auth/signin`)
      .send({ email: managedEmail, password: managed.body.temporaryPassword })
      .expect(201);
    // Malformed or wrong password changes are 400s, never 500 or 401.
    await auth(http.patch(`${api}/users/me/password`), tenantB)
      .send({})
      .expect(400);
    await auth(http.patch(`${api}/users/me/password`), tenantB)
      .send({
        oldPassword: `${password}-wrong`,
        newPassword: 'long-enough-1',
        confirmNewpassword: 'long-enough-1',
      })
      .expect(400);
    const newPassword = randomUUID();
    await auth(http.patch(`${api}/users/me/password`), tenantB)
      .send({
        oldPassword: password,
        newPassword,
        confirmNewpassword: newPassword,
      })
      .expect(200);
    await http
      .post(`${api}/auth/signin`)
      .send({ email: emails[2], password })
      .expect(401);
    await refresh(logins[2].refresh_token).expect(403);
    await auth(http.get(`${api}/auth/profile`), tenantB).expect(401);
    tenantB = (
      await http
        .post(`${api}/auth/signin`)
        .send({ email: emails[2], password: newPassword })
        .expect(201)
    ).body.access_token;
    const managedLogin = await signIn(
      managedEmail,
      managed.body.temporaryPassword,
    );
    await http
      .post(`${api}/users/admin/reset-tenant-password`)
      .send({ email: managedEmail })
      .expect(401);
    await auth(http.post(`${api}/users/admin/reset-tenant-password`), tenantA)
      .send({ email: managedEmail })
      .expect(403);
    await auth(http.post(`${api}/users/admin/reset-tenant-password`), admin)
      .send({ email: emails[0] })
      .expect(404);
    const reset = await auth(
      http.post(`${api}/users/admin/reset-tenant-password`),
      admin,
    )
      .send({ email: managedEmail })
      .expect(201);
    await auth(
      http.get(`${api}/auth/profile`),
      managedLogin.access_token,
    ).expect(401);
    await refresh(managedLogin.refresh_token).expect(403);
    await http
      .post(`${api}/auth/signin`)
      .send({ email: managedEmail, password: managed.body.temporaryPassword })
      .expect(401);
    const resetLogin = (
      await http
        .post(`${api}/auth/signin`)
        .send({ email: managedEmail, password: reset.body.temporaryPassword })
        .expect(201)
    ).body;
    await auth(http.get(`${api}/auth/profile`), resetLogin.access_token).expect(
      200,
    );
    await auth(http.get(`${api}/rooms`), tenantA).expect(403);
    await http.get(`${api}/rooms`).expect(401);
    const room = (
      await auth(http.post(`${api}/rooms`), admin)
        .send({
          roomNumber,
          floor: 1,
          roomType: 'standard',
          prices: 3000,
          amenities: ['WiFi'],
        })
        .expect(201)
    ).body;
    const bulkDto = {
      floor: 1,
      roomType: 'standard',
      prices: 2500,
      amenities: [],
    };
    await auth(http.post(`${api}/rooms/bulk`), admin)
      .send([
        { ...bulkDto, roomNumber: `${roomNumber}-bulk-a` },
        { ...bulkDto, roomNumber },
      ])
      .expect(409);
    assert.equal(
      await db.room.count({ where: { roomNumber: `${roomNumber}-bulk-a` } }),
      0,
    );
    await auth(http.post(`${api}/rooms/bulk`), admin)
      .send([
        { ...bulkDto, roomNumber: `${roomNumber}-bulk-a` },
        { ...bulkDto, roomNumber: `${roomNumber}-bulk-b`, prices: -1 },
      ])
      .expect(400);
    assert.equal(
      await db.room.count({ where: { roomNumber: `${roomNumber}-bulk-a` } }),
      0,
    );
    const bulk = await auth(http.post(`${api}/rooms/bulk`), admin)
      .send([
        { ...bulkDto, roomNumber: `${roomNumber}-bulk-a` },
        { ...bulkDto, roomNumber: `${roomNumber}-bulk-b` },
      ])
      .expect(201);
    assert.equal(bulk.body.count, 2);
    // Only an admin can delete a room, and only one without any history.
    const [unused, reported] = bulk.body.data.map((item) => item._id);
    const removeRoom = (id) => http.delete(`${api}/rooms/${id}`);
    await removeRoom(unused).expect(401);
    await auth(removeRoom(unused), tenantA).expect(403);
    await auth(removeRoom('not-a-uuid'), admin).expect(404);
    await db.maintenance.create({
      data: {
        roomId: reported,
        reportedById: users[1].id,
        title: 'Room deletion check',
        description: 'Keeps the room',
        images: [],
      },
    });
    await auth(removeRoom(reported), admin).expect(409);
    assert.equal(
      await db.room.count({ where: { id: { in: [unused, reported] } } }),
      2,
    );
    await auth(removeRoom(unused), admin).expect(200);
    assert.equal(await db.room.count({ where: { id: unused } }), 0);
    await auth(removeRoom(unused), admin).expect(404);
    await auth(http.patch(`${api}/rooms/${room._id}/status`), admin)
      .send({ status: 'occupied' })
      .expect(409);
    await auth(http.patch(`${api}/rooms/${room._id}/status`), admin)
      .send({ status: 'cleaning' })
      .expect(200);
    await auth(http.patch(`${api}/rooms/${room._id}/status`), admin)
      .send({ status: 'available' })
      .expect(200);
    const contractDto = {
      roomId: room._id,
      tenantId: users[1].id,
      type: 'monthly',
      status: 'active',
      startDate: '2026-01-01',
      endDate: '2027-01-01',
      financials: { deposit: 3000, advancePayment: 3000 },
    };
    const contract = (
      await auth(http.post(`${api}/contracts`), admin)
        .send(contractDto)
        .expect(201)
    ).body;
    await auth(http.post(`${api}/contracts`), admin)
      .send({ ...contractDto, tenantId: users[2].id })
      .expect(409);
    await auth(http.get(`${api}/contracts/${contract._id}`), tenantA).expect(
      200,
    );
    await auth(http.get(`${api}/contracts/${contract._id}`), tenantB).expect(
      404,
    );
    await auth(http.get(`${api}/contracts/me`), tenantA).expect(200);
    await auth(http.patch(`${api}/rooms/${room._id}/status`), admin)
      .send({ status: 'available' })
      .expect(409);
    await auth(http.patch(`${api}/rooms/${room._id}/status`), tenantA)
      .send({ status: 'occupied' })
      .expect(403);
    assert.equal(
      (await db.room.findUniqueOrThrow({ where: { id: room._id } })).status,
      'occupied',
    );
    const invoiceDto = {
      contractId: contract._id,
      billingPeriod: '2026-11',
      meters: { water: { current: 10 }, electric: { current: 100 } },
      amounts: { rent: 3000, serviceFee: 100 },
    };
    const invoice = (
      await auth(http.post(`${api}/invoices`), admin)
        .send(invoiceDto)
        .expect(201)
    ).body;
    assert.equal(invoice.amounts.grandTotal, 4000);
    // The database cascades nothing here: contract and invoice both stay.
    await auth(removeRoom(room._id), admin).expect(409);
    assert(await db.contract.findUnique({ where: { id: contract._id } }));
    assert(await db.invoice.findUnique({ where: { id: invoice._id } }));
    // Amounts beyond Decimal(12,2) are rejected by validation, not the database.
    await auth(http.post(`${api}/invoices`), admin)
      .send({
        ...invoiceDto,
        billingPeriod: '2026-10',
        amounts: { rent: 1e15, serviceFee: 0 },
      })
      .expect(400);
    assert.equal(invoice.roomId.lastMeterReading.water, 10);
    await auth(http.patch(`${api}/contracts/${contract._id}`), admin)
      .send({ tenantId: users[2].id })
      .expect(409);
    await auth(http.post(`${api}/invoices`), admin)
      .send({
        ...invoiceDto,
        meters: { water: { current: 20 }, electric: { current: 200 } },
      })
      .expect(409);
    assert.equal(
      Number(
        (await db.room.findUniqueOrThrow({ where: { id: room._id } }))
          .waterMeter,
      ),
      10,
    );
    await auth(http.get(`${api}/invoices/${invoice._id}`), tenantB).expect(404);
    await auth(http.get(`${api}/invoices`), tenantA).expect(403);
    const own = await auth(http.get(`${api}/invoices/my`), tenantA).expect(200);
    assert(own.body.some((item) => item._id === invoice._id));
    const historyPath = `${api}/invoices/${invoice._id}/review-history`;
    const history = () => auth(http.get(historyPath), admin).expect(200);
    const initialHistory = (await history()).body;
    assert(Number.isFinite(Date.parse(initialHistory.historyStartedAt)));
    assert.deepEqual(initialHistory.reviewEvents, []);
    await http.get(historyPath).expect(401);
    for (const denied of [tenantA, tenantB, logins[4].access_token]) {
      await auth(http.get(historyPath), denied).expect(403);
    }
    const pay = (token) =>
      auth(http.patch(`${api}/invoices/${invoice._id}/pay`), token)
        .field('paidAt', '2026-11-15')
        .attach('file', png, 'slip.png');
    await pay(tenantB).expect(404);
    assert.equal(uploaded, 0);
    const firstSlip = (await pay(tenantA).expect(200)).body.payment.slipId;
    await pay(tenantA).expect(409);
    await auth(http.patch(`${api}/invoices/${invoice._id}/confirm`), tenantA)
      .send({ status: 'paid' })
      .expect(403);
    const review = (token, status, expectedSlipId) =>
      auth(http.patch(`${api}/invoices/${invoice._id}/confirm`), token).send({
        status,
        expectedSlipId,
      });
    await review(admin, 'rejected').expect(200);
    const newSlip = (await pay(tenantA).expect(200)).body.payment.slipId;
    await review(admin, 'paid', firstSlip).expect(409);
    const finals = await Promise.all([
      review(logins[3].access_token, 'paid', newSlip),
      review(logins[3].access_token, 'paid', newSlip),
    ]);
    assert.deepEqual(finals.map((result) => result.status).sort(), [200, 409]);
    const recorded = (await history()).body;
    assert.equal(recorded.historyStartedAt, initialHistory.historyStartedAt);
    assert.deepEqual(
      recorded.reviewEvents.map((e) => [e.actorId, e.fromStatus, e.toStatus]),
      [
        [users[1].id, 'pending', 'paid_pending_review'],
        [users[0].id, 'paid_pending_review', 'rejected'],
        [users[1].id, 'rejected', 'paid_pending_review'],
        [users[3].id, 'paid_pending_review', 'paid'],
      ],
    );
    const stored = await db.invoiceReviewEvent.findMany({
      where: { invoiceId: invoice._id },
      orderBy: { id: 'asc' },
    });
    assert.equal(stored.length, 4);
    for (const [i, event] of recorded.reviewEvents.entries()) {
      assert.deepEqual(Object.keys(event).sort(), [
        'actorId',
        'fromStatus',
        'id',
        'recordedAt',
        'toStatus',
      ]);
      const { invoiceId, recordedAt, ...fields } = stored[i];
      assert.equal(invoiceId, invoice._id);
      assert.deepEqual(event, {
        ...fields,
        recordedAt: recordedAt.toISOString(),
      });
    }
    const tenantDetail = (
      await auth(http.get(`${api}/invoices/${invoice._id}`), tenantA).expect(
        200,
      )
    ).body;
    assert.equal(tenantDetail.payment.status, 'paid');
    assert.equal(tenantDetail.reviewEvents, undefined);
    await auth(
      http.patch(`${api}/invoices/${invoice._id}/delete`),
      admin,
    ).expect(409);
    const next = (
      await auth(http.post(`${api}/invoices`), admin)
        .send({
          ...invoiceDto,
          billingPeriod: '2026-12',
          meters: { water: { current: 15 }, electric: { current: 120 } },
        })
        .expect(201)
    ).body;
    await auth(http.patch(`${api}/invoices/${next._id}/delete`), admin).expect(
      200,
    );
    assert.equal(
      Number(
        (await db.room.findUniqueOrThrow({ where: { id: room._id } }))
          .waterMeter,
      ),
      10,
    );
    await auth(http.post(`${api}/maintenance`), tenantB)
      .send({ title: 'Test', description: 'No contract' })
      .expect(400);
    // A file named .png whose bytes are not an image is refused before upload.
    const uploadsBefore = uploaded;
    await auth(http.post(`${api}/maintenance`), tenantA)
      .field('title', 'Disguised file')
      .field('description', 'Integration fixture')
      .attach('images', png, 'real.png')
      .attach('images', Buffer.from('<script>alert(1)</script>'), 'fake.png')
      .expect(400);
    assert.equal(uploaded, uploadsBefore);
    const job = (
      await auth(http.post(`${api}/maintenance`), tenantA)
        .send({
          title: 'Leaking tap',
          description: 'Integration fixture',
          priority: 'medium',
        })
        .expect(201)
    ).body;
    assert.equal(job.roomId._id, room._id);
    await auth(http.get(`${api}/maintenance`), tenantA).expect(403);
    await auth(http.patch(`${api}/maintenance/${job._id}/repair-log`), admin)
      .send({ note: 'Fixed tap', status: 'completed' })
      .expect(200);
    const savedJob = await db.maintenance.findUniqueOrThrow({
      where: { id: job._id },
    });
    assert.equal(savedJob.repairLogs.length, 2);
    assert(savedJob.completedAt);
    await auth(http.get(`${api}/dashboard-admin/summary`), tenantA).expect(403);
    const dashboard = await auth(
      http.get(`${api}/dashboard-admin/summary`),
      admin,
    ).expect(200);
    assert.equal(dashboard.body.revenueChart.length, 12);
    await http.get(`${api}/dashboard-admin/reports?period=2026-11`).expect(401);
    await auth(
      http.get(`${api}/dashboard-admin/reports?period=2026-11`),
      tenantA,
    ).expect(403);
    await auth(
      http.get(`${api}/dashboard-admin/reports?period=2026-13`),
      admin,
    ).expect(400);
    const report = (
      await auth(
        http.get(`${api}/dashboard-admin/reports?period=2026-11`),
        admin,
      ).expect(200)
    ).body;
    assert(
      report.invoices.some(
        (item) =>
          item.id === invoice._id &&
          item.status === 'paid' &&
          item.amount === 4000,
      ),
    );
    assert.equal(
      report.summary.totalBilled,
      report.invoices.reduce((sum, item) => sum + item.amount, 0),
    );
    assert.equal(
      report.summary.collected,
      report.invoices
        .filter((item) => item.status === 'paid')
        .reduce((sum, item) => sum + item.amount, 0),
    );
    assert.equal(
      report.summary.outstanding,
      report.summary.totalBilled - report.summary.collected,
    );
    const avatar = await auth(
      http.post(`${api}/upload/avatars`),
      resetLogin.access_token,
    )
      .attach('file', png, 'avatar.png')
      .expect(201);
    assert(avatar.body.avatar.url);
    await http.delete(`${api}/upload/avatars`).expect(401);
    // Profiles cannot point at another stored file, such as another tenant's slip.
    await auth(http.patch(`${api}/users/me/avatar`), resetLogin.access_token)
      .send({
        avatarUrl: 'https://example.invalid/slip.png',
        avatarPublicId: 'EasyApartment/invoice-slips/test-only',
      })
      .expect(404);
    await auth(http.post(`${api}/upload/slips`), resetLogin.access_token)
      .attach('file', png, 'slip.png')
      .expect(404);
    const removed = await auth(
      http.delete(`${api}/upload/avatars`),
      resetLogin.access_token,
    ).expect(200);
    assert.equal(removed.body.avatar.url, null);
    assert.equal(
      (await db.user.findUniqueOrThrow({ where: { email: managedEmail } }))
        .avatarPublicId,
      null,
    );
    await auth(
      http.delete(`${api}/upload/avatars`),
      resetLogin.access_token,
    ).expect(200);
    // The guard must use the current database role even if the token still says admin.
    await db.user.update({
      where: { id: users[0].id },
      data: { role: 'tenant' },
    });
    await auth(http.get(`${api}/rooms`), admin).expect(403);
    await db.user.update({
      where: { id: users[0].id },
      data: { role: 'admin' },
    });
    await auth(http.delete(`${api}/maintenance/${job._id}`), admin).expect(200);
    await http
      .post(`${api}/auth/refresh`)
      .set('Cookie', `ea_refresh=${logins[1].refresh_token}`)
      .expect(403);
    const attempts = await Promise.all([
      refresh(logins[1].refresh_token),
      refresh(logins[1].refresh_token),
    ]);
    // Concurrent or repeated use within the grace window returns the one
    // replacement token, so a lost response does not end the session.
    assert.deepEqual(
      attempts.map((result) => result.status),
      [201, 201],
    );
    const renewed = {
      ...attempts[0].body,
      refresh_token: refreshCookie(attempts[0]),
    };
    assert.equal(refreshCookie(attempts[1]), renewed.refresh_token);
    const lateRetry = await refresh(logins[1].refresh_token).expect(201);
    assert.equal(refreshCookie(lateRetry), renewed.refresh_token);
    await auth(http.get(`${api}/auth/profile`), renewed.access_token).expect(
      200,
    );
    await auth(http.post(`${api}/auth/logout`), renewed.access_token).expect(
      201,
    );
    await refresh(renewed.refresh_token).expect(403);
    await auth(http.get(`${api}/auth/profile`), renewed.access_token).expect(
      401,
    );
    // Replay after the grace window ends that session for both holders.
    const victim = await signIn(emails[1], password);
    const victimNext = await refresh(victim.refresh_token).expect(201);
    const rotation = await db.user.findUniqueOrThrow({
      where: { email: emails[1] },
    });
    await db.user.update({
      where: { email: emails[1] },
      data: {
        refreshRotatedAt: new Date(
          rotation.refreshRotatedAt.getTime() - 31_000,
        ),
      },
    });
    await refresh(victim.refresh_token).expect(403);
    await refresh(refreshCookie(victimNext)).expect(403);
    await auth(
      http.get(`${api}/auth/profile`),
      victimNext.body.access_token,
    ).expect(401);
    // An older device refreshing does not end a newer sign-in.
    const olderDevice = await signIn(emails[1], password);
    const newerDevice = await signIn(emails[1], password);
    await refresh(olderDevice.refresh_token).expect(403);
    await refresh(newerDevice.refresh_token).expect(201);
    await auth(http.delete(`${api}/contracts/${contract._id}`), admin).expect(
      200,
    );
    assert.equal(
      (await db.room.findUniqueOrThrow({ where: { id: room._id } })).status,
      'available',
    );
    // Security events: the expected ones exist, and no secret reached the log.
    const kinds = new Set(events.map((e) => `${e.event}:${e.reason ?? ''}`));
    for (const kind of [
      'auth.login.failure:unknown_email',
      'auth.login.failure:wrong_password',
      'auth.login.success:',
      'auth.password.change_failed:wrong_current_password',
      'auth.password.changed:',
      'admin.user.created:role:tenant',
      'admin.password.reset:',
      'auth.refresh.failure:session_revoked',
      'auth.refresh.failure:missing_csrf_header',
      'auth.refresh.failure:token_reuse',
      'auth.refresh.failure:session_replaced',
      'auth.refresh.success:',
      'auth.refresh.success:grace_reissue',
      'auth.logout:',
      'access.denied:',
      'upload.rejected:not_an_image',
    ])
      assert(kinds.has(kind), `missing security event ${kind}`);
    const resetEvent = events.find((e) => e.event === 'admin.password.reset');
    assert.equal(resetEvent.user_id, users[0].id);
    assert.equal(
      resetEvent.target_user_id,
      (await db.user.findUniqueOrThrow({ where: { email: managedEmail } })).id,
    );
    const logged = JSON.stringify(events);
    for (const secret of [
      password,
      newPassword,
      managed.body.temporaryPassword,
      ...logins.flatMap((l) => [l.access_token, l.refresh_token]),
      ...emails,
      managedEmail,
    ])
      assert(
        !logged.includes(secret),
        'a secret or email reached the security log',
      );
    console.log(
      'PASS PostgreSQL app: auth/session, rooms, contracts, invoices, meter rollback, maintenance, dashboard, ownership and roles. Cloudinary is mocked.',
    );
  } finally {
    const fixtures = await db.user.findMany({
      where: { email: { in: emails } },
      select: { id: true },
    });
    const ids = fixtures.map((user) => user.id);
    await db.maintenance.deleteMany({ where: { reportedById: { in: ids } } });
    await db.invoice.deleteMany({ where: { tenantId: { in: ids } } });
    await db.contract.deleteMany({ where: { tenantId: { in: ids } } });
    await db.room.deleteMany({
      where: {
        roomNumber: {
          in: [roomNumber, `${roomNumber}-bulk-a`, `${roomNumber}-bulk-b`],
        },
      },
    });
    await db.user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
  }
}
module.exports = { verifyApp: main };
if (require.main === module)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
