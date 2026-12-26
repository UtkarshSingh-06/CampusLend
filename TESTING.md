# CampusLend Testing

## Latest executed run — 2026-12-26

Environment: Node `v26.15.0`, unsandboxed local run so MongoMemoryReplSet could start.

### Backend

```
Test Suites: 15 passed, 15 total
Tests:       94 passed, 94 total
```

Includes `tests/auth.google.test.js` for Google ID-token verification, account linking, and password login remaining available.

### Frontend

```
Test Files  5 passed (5)
Tests       9 passed (9)
```

### Browser checks

- Login and register keep email/password and show the Google sign-in area
- Without `GOOGLE_CLIENT_ID`, the UI explains that Google sign-in needs a client ID
- Alice password login still reaches the dashboard
- New email/password registration still reaches email verification

## Previous run — 2026-12-20

Environment: Node `v26.15.0`, unsandboxed local run so MongoMemoryReplSet could start.

### Backend

```
Test Suites: 13 passed, 13 total
Tests:       85 passed, 85 total
```

Suites include the original loan/item/auth coverage plus:

- `tests/auth.lifecycle.test.js`
- `tests/auth.rateLimit.test.js`
- `tests/authz.test.js`
- `tests/errorHandler.test.js`
- `tests/platform.test.js` — refresh rotation/reuse, logout revocation, password reset, tenant isolation, pickup expiry, saved items, messages, notifications, reports, admin access, health
- `tests/payments.test.js` — deposit checkout, declined card, handover gate, deposit refund, stranger checkout rejection

### Frontend

```
Test Files  5 passed (5)
Tests       8 passed (8)
```

### Lint and build

- `npm run lint`: 0 errors, 3 existing client warnings
- `npm run build --prefix client`: succeeded, 663.86 kB JS chunk warning

### Browser checks

Exercised on `http://localhost:5173` against the in-memory API:

- Discover filters (category)
- Login as seed user Alice
- Dashboard, Requests, Saved, Messages, Alerts, Profile
- Save listing from item detail
- Forgot-password page
- Mobile menu at 390×844

## How to run

```bash
npm test
cd server && npm test
cd client && npm test
```

Backend tests need permission to spawn `mongod`.

## Remaining gaps

- Playwright E2E suite is not installed
- k6 script exists at `load/health.k6.js` and was not executed
- No automated accessibility audit
- Frontend tests still cover a small slice of the new pages
- Live email and object storage cannot be tested without credentials
