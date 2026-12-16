// End-to-end session check: real Chromium -> Next.js (localhost:3001) ->
// Usage: node scripts/security/session-e2e.cjs <repo root>
// NestJS API (localhost:3000) -> PostgreSQL easyapartment_dev.
// Creates identifiable fixtures (session-check-<uuid>) and deletes them.
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createRequire } = require('node:module');
const { randomUUID } = require('node:crypto');
const assert = require('node:assert/strict');

const root = process.argv[2];
const backend = path.join(root, 'backend');
const frontend = path.join(root, 'frontend');
const breq = createRequire(path.join(backend, 'package.json'));
const freq = createRequire(path.join(frontend, 'package.json'));
breq('dotenv').config({ path: path.join(backend, '.env'), quiet: true });
const argon2 = breq('argon2');
const { PrismaClient } = breq('@prisma/client');
const { PrismaPg } = breq('@prisma/adapter-pg');
const { chromium } = freq('@playwright/test');

const ACCESS_SECONDS = 6;
const step = (text) => console.log(`PASS - ${text}`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function start(name, args, cwd, env) {
  const child = spawn(process.execPath, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  child.log = () => log.replace(/postgres(ql)?:\/\/\S+/g, '<db-url>');
  child.label = name;
  return child;
}
async function waitFor(url, child) {
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`${child.label} exited:\n${child.log()}`);
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {}
    await sleep(500);
  }
  throw new Error(`${child.label} did not start`);
}

async function main() {
  if (new URL(process.env.DATABASE_URL).pathname !== '/easyapartment_dev')
    throw new Error('Requires easyapartment_dev');
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const suffix = randomUUID();
  const email = `session-check-admin-${suffix}@example.invalid`;
  const password = randomUUID();
  await db.user.create({
    data: { email, passwordHash: await argon2.hash(password), role: 'admin' },
  });
  const api = start('api', ['dist/main'], backend, {
    PORT: '3000',
    HOST: 'localhost',
    JWT_ACCESS_EXPIRATION: String(ACCESS_SECONDS),
  });
  const web = start('web', ['scripts/start.cjs', '--port', '3001', '--hostname', 'localhost'], frontend, {});
  const browser = await chromium.launch();
  try {
    await waitFor('http://localhost:3000/api/v1/health', api);
    await waitFor('http://localhost:3001/login', web);
    const context = await browser.newContext({ baseURL: 'http://localhost:3001' });
    const page = await context.newPage();
    const refreshes = [];
    context.on('response', (res) => {
      if (res.url().endsWith('/api/v1/auth/refresh')) refreshes.push(res.status());
    });

    // 1. Sign in through the real form.
    await page.goto('/login');
    await page.getByLabel('อีเมล', { exact: true }).fill(email);
    await page.getByLabel('รหัสผ่าน', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
    await page.waitForURL(/\/admin$/);
    await page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).first().waitFor();
    const cookies = await context.cookies('http://localhost:3000/api/v1/auth/refresh');
    const cookie = cookies.find((c) => c.name === 'ea_refresh');
    assert(cookie, 'refresh cookie missing');
    assert.equal(cookie.httpOnly, true);
    assert.equal(cookie.sameSite, 'Lax');
    assert.equal(cookie.path, '/api/v1/auth');
    assert.equal((await context.cookies('http://localhost:3000/api/v1/rooms')).length, 0);
    const storage = await page.evaluate(() => ({
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage),
      visible: document.cookie,
    }));
    assert.deepEqual(storage, { local: [], session: [], visible: '' });
    step('sign-in sets an HttpOnly, SameSite=Lax cookie scoped to /api/v1/auth; no token in storage or document.cookie');

    // 2. Reload restores the session from the cookie.
    await page.reload();
    await page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).first().waitFor();
    assert.match(page.url(), /\/admin$/);
    step('reload keeps the admin signed in through /auth/refresh');

    // 3. Expired access token is renewed transparently.
    await sleep((ACCESS_SECONDS + 2) * 1000);
    const before = refreshes.length;
    await page.goto('/admin/maintenance');
    await page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).first().waitFor();
    assert(refreshes.length > before);
    step(`access token expired after ${ACCESS_SECONDS}s and the session continued after refresh`);

    // 4. Two tabs refresh at the same time without logging either out.
    const second = await context.newPage();
    await sleep((ACCESS_SECONDS + 2) * 1000);
    await Promise.all([page.reload(), second.goto('/admin')]);
    for (const tab of [page, second])
      await tab.getByRole('button', { name: 'ออกจากระบบ', exact: true }).first().waitFor();
    assert(!refreshes.includes(403), `a refresh was rejected: ${refreshes}`);
    step('two tabs restoring at once both stay signed in (refresh calls take turns)');
    await second.close();

    // 5. Even an allowed origin must send the header; a plain form-style POST is refused.
    const status = await page.evaluate(async () => {
      const res = await fetch('http://localhost:3000/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
      }).catch(() => null);
      return res?.status ?? 'blocked';
    });
    assert.equal(status, 403);
    assert.equal(
      (await context.cookies('http://localhost:3000/api/v1/auth/refresh')).length,
      1,
      'a refused refresh must not clear the cookie',
    );
    step(`refresh without the X-Requested-With header is refused (${status})`);
    // 6. Logout clears the cookie and the session cannot be restored.
    await page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).first().click();
    await page.waitForURL(/\/login$/);
    assert.equal(
      (await context.cookies('http://localhost:3000/api/v1/auth/refresh')).length,
      0,
    );
    await page.goto('/admin');
    await page.waitForURL(/\/login$/);
    step('logout removes the cookie; /admin then redirects to /login');

    // 7. The API rotates the token but the browser never gets the response.
    const refreshUrl = 'http://localhost:3000/api/v1/auth/refresh';
    const signOut = page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).first();
    const currentCookie = async () =>
      (await context.cookies(refreshUrl)).find((c) => c.name === 'ea_refresh')?.value;
    const refreshElsewhere = (value) =>
      fetch(refreshUrl, {
        method: 'POST',
        headers: { cookie: `ea_refresh=${value}`, 'x-requested-with': 'XMLHttpRequest' },
      });
    await page.getByLabel('อีเมล', { exact: true }).fill(email);
    await page.getByLabel('รหัสผ่าน', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
    await page.waitForURL(/\/admin$/);
    await signOut.waitFor();
    const stale = await currentCookie();
    assert.equal((await refreshElsewhere(stale)).status, 201);
    assert.equal(await currentCookie(), stale, 'the browser still holds the old cookie');
    await page.reload();
    await signOut.waitFor();
    assert.match(page.url(), /\/admin$/);
    assert.notEqual(await currentCookie(), stale);
    step('a lost refresh response no longer signs the user out');

    // 8. Replaying a token from before the last rotation ends the session.
    await page.reload();
    await signOut.waitFor();
    assert.equal((await refreshElsewhere(stale)).status, 403);
    await page.goto('/admin');
    await page.waitForURL(/\/login$/);
    step('replaying an old token revokes the session in the browser too');

  } catch (error) {
    console.error(api.log().slice(-2000));
    throw error;
  } finally {
    await browser.close();
    api.kill();
    web.kill();
    await db.user.deleteMany({ where: { email } });
    console.log('CLEANUP - servers stopped, test account deleted');
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error('FAIL -', error.message);
  process.exitCode = 1;
});
