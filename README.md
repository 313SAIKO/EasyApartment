# EasyApartment

[![CI](https://github.com/313SAIKO/EasyApartment/actions/workflows/ci.yml/badge.svg)](https://github.com/313SAIKO/EasyApartment/actions/workflows/ci.yml)

A full-stack apartment management application for managing rooms, rental contracts, monthly invoices, payment verification, and maintenance requests. It provides separate workspaces for administrators and tenants, with responsive layouts for desktop and mobile devices.

The interface is currently in Thai, including date and currency formatting.

EasyApartment began as a six-person university project. I built the maintenance request workflow, from the REST API to the screens for tenants and staff. I now maintain the project independently with the team's permission. Since taking it on, I have replaced MongoDB with PostgreSQL and Prisma, redesigned the dashboards, and added automated API and browser tests.

**Live demo:** [easy-apartment-ten.vercel.app](https://easy-apartment-ten.vercel.app). The API runs on Render's free plan, so the first sign-in after a quiet period can take about a minute. Use Chrome or Edge, because Safari blocks the session cookie the web app and the API share across sites. Demo account credentials are shared with reviewers on request. All demo data is synthetic. The demo accounts cannot change their password, and the database returns to the demo data whenever the API restarts, so each reviewer starts from the same state.

[Changes since the team project](#improvements-to-the-original-project) · [Try the project locally](#suggested-walkthrough) · [Testing and CI](#testing-and-ci)

[Backend setup (Thai)](backend/README.md) · [Frontend setup (Thai)](frontend/README.md) · [Deployment guide (Thai)](docs/deployment.md) · [GitHub Actions](https://github.com/313SAIKO/EasyApartment/actions/workflows/ci.yml)

![EasyApartment administrator dashboard with prioritized daily tasks](docs/screenshots/admin-dashboard.png)

*Screenshots use synthetic accounts and test data to demonstrate the interface. They do not contain real tenant records.*

## Case study — payment review history

When a tenant resubmitted a payment slip, the invoice used to lose the previous reviewer's ID and review time. Administrators can now open an invoice and follow each submission, rejection and approval. The history records who changed the status and when. It starts at rollout for existing invoices and at creation for new ones.

The case study follows one disputed payment from the original risk through access rules, implementation and acceptance checks. [Read the case study and verification results (Thai)](docs/payment-review-scope.md) · [View the administrator's screen with sample data](docs/screenshots/invoice-review-history.png)

## Security assessment

A self-assessment against OWASP Top 10 found 16 issues, including open self-registration, user enumeration, refresh tokens in `localStorage`, deletion of other users' files through a client-chosen Cloudinary ID, vulnerable production dependencies, missing security event logging, and a Content Security Policy without `script-src`. All 16 are fixed. Each fixed exploit was replayed against the code before and after the change, 106 automated checks now pass, and `npm audit` reports no known vulnerabilities in production dependencies. Security events are written as JSON lines for a SIEM ([event reference](docs/security/security-events.md)). Two informational items remain open: per-account sign-in throttling and signed URLs for payment slips. [Read the report (Thai)](docs/security/pentest-report-2026-12.md)

## Network lab

A [network lab](docs/security/network-lab.md) (Thai) runs the app in zones behind an nftables firewall: internet, DMZ, data and SIEM. Every dropped packet and every API security event goes to Wazuh. The SIEM dashboard is reachable only over a WireGuard VPN. An attack scenario covers port scanning, password guessing, a stolen-password sign-in, token replay, a disguised upload, privilege probing, lateral movement, egress and management access without the VPN. It raised 14 Wazuh detections mapped to MITRE ATT&CK. Nmap, Nuclei and OWASP ZAP scans confirmed the segmentation. They found no high-severity issues. After a nonce-based Content Security Policy, ZAP reports no medium-severity findings and one low-severity finding left by design.

## Features

| Role | Capabilities |
| --- | --- |
| Administrator | View room availability, add and delete rooms, register tenants, manage contracts, issue rent and utility invoices, review payment receipts, manage maintenance requests, and export CSV reports. |
| Tenant | View personal contracts and invoices, upload proof of payment, report maintenance issues, update profile information, and change passwords. |

The administrator dashboard brings payment reviews, maintenance requests, and invoice creation into one workspace. Rooms can be searched and filtered by floor and status. The tenant dashboard highlights the latest invoice and payment progress, with four primary navigation items on mobile.

<details>
<summary>View the sign-in page and tenant workspace</summary>

![EasyApartment sign-in page](docs/screenshots/login.png)

![Tenant dashboard with the latest invoice and payment progress](docs/screenshots/tenant-dashboard.png)

<img src="docs/screenshots/tenant-mobile.png" alt="Tenant workspace on mobile with bottom navigation" width="320" />

</details>

## Improvements to the original project

- Migrated persistence from MongoDB to **PostgreSQL and Prisma**, with SQL migrations and demo seed data.
- Added role-based authorization and ownership checks so tenants can access only their own records.
- Implemented session revocation on logout and password changes, together with refresh token rotation, a 30-second grace window for lost responses, and session revocation when an old token is replayed.
- Hardened authentication and uploads: no public self-registration, one sign-in error for unknown emails and wrong passwords, refresh tokens in an HttpOnly cookie instead of `localStorage`, image type checks from file bytes, and security headers on the API and web app.
- Improved consistency across rooms, contracts, and invoices, including preventing multiple active contracts for one room and restoring meter readings when the latest eligible invoice is deleted.
- Redesigned the interface with task-focused cards, clear status indicators, keyboard support, responsive layouts, reduced-motion support, and loading, empty, error, and retry states.
- Added automated tests and **GitHub Actions** builds and checks for pushes and pull requests.
- Installed **UI UX Pro Max** with its local guidance search tools and adapted its recommendations to the project. See the [skill guide](docs/agent-skills.md) and [design system](design-system/easyapartment/MASTER.md), both currently documented in Thai.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS |
| Backend | NestJS, TypeScript, JWT, Argon2 |
| Database | PostgreSQL 18, Prisma |
| Image storage | Cloudinary |
| Testing and CI | Jest, Supertest, Playwright, GitHub Actions |

<a id="local-setup"></a>

## Run with Docker

Requirements: Docker with Compose v2.

```sh
cp .env.example .env        # fill in the secrets; .env is not committed
docker compose up --build
```

Open [http://localhost:3001](http://localhost:3001). Compose starts the stack in this order:

1. PostgreSQL 18 starts.
2. A one-off job applies the migrations and creates the demo data.
3. The API starts at `http://localhost:3000/api/v1`.
4. The web app starts.

`docker compose down` stops the stack and keeps the data. Adding `-v` also removes the database volume.

The compose file keeps the database on an internal network that is not published to the host, and publishes the API and web app on `127.0.0.1` only. Containers run as a non-root user with a read-only filesystem, all Linux capabilities dropped, and `no-new-privileges`. The API writes [security events](docs/security/security-events.md) to `docker compose logs api`.

## Local setup

Requirements: **Node.js 24**, npm, and **PostgreSQL 18**.

1. Create an empty PostgreSQL database named `easyapartment_dev`.
2. Follow the [backend setup guide](backend/README.md) to configure `.env`, apply migrations, create demo data, and start the API.
3. Follow the [frontend setup guide](frontend/README.md) to configure the API URL and start the application.
4. Open [http://localhost:3001](http://localhost:3001).

Demo accounts use the initial password configured through `SEED_PASSWORD` in your untracked `.env` file (`backend/.env` for the local setup):

| Account | Demo scenario |
| --- | --- |
| `admin@example.test` | Administrator workspace. |
| `admin@saiko.ceo` | Second administrator, same access. |
| `tenant1@example.test` | Tenant in DEMO-101, with a contract, a November 2026 invoice, and a maintenance request. |
| `tenant2@example.test` | Tenant without an active contract. |

**DEMO-102** is available for trying tenant registration. Running the seed again preserves existing records and passwords.

## Suggested walkthrough

1. Sign in as an administrator, review the room overview, add a room, and open its details.
2. Register a tenant in an available room, create a contract, and retrieve the temporary password.
3. Issue an invoice using the latest meter readings, then sign in as the tenant to view it.
4. Upload a bank transfer receipt as the tenant, then return to the administrator workspace to verify the payment. **Uploading images requires Cloudinary configuration.**
5. Submit a maintenance request, update its status as an administrator, and download a CSV report.

## Testing and CI

GitHub Actions runs three jobs on Ubuntu with Node.js 24:

- **Project skills:** validates skill names, documentation links, pinned sources, and bundle integrity.
- **Backend:** builds the API, runs unit and access-control tests, and verifies application workflows against a fresh PostgreSQL 18 database.
- **Frontend:** checks hosted startup configuration, builds the application, and runs Chromium tests at desktop, mobile, and selected tablet sizes, with reports and screenshots.

The badge above links to the latest workflow results. Test commands are documented in the [backend](backend/README.md#testing) and [frontend](frontend/README.md#testing) guides.

UI tests use mocked APIs. Backend integration tests use a real PostgreSQL database but mock Cloudinary and the rate limiter. These checks do not verify uploads to the live Cloudinary service.

## Online deployment

The [live demo](https://easy-apartment-ten.vercel.app) runs its frontend on Vercel. The API (`https://easyapartment-api.onrender.com/api/v1`) and PostgreSQL run on Render from `render.yaml`, which also deploys a [second copy of the frontend](https://easyapartment-web.onrender.com). The [deployment guide](docs/deployment.md) describes how to deploy all three services on Render. Configure the API URL before building the frontend and allow the frontend's origin in the backend. Use a dedicated demo database and verify the deployed workflows after publication.

## Demo limitations

- Demo data is created in a fresh database; migration of the original MongoDB records is outside the current scope.
- Payments are verified manually from uploaded bank transfer receipts. The application is not integrated with a payment gateway.
- The QR code and bank details on invoice pages are for demonstration only and must not be used to transfer real funds.
- Password recovery relies on an administrator verifying the tenant's identity and issuing a temporary password. Automated password-reset emails are not available.
- Removing an avatar clears the profile reference. Ownership tracking for Cloudinary files and cleanup of unused images remain areas for further development.

## Credits

Independently maintained by [313SAIKO](https://github.com/313SAIKO), with permission from the **EasyProperty Team**. The project originated as a team assignment; original contributor credits and development history are available in the [upstream repository](https://github.com/kam345678/EasyApartment).
