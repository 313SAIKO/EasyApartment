---
name: easyapartment-browser-testing
description: Explore or debug EasyApartment browser workflows and implement repeatable Playwright regression tests; distinguish mocked UI checks from real NestJS and PostgreSQL flows.
---

# EasyApartment browser testing

Adapted from Microsoft playwright-cli. Source pin and update procedure: [skill map](../../../docs/agent-skills.md).

- Inspect `frontend/playwright.config.ts`, `frontend/tests/ui.spec.ts` and the relevant frontend/API code before choosing a test layer.
- Existing UI tests route all `/api/v1` requests to mocks and insert a fake access token. Preserve them for deterministic UI states; do not describe them as real authentication or database verification.
- For a real full-stack regression, use a separate suite/config without those routes or the fake token. Start the real NestJS API and a frontend built with its API URL; isolate ports and verify readiness. Confirm API URL at build time because public Next environment values are compiled in.
- Use only an identifiable fixture namespace in the development/test database. Seed and clean up owned fixture IDs; never truncate shared tables or delete all users.
- Prioritize login, admin creates tenant/contract, creates invoice, tenant sees own invoice, rejects another tenant's data, and logout invalidates the session. Test concurrent refresh and replay at the API layer where deterministic.
- Use the browser mechanism allowed by the current environment. When playwright-cli is available and permitted, inspect fresh snapshots before interacting and collect console/network evidence. Do not install a global CLI or reuse a user's signed-in browser profile automatically.
- Turn discoveries into Playwright Test assertions using role/label locators, isolated contexts and condition-based waiting. A manual/CLI walkthrough alone is not a regression test.
- Run existing UI checks from `frontend`: `npm run build -- --webpack`, then `npm run test:ui`. Install browser binaries only when needed and permitted. Do not treat API mocks as a substitute for unavailable services.
- Record which of browser, real API, real PostgreSQL, Cloudinary and throttling actually ran. Screenshots/traces must use synthetic tenant data and exclude tokens.
