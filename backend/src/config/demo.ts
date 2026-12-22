// Shared demo accounts. Keep this list in step with prisma/seed.cjs.
export const DEMO_ACCOUNT_EMAILS: readonly string[] = [
  'admin@example.test',
  'admin@saiko.ceo',
  'tenant1@example.test',
  'tenant2@example.test',
];

export const DEMO_ACCOUNT_LOCKED = 'Demo account password cannot be changed';

/** DEMO_MODE=true marks a public demo where anyone may sign in. */
export function isDemoMode(env: NodeJS.ProcessEnv = process.env) {
  return env.DEMO_MODE === 'true';
}

/** In demo mode the shared accounts keep their published password. */
export function isLockedDemoAccount(
  email: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  return (
    isDemoMode(env) &&
    DEMO_ACCOUNT_EMAILS.includes(email.trim().toLowerCase())
  );
}
