---
name: easyapartment-security-review
description: Review EasyApartment auth, tenant ownership, billing and upload changes for security regressions using the diff, callers and targeted tests.
---

# EasyApartment security review

Adapted from Trail of Bits differential-review; [source pin and routing](../../../docs/agent-skills.md).

1. Read the requested diff, prior behavior and relevant history. Trace changed controllers through guards, DTOs, services, database filters and frontend callers. Scale review depth to risk.
2. Check unauthenticated, admin, tenant A, tenant B and staff where supported. Test ownership on reads AND mutations, including substituted nested IDs. A hidden UI action is not authorization.
3. Preserve JWT auth, refresh-token conditional replacement, replay/concurrent refresh rejection, sessionVersion and revocation after logout/password changes. Preserve API response shape, including `_id` compatibility.
4. Trace upload purpose, validation, owner, attachment and deletion separately. Do not allow arbitrary Cloudinary public-ID deletion. Inspect configuration behavior with synthetic/missing values, not actual secrets.
5. Review Decimal money, approval authority, duplicate requests and transaction boundaries. Establish a reachable scenario before labelling a concern a vulnerability.
6. Report actionable findings with file/line, scenario, impact and test evidence. Distinguish confirmed issues and coverage limits. Use the requested report format without creating extra reports automatically.

Use `backend/src/auth/guards/resource-access.spec.ts` and `backend/prisma/verify-app.cjs` for targeted verification. The latter uses real PostgreSQL but replaces Cloudinary and throttling; report those limits.
