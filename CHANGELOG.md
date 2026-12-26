# Changelog

## 2026-12-26 — Google sign-in alongside email and password

### Added

- Google Identity Services login and signup via a verified ID token
- Existing email accounts can be linked after Google confirms the same verified email
- Email/password login remains available

## 2026-12-20 — Payment gateway for deposits and rental fees

### Added

- Stripe Checkout when `STRIPE_SECRET_KEY` is set, with signed webhook confirmation
- Local payment adapter for development and tests, using Stripe-style test cards
- Listing deposit and rental fee fields; handover blocked until an approved paid loan is settled
- Deposit refund on return; full refund if a paid approved loan is cancelled or pickup expires

### Tests

- Backend suite: 85/85 passed

## 2026-12-20 — Sessions, loans, tenancy, and product APIs

### Added

- Short-lived access tokens, hashed rotating refresh cookies, logout revocation, and password reset
- Organization membership resolved from the authenticated user; client organization IDs are accepted only after membership checks
- Pickup deadlines, overdue/due-soon jobs, extensions, disputes, immutable loan events, and idempotency keys
- Notifications, conversations, saved listings, reports, public reputation profiles, and admin moderation APIs
- Frontend pages for password reset, notifications, messages, saved items, profiles, and administration
- Dockerfiles, Compose, CI workflow, health checks with MongoDB ping, request IDs, and structured logs

### Tests

- Backend suite: 83/83 passed
- Frontend suite: 8/8 passed
- Browser: Discover filters, login, dashboard, loans, saved listings, profile, forgot-password, and mobile menu

## 2026-12-20 — Authorization and identity hardening

### Fixed

- Ignored client-supplied `owner`, `isListed`, and `isAvailable` on item create
- Stopped returning user emails on item, loan, and review payloads
- Hid unlisted items from everyone except the owner
- Mapped duplicate registration races to HTTP 409
- Rejected passwords longer than 72 characters
- Hid internal 500 messages in production

### Tests

- Backend suite: 64/64 passed
- Frontend suite: 8/8 passed

## 2026-12-20 — Phase 0 repository audit

Documentation-only baseline. No application source changes.

### Added

- `MASTER_PLAN.md`
- `TASK_TRACKER.md`
- `ARCHITECTURE.md`
- `API_DOCUMENTATION.md`
- `SECURITY.md`
- `DEPLOYMENT.md`
- `TESTING.md`
- `CHANGELOG.md`

### Verified

- Backend tests: 59/59 passed
- Frontend tests: 8/8 passed
- Client production build succeeded
- Confirmed item-create mass assignment, public owner emails, and unlisted item reads

### Notes

- Existing `docs/ARCHITECTURE.md` was preserved.
- Nothing was pushed to GitHub.
