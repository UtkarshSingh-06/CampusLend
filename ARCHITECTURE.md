# CampusLend Architecture

## Purpose

CampusLend lets university students list, discover, request, lend, and return shared physical items. The current system serves one shared community. The target system supports multiple universities with tenant isolation.

## Current system

Modular monolith:

```
client/   React 18 + Vite SPA
server/   Express REST API
MongoDB   Users, Items, Loans, Reviews
```

Request flow:

```
React page → Axios (/api) → Express route → validator → controller → service → Mongoose model
```

Auth: short-lived access JWT in `localStorage` plus rotating `httpOnly` refresh cookie. Tenant context comes from membership, not from a trusted client organization id.

## Backend layout

| Layer | Location | Responsibility |
|-------|----------|----------------|
| App bootstrap | `server/src/index.js`, `server/src/app.js` | Env, DB connect, HTTP server, middleware |
| Routes | `server/src/routes/` | Path mapping and auth gates |
| Validators | `server/src/validators/` | express-validator rules |
| Controllers | `server/src/controllers/` | HTTP in/out |
| Services | `server/src/services/` | Business rules and transactions |
| Models | `server/src/models/` | Schemas and indexes |
| Middleware | `server/src/middleware/` | Auth, validation, uploads, errors |

Cross-cutting utilities: `asyncHandler`, `AppError`, `sendSuccess`, `runInTransaction`, image URL sanitization.

## Data models

### User

- `name`, `email` (unique, lowercase), `password` (bcrypt cost 12, `select: false`)
- timestamps
- No role, verification, suspension, or organization fields

### Item

- `owner`, `title`, `description`, `category`, `condition`, optional `imageUrl`
- `isListed` owner-controlled
- `isAvailable` system-controlled while an approved/borrowed loan exists
- Indexes: `owner`, `{ category, condition }`, text on `title` + `description`, `{ isListed, isAvailable }`

### Loan

- `item`, `borrower`, `owner`, `status`, `message`, lifecycle timestamps, `dueDate`
- `statusHistory[]` with `{ status, at, by }`
- Indexes: borrower/owner/item + status
- Partial unique: one `approved` or `borrowed` loan per item
- Partial unique: one `requested` loan per borrower+item

### Review

- `loan`, `reviewer`, `reviewee`, `rating` 1–5, optional `comment`
- Unique `{ loan, reviewer }`

## Loan state machine

```
requested → approved → borrowed → returned
requested → rejected
requested → cancelled
approved  → cancelled
```

Actors:

- Approve / reject / handover / return: item owner
- Cancel: borrower, only from requested or approved
- Borrower cannot approve their own request because they cannot own the item they requested

Invalid transitions return 422. Unauthorized actors return 403.

## Transactions

`runInTransaction` uses `session.withTransaction` and maps duplicate-key and write-conflict errors to HTTP 409.

Used for:

- Loan request creation
- Approval, including item reservation and auto-reject of competing requests
- Cancel and return, when availability may change
- Item deletion with blocking-loan checks

Reject and handover currently use single-document updates.

Production MongoDB must be a replica set. Tests and `npm run dev:memory` use `MongoMemoryReplSet`.

## Frontend layout

Routes in `client/src/App.jsx`:

| Path | Access | Page |
|------|--------|------|
| `/` | public | Home |
| `/items` | public | Discover |
| `/items/:id` | public | Item detail |
| `/login`, `/register` | public | Auth |
| `/items/new`, `/items/:id/edit` | protected | Listing form |
| `/my-items` | protected | Owner listings |
| `/loans` | protected | Requests and loan actions |
| `/dashboard` | protected | Analytics |
| `*` | public | Not found |

State: React Context for auth and toasts. No Redux.

Vite proxies `/api` and `/uploads` to `http://localhost:5001`.

## Target architecture

Remain a modular monolith. Add modules rather than services:

- Identity: verification, refresh tokens, account lifecycle
- Authorization policies and roles
- Loan operations: deadlines, extensions, disputes, idempotency
- Notifications with background workers
- Messaging
- Organizations and memberships
- Administration and audit logs
- Object storage adapter
- Email adapter

Tenant rule: never trust a client-supplied `organizationId`. Resolve the active organization from authenticated membership. Cross-tenant access fails by default.

## Implemented since the Phase 0 audit

- Refresh-token sessions, email verification, password reset, roles, suspension
- Organization and membership models with query scoping
- Loan pickup deadlines, extensions, disputes, events, and a local job loop
- Notifications, messaging, saved listings, reports, admin APIs
- Health check with MongoDB ping, request IDs, structured logs, Docker/CI files

## Known architectural gaps

- Local filesystem media; object storage adapter reports unconfigured providers as not ready
- Console email in development; production email stays blocked without a provider
- Job loop runs in-process rather than a separate worker/Redis queue
- Frontend bundle is a single ~664 kB JS chunk
- Live cloud monitoring, backups, and staging are not provisioned

