// Attack simulation from the "internet" zone against the lab API.
// Each step should raise a Wazuh alert; lab/run-attacks.sh adds the steps
// that start inside the network (lateral movement, egress).
import { writeFileSync } from 'node:fs';

const API = process.env.API;
const STOLEN_PASSWORD = process.env.SEED_PASSWORD;
const results = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const step = (name, expected, actual) => {
  results.push({ at: new Date().toISOString(), step: name, expected, actual });
  console.log(`${name}: expected ${expected}, got ${actual}`);
};
const signIn = (email, password) =>
  fetch(`${API}/auth/signin`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
const refreshCookie = (response) =>
  response.headers
    .getSetCookie()
    .find((cookie) => cookie.startsWith('ea_refresh='))
    ?.split(';')[0];
const refresh = (cookie, header = true) =>
  fetch(`${API}/auth/refresh`, {
    method: 'POST',
    headers: { cookie, ...(header ? { 'x-requested-with': 'XMLHttpRequest' } : {}) },
  });

// 1. Password guessing against the admin account (T1110).
const guesses = [];
for (let i = 1; i <= 6; i++)
  guesses.push((await signIn('admin@example.test', `guess-${i}-password`)).status);
step('password guessing (6 attempts)', '401 x5 then 429', guesses.join(','));

console.log('waiting 65 s for the sign-in rate limit window to pass');
await sleep(65_000);

// 2. Sign-in with a stolen tenant password from the same address (T1078).
const login = await signIn('tenant1@example.test', STOLEN_PASSWORD);
const { access_token: token } = await login.json();
const stolenCookie = refreshCookie(login);
step('sign-in with stolen password', 201, login.status);

// 3. Refresh without the CSRF header, as a forged cross-site form would.
step('refresh without CSRF header', 403, (await refresh(stolenCookie, false)).status);

// 4. Script disguised as a photo in a maintenance request (T1190).
const form = new FormData();
form.append('title', 'Water leak');
form.append('description', 'Lab attack simulation');
form.append(
  'images',
  new Blob(['<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'], { type: 'image/png' }),
  'photo.png',
);
const upload = await fetch(`${API}/maintenance`, {
  method: 'POST',
  headers: { authorization: `Bearer ${token}` },
  body: form,
});
step('disguised upload', 400, upload.status);

// 5. Probing administrator endpoints with the tenant token (T1069).
const probes = [];
for (const path of [
  '/rooms', '/contracts', '/invoices', '/maintenance', '/dashboard-admin/summary',
  '/dashboard-admin/reports?period=2026-11', '/rooms', '/contracts', '/invoices',
]) {
  probes.push(
    (await fetch(`${API}${path}`, { headers: { authorization: `Bearer ${token}` } })).status,
  );
}
step('admin endpoint probing (9 requests)', '403 x9', probes.join(','));

// 6. The victim's browser refreshes twice; the attacker then replays the first
// token (T1550). A replay within 30 s of the first rotation would count as a lost
// response. This step is last because the API ends the whole session.
const rotated = await refresh(stolenCookie);
const current = await refresh(refreshCookie(rotated));
step('legitimate refreshes', '201,201', `${rotated.status},${current.status}`);
step('replay of the rotated refresh token', 403, (await refresh(stolenCookie)).status);
step('session revoked after the replay', 403, (await refresh(refreshCookie(current))).status);

writeFileSync('/results/simulation.json', JSON.stringify(results, null, 2));
