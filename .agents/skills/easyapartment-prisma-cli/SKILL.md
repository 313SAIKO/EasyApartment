---
name: easyapartment-prisma-cli
description: Maintain EasyApartment Prisma generation, SQL migration history and migration status with its installed Prisma 7 CLI; not platform provisioning or ORM upgrades.
---

# EasyApartment Prisma CLI

Adapted from Prisma prisma-cli; [source pin and routing](../../../docs/agent-skills.md).

- Work in `backend`; inspect package/lockfile, `prisma.config.ts`, schema and migrations. Baseline is Prisma/client/adapter 7.10.1 (upgraded from 7.4.1 for security advisories). Check current versions before using newer CLI options.
- Use the local CLI and npm scripts; do not fetch Prisma latest, initialize again or provision hosted services for maintenance.
- `npm run db:generate` generates the client. `npx --no-install prisma validate` validates schema. `npx --no-install prisma migrate status` inspects migration history when the intended database is available.
- `npm run db:migrate` runs migrate deploy. Confirm the authorized development/test target without printing its connection URL before applying changes. Production changes require separate authorization.
- Preserve migration history and review SQL before applying. Consult the installed `migrate diff --help` rather than copying newer options. Retain SQL-only CHECK and partial unique constraints.
- Use `npm run db:seed`; `prisma db seed` is not wired into current config. Do not print seed credentials.
- Do not use reset, force-reset, accept-data-loss or db push to shortcut drift recovery. Investigate failed migrations and preserve user data.
- Verify schema changes on an authorized fresh development/test database when needed and run affected PostgreSQL integration tests. Generation or validation alone does not establish workflow correctness.
