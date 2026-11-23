---
name: easyapartment-prisma-client
description: Implement or review EasyApartment NestJS Prisma queries, ownership filters, Decimal calculations and transactions while preserving frontend/API compatibility.
---

# EasyApartment Prisma client

Adapted from Prisma prisma-client-api; [source pin and routing](../../../docs/agent-skills.md).

- Inspect `backend/src/database/prisma.service.ts`, affected services/serializers and schema. Reuse Nest-injected PrismaService/PrismaPg. Preserve `prisma-client-js` and `@prisma/client` imports unless their replacement is in scope.
- Check installed versions; upstream examples may use newer APIs. Do not create clients/pools per request.
- Scope tenant reads and writes to authenticated identity and derive related ownership server-side. Preserve response nesting, `_id`, dates and errors.
- Select required fields/relations, avoid per-row query waterfalls and give pagination deterministic ordering without silently changing the caller contract.
- Preserve Decimal precision for money/meters; inspect existing serialization and rounding before converting to numbers. Verify monetary boundary cases.
- Maintain atomic room/contract transitions, invoice creation, meter updates and rollback on latest-invoice deletion. Preserve Serializable isolation and unique/CHECK constraints. Bound any retries to supported transaction conflict codes.
- Keep one active contract and one invoice per contract/billing period. Never return success after swallowing a failed constraint/transaction.
- Parameterize raw SQL. Verify affected ownership, duplicate/concurrent requests and rollback with real PostgreSQL, using identifiable fixtures only in the permitted database.
