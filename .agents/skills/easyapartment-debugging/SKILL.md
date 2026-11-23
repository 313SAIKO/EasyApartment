---
name: easyapartment-debugging
description: Investigate EasyApartment bugs, failed tests and frontend/API/database mismatches using reproducible evidence and one hypothesis at a time before changing code.
---

# EasyApartment systematic debugging

Adapted from Superpowers systematic-debugging; [source pin and routing](../../../docs/agent-skills.md).

1. Read the full error and failed expectation. Reproduce with the smallest relevant input/test. Inspect current diff and relevant history.
2. Trace UI request/state, Axios refresh, Nest guard/DTO/controller, service, Prisma and constraints. Separate unavailable external services or wrong build-time API URLs from application defects.
3. Collect only necessary metadata. Never log credentials, tokens, connection URLs, identity documents, request bodies or tenant records. Remove temporary diagnostics after use.
4. Form a falsifiable hypothesis; run a focused check and change one causal factor. After repeated failures revisit assumptions and gather different evidence rather than stacking speculative patches.
5. Make the narrow fix, preserving user changes and API compatibility. Add meaningful regression coverage when warranted; do not impose tests for wording-only changes.
6. Reproduce the original symptom and run relevant layer checks. Mocks cannot settle PostgreSQL isolation or actual Cloudinary behavior.

Continue through recoverable errors independently. Ask only for essential missing information/access/authorization. This workflow does not mandate worktrees, delegated agents, deletion of existing code or repeated approval stops.
