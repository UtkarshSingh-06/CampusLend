# CampusLend — Architecture Proposal

## Overview

Monorepo with `server/` (Express + Mongoose) and `client/` (Vite + React). JSON REST API; JWT in `Authorization: Bearer`. Layered backend: routes → controllers → services → models.

## Data models

### User
| Field | Type | Notes |
|-------|------|--------|
| name, email, password | string | email unique, password bcrypt |
| createdAt | Date | |

### Item
| Field | Type | Notes |
|-------|------|--------|
| owner | ObjectId → User | |
| title, description | string | |
| category | enum | textbook, electronics, tools, lab, camera, other |
| condition | enum | new, good, fair, worn |
| imageUrl | string (optional) | http(s) only; category illustration when omitted |
| isListed | boolean | owner-only; never overwritten by loans |
| isAvailable | boolean | system-managed when `isListed`; false while approved/borrowed active loan |

Indexes: `owner`, text/title, compound for filters.

### Loan
| Field | Type | Notes |
|-------|------|--------|
| item, borrower, owner | ObjectId | owner denormalized from item |
| status | enum | requested, approved, rejected, borrowed, returned, cancelled |
| statusHistory | [{ status, at, by }] | every transition |
| requestedAt, approvedAt, rejectedAt, borrowedAt, dueDate, returnedAt, cancelledAt | Date | |
| dueDate | set on approve/borrow | |

**Partial unique index:** `{ item: 1 }` unique where `status ∈ { approved, borrowed }`.

### Review
| Field | Type | Notes |
|-------|------|--------|
| loan, reviewer, reviewee | ObjectId | |
| rating | 1–5 | |
| comment | string | optional |

**Unique compound:** `{ loan, reviewer }` — one review per party per completed loan.

## Loan state machine

```
                    ┌──────────┐
                    │ requested│
                    └────┬─────┘
         approve │ reject │ cancel (borrower)
                ▼        ▼        ▼
           approved  rejected  cancelled
                │
    borrow │ cancel (borrower)
                ▼
            borrowed ──return (owner confirms)──► returned
```

| From | To | Actor |
|------|-----|--------|
| requested | approved, rejected, cancelled | owner / owner / borrower |
| approved | borrowed, cancelled | owner (handover) / borrower |
| borrowed | returned | owner |

Invalid transitions → **422**.

## MongoDB replica set

Multi-document **transactions** (Mongoose `session.withTransaction`) are used for:

- Loan **approval** (item reserve + loan save + auto-reject competing `requested` loans — all share one session).
- Loan **cancellation** and **return** when availability may change.
- **Item delete** (blocking-loan check + delete in one transaction).
- **Borrow request** creation (item validation + loan insert + item still exists).

`npm run dev:memory` and the Jest suite use `MongoMemoryReplSet` so transactions work in dev/CI. Production requires a real replica set (e.g. Atlas).

## Double-booking prevention

1. **Partial unique index** on active loans per item (`approved` / `borrowed`).
2. **Transactional approval:** `findOneAndUpdate` on Item, approved loan `save`, then `autoRejectOtherPending` — each step passes the same `session`, so partial commits cannot occur.
3. Duplicate key / write conflicts → **409**. Competing approvers may also see **422** if a loser was auto-`rejected` before its approve runs.

## Item deletion

Delete is blocked (**409**) while any loan is `requested`, `approved`, or `borrowed`. Terminal loans do not block delete. Deletion runs inside a transaction with a second blocking-loan read immediately before `deleteOne`.

## Availability

- Approve → `isAvailable = false` (only if `isListed` and was available).
- Return / cancel (`approved` only) → `isAvailable = true` only if `isListed`.
- Cancel while `borrowed` is invalid (**422**); availability unchanged.
- Owner toggles `isListed` independently; unlisting does not delete loans.

## API surface (summary)

- `/api/auth` register, login, me
- `/api/items` CRUD, list with q/category/condition/page
- `/api/loans` create, transitions, mine
- `/api/reviews` create (guarded)
- `/api/dashboard` analytics aggregations

## Frontend

React Router, AuthContext, Axios interceptors, protected routes, pages: Home, Items, ItemDetail, Dashboard, Login/Register.