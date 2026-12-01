// Stored-XSS rendering check in a real browser against the local stack.
// Usage: node scripts/security/xss-check.cjs <repo root> <screenshot dir>
// Needs built backend (dist) and frontend (.next). Fixtures: pentest-xss-<uuid>.
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createRequire } = require('node:module');
const { randomUUID } = require('node:crypto');
const root = process.argv[2];
const shots = process.argv[3];
const backend = path.join(root, 'backend');
const frontend = path.join(root, 'frontend');
const breq = createRequire(path.join(backend, 'package.json'));
const freq = createRequire(path.join(frontend, 'package.json'));
breq('dotenv').config({ path: path.join(backend, '.env'), quiet: true });
const argon2 = breq('argon2');
const { PrismaClient } = breq('@prisma/client');
const { PrismaPg } = breq('@prisma/adapter-pg');
const { chromium } = freq('@playwright/test');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const marker = randomUUID().slice(0, 8);
const payload = `XSS-${marker} <img src=x onerror="window.__xss=1;alert(1)"><script>window.__xss=1</script>`;

async function main() {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const suffix = randomUUID();
  const password = randomUUID();
  const passwordHash = await argon2.hash(password);
  const admin = await db.user.create({ data: { email: `pentest-xss-admin-${suffix}@example.invalid`, passwordHash, role: 'admin' } });
  const tenant = await db.user.create({ data: { email: `pentest-xss-tenant-${suffix}@example.invalid`, passwordHash, fullName: payload, phone: '0800000000', idCardNumber: payload } });
  const room = await db.room.create({ data: { roomNumber: `pentest-xss-${suffix}`.slice(0, 40), floor: 1, roomType: 'standard', prices: 3000, amenities: [payload], status: 'occupied' } });
  const contract = await db.contract.create({ data: { roomId: room.id, tenantId: tenant.id, type: 'monthly', startDate: new Date('2026-01-01'), endDate: new Date('2027-01-01'), deposit: 0, advancePayment: 0 } });
  await db.invoice.create({ data: { contractId: contract.id, roomId: room.id, tenantId: tenant.id, billingPeriod: '2026-11', waterPrevious: 0, waterCurrent: 0, waterUnitPrice: 10, electricPrevious: 0, electricCurrent: 0, electricUnitPrice: 8, rent: 3000, serviceFee: 0, waterTotal: 0, electricTotal: 0, grandTotal: 3000, status: 'paid_pending_review', slipUrl: 'https://example.invalid/x.png', slipId: 'x' } });
  await db.maintenance.create({ data: { roomId: room.id, reportedById: tenant.id, title: payload, description: payload, repairLogs: [{ status: 'pending', note: payload, updatedAt: new Date().toISOString() }] } });
  const api = spawn(process.execPath, ['dist/main'], { cwd: backend, env: { ...process.env, PORT: '3000', HOST: 'localhost' }, stdio: 'ignore' });
  const web = spawn(process.execPath, ['scripts/start.cjs', '--port', '3001', '--hostname', 'localhost'], { cwd: frontend, stdio: 'ignore' });
  const browser = await chromium.launch();
  try {
    for (const url of ['http://localhost:3000/api/v1/health', 'http://localhost:3001/login'])
      for (let i = 0; i < 60; i++) { try { if ((await fetch(url)).ok) break; } catch {} await sleep(500); }
    const page = await browser.newPage({ baseURL: 'http://localhost:3001', viewport: { width: 1440, height: 1000 } });
    const dialogs = [];
    page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
    await page.goto('/login');
    await page.getByLabel('อีเมล', { exact: true }).fill(admin.email);
    await page.getByLabel('รหัสผ่าน', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
    await page.waitForURL(/\/admin$/);
    await page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).first().waitFor();
    const rows = [];
    for (const route of ['/admin', '/admin/maintenance', '/admin/Contracts', '/admin/Invoices', '/admin/billing', '/admin/reports']) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      await page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).first().waitFor();
      await sleep(800);
      const text = await page.locator('body').innerText();
      const shown = text.includes(`XSS-${marker} <img src=x`);
      const executed = await page.evaluate(() => window.__xss === 1);
      rows.push({ route, shownAsText: shown, executed });
      await page.screenshot({ path: path.join(shots, `xss${route.replaceAll('/', '-')}.png`) });
    }
    console.log(JSON.stringify({ rows, dialogs }, null, 1));
  } finally {
    await browser.close();
    api.kill();
    web.kill();
    await db.maintenance.deleteMany({ where: { reportedById: tenant.id } });
    await db.invoice.deleteMany({ where: { tenantId: tenant.id } });
    await db.contract.deleteMany({ where: { tenantId: tenant.id } });
    await db.room.deleteMany({ where: { id: room.id } });
    await db.user.deleteMany({ where: { id: { in: [admin.id, tenant.id] } } });
    await db.$disconnect();
    console.log('CLEANUP - fixtures removed');
  }
}
main().catch((e) => { console.error('ERROR', e.message); process.exitCode = 1; });
