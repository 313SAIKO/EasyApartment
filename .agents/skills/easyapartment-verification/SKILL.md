---
name: easyapartment-verification
description: Assess evidence before reporting an EasyApartment implementation complete by matching behavior claims to unit, PostgreSQL, UI or external-service verification.
---

# EasyApartment verification before completion

Adapted from Superpowers verification-before-completion; [source pin and routing](../../../docs/agent-skills.md).

- Map material behavior claims to checks and inspect real output/exit status after the relevant change. Do not rerun unchanged suites for every progress update.
- Backend logic/guards: `npm test -- --runInBand` in backend, or a relevant Jest filter. Mocked tests establish only their tested behavior.
- Real PostgreSQL: `npm run test:e2e` in backend with authorized easyapartment_dev. It builds and invokes prisma/verify-app.cjs. test:integration is an alternative entrypoint, not another independent suite.
- That verifier replaces UploadService and ThrottlerGuard. Report Cloudinary and real throttling unverified unless separately exercised. Restrict fixture cleanup to identifiable test data.
- Frontend UI: `npm run build -- --webpack` then `npm run test:ui` in frontend when relevant. Current UI checks mock APIs and do not establish browser-to-database coverage.
- Build/type/lint checks prove only their own properties. Reproduce changed behavior, and inspect desktop/mobile rendering for visual work using synthetic data.
- Skill-only changes: `python scripts/validate_skills.py`. App/database tests do not prove Markdown routing or source integrity.
- Review final diff/file list; preserve unrelated edits. Report changes, actual checks and unresolved limitations in Thai. Never claim a deployment, upload or test ran unless it did.
