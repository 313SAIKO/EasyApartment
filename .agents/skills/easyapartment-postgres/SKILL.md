---
name: easyapartment-postgres
description: Review EasyApartment PostgreSQL schema, SQL migrations, indexes, locks, connection use and measured query performance without adopting Supabase services.
---

# EasyApartment PostgreSQL

Adapted from Supabase supabase-postgres-best-practices; [source pin and routing](../../../docs/agent-skills.md).

- Read both Prisma schema and SQL migrations; constraints are not all represented in schema.prisma. Baseline PostgreSQL is 18; confirm actual configured version.
- Identify query shape, row counts and bottleneck before changing indexes. Check filter/join/order patterns, FK lookups, partial/duplicate indexes and pagination. Compare results and plans using representative synthetic data.
- EXPLAIN ANALYZE executes a statement. Use it only on permitted data, with rollback for writes when appropriate; ordinary EXPLAIN can inspect an initial plan.
- Preserve active-contract partial unique indexes, invoice uniqueness, CHECK constraints and Decimal precision. App prechecks cannot enforce uniqueness under concurrency.
- Review lock order and long transactions; verify simultaneous contracts, duplicate invoices and failed-operation rollback. Avoid network calls inside transactions where consistency permits.
- Inspect PrismaPg pool configuration and actual load before adding poolers or copying pool sizes.
- NestJS JWT uses UUID users. Supabase auth.uid() and hosted roles/functions do not exist here. Do not enable RLS automatically. An RLS task needs explicit DB roles, per-transaction identity, pooled-connection isolation, admin handling and tenant A/B integration tests.
- Use reviewed migrations, not resets or host replacement. Label local synthetic benchmarks; upstream figures are not measurements of this app.
