# CampusLend Master Plan

Status date: 2026-12-20  
Repository: CampusLend  
Current branch: `main`  
Working tree at audit start: clean, up to date with `origin/main`  
HEAD: `f0a62c7` — Documented dependency install script fallback

This plan turns the existing MERN application into a secure, multi-tenant university resource-sharing platform. The current codebase is the foundation. Work proceeds incrementally.

## Current product state

CampusLend is a working single-community lending app:

- JWT register/login, bcrypt password hashing
- Item CRUD, search, category filter, pagination
- Loan state machine: requested → approved → borrowed → returned, plus reject/cancel
- Transactional approval, cancel, return, request creation, and item deletion
- Reviews after completed loans
- Personal dashboard analytics
- Local image upload for development

It is a solid campus prototype. It is not yet a production university platform.

## Architecture decision

Keep a modular monolith:

- Frontend: React 18 + Vite
- Backend: Node.js + Express
- Database: MongoDB replica set via Mongoose
- Auth: JWT, evolving to short-lived access tokens plus rotating refresh tokens

Add later, only when needed:

- Object storage for images
- Transactional email
- Redis + BullMQ for notifications and reminders
- GitHub Actions CI
- Docker for reproducible deploys

Do not introduce microservices or Kubernetes unless operations require them.

## Phase status

| Phase | Name | Status |
|-------|------|--------|
| 0 | Repository audit and baseline | DONE |
| 1 | Backend engineering hardening | IN_PROGRESS |
| 2 | Complete loan management system | IN_PROGRESS |
| 3 | Product features | IN_PROGRESS |
| 4 | Multi-tenant architecture | IN_PROGRESS |
| 5 | Administration and moderation | IN_PROGRESS |
| 6 | Frontend product completion | IN_PROGRESS |
| 7 | Infrastructure and DevOps | IN_PROGRESS |
| 8 | Testing and quality assurance | IN_PROGRESS |
| 9 | Monitoring and production operations | IN_PROGRESS |

The application is still **not production-ready**. Live email, object storage, Stripe keys, cloud deploy, Playwright, and executed k6/load runs remain blocked or unfinished.

## Execution order

1. Finish Phase 0 documentation and baseline evidence.
2. Harden authentication, authorization, and data integrity.
3. Complete the loan lifecycle, including deadlines, overdue handling, and disputes.
4. Add product features students need: verification, media, notifications, messaging, reputation.
5. Introduce tenant isolation with Organization and Membership models.
6. Add administration and moderation.
7. Complete the frontend against the real APIs.
8. Add Docker, CI, environment templates, and deployment docs.
9. Expand automated tests, including E2E.
10. Add monitoring, backups, and operational runbooks.

## Critical defects found in Phase 0

These were verified against running code, not inferred from the README.

1. **Mass assignment on item create.** Fixed in the first hardening pass.
2. **Public owner email disclosure.** Fixed in the first hardening pass.
3. **Unlisted items are readable by ID.** Fixed in the first hardening pass.
4. **Long-lived JWT in localStorage.** Access tokens last 7 days. Logout is client-side only. Stolen tokens remain valid until expiry.
5. **No email verification, password reset, roles, or account suspension.**
6. **Approved loans never expire.** `dueDate` is set on approval, but inventory stays blocked until cancel, handover, or return.
7. **Uploads are local disk and world-readable** under `/uploads`. MIME type is trusted; file magic bytes are not checked. Multer 1.x is deprecated and has known vulnerabilities.
8. **No CI, Docker, staging, or production deploy path.**
9. **Health check does not verify MongoDB.** `GET /api/health` returns `{ status: "ok" }` without a database ping.
10. **Indexes are not synced on production startup.** Only tests and `dev:memory` call `Loan.syncIndexes()`.

## Highest-priority next work

After Phase 0, start Phase 1:

1. P1-01 Review registration and login
2. P1-16 Review every endpoint for unauthorized data access
3. P1-12 Resource ownership checks, including the verified mass-assignment and unlisted-item defects
4. Continue authentication hardening: rate limits, token lifecycle, password policy

External services that will later need credentials:

- MongoDB Atlas
- Object storage (S3 or Cloudinary)
- Transactional email (SES or Resend)
- Optional Sentry
- Optional Redis

Until those credentials exist, implement the integration boundary, test it locally, and mark the live integration BLOCKED.

## Documentation map

| File | Purpose |
|------|---------|
| `MASTER_PLAN.md` | Roadmap and phase status |
| `TASK_TRACKER.md` | Task-level status, evidence, acceptance criteria |
| `ARCHITECTURE.md` | Current and target architecture |
| `API_DOCUMENTATION.md` | Current API contract |
| `SECURITY.md` | Security posture and gaps |
| `DEPLOYMENT.md` | Current run path and production gaps |
| `CHANGELOG.md` | Notable changes |
| `TESTING.md` | Test strategy and baseline results |
| `docs/ARCHITECTURE.md` | Original design notes, preserved |

## Git policy for this effort

- Work locally.
- Do not push to GitHub unless explicitly asked.
- Do not commit unless explicitly asked.
- Never force-push `main`.
