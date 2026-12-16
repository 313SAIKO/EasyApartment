require('dotenv').config({ quiet: true });
require('reflect-metadata');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Test } = require('@nestjs/testing');
const { ConfigModule } = require('@nestjs/config');
const { AuthModule } = require('../dist/auth/auth.module');
const { PrismaService } = require('../dist/database/prisma.service');
const request = require('supertest');
const argon2 = require('argon2');

const cookieOf = (response) =>
  []
    .concat(response.headers['set-cookie'] ?? [])
    .find((value) => value.startsWith('ea_refresh='))
    .split(';')[0];

async function main() {
  const moduleRef = await Test.createTestingModule({
    imports: [ConfigModule.forRoot({ isGlobal: true }), AuthModule],
  }).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  const db = app.get(PrismaService);
  const email = `auth-check-${randomUUID()}@example.invalid`;
  const password = randomUUID();
  try {
    const http = request(app.getHttpServer());
    await http
      .post('/auth/createAccount')
      .send({ email, password })
      .expect(404);
    await db.user.create({
      data: { email, passwordHash: await argon2.hash(password) },
    });
    const login = await http
      .post('/auth/signin')
      .send({ email, password })
      .expect(201);
    assert(login.body.user.id);
    assert.equal(login.body.refresh_token, undefined);
    await http
      .get('/auth/profile')
      .auth(login.body.access_token, { type: 'bearer' })
      .expect(200);
    const refresh = (cookie) =>
      http
        .post('/auth/refresh')
        .set('Cookie', cookie)
        .set('X-Requested-With', 'XMLHttpRequest');
    const refreshed = await refresh(cookieOf(login)).expect(201);
    // A repeat inside the grace window returns the same replacement.
    const repeated = await refresh(cookieOf(login)).expect(201);
    assert.equal(cookieOf(repeated), cookieOf(refreshed));
    await http
      .post('/auth/logout')
      .auth(refreshed.body.access_token, { type: 'bearer' })
      .expect(201);
    await refresh(cookieOf(refreshed)).expect(403);
    console.log(
      'PostgreSQL auth verified: admin-only registration, login, profile, cookie rotation, grace reissue, logout revocation',
    );
  } finally {
    await db.user.deleteMany({ where: { email } });
    await app.close();
  }
}
main().catch(() => {
  console.error('Auth verification failed');
  process.exitCode = 1;
});
