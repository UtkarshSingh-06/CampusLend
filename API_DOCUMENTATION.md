# CampusLend API Documentation

Base URL (local): `http://localhost:5001`  
API prefix: `/api`  
Success shape: `{ "success": true, "data": ..., "meta"?: ... }`  
Error shape: `{ "success": false, "message": "...", "errors"?: ..., "code"?: ... }`

Auth header: `Authorization: Bearer <access token>`  
Refresh cookie: `campuslend_refresh` (`httpOnly`, path `/api/auth`)  
Optional tenant header: `x-organization-id` (accepted only if the caller has an active membership)

## Health

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/health` | no | Pings MongoDB. Returns status, db, storage, email adapter, requestId. 503 if the database is down. |

## Auth

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/auth/providers` | no | `{ google: { enabled, clientId } }`. `clientId` is the public Google OAuth client ID. |
| POST | `/api/auth/register` | no | Creates a student, default membership, verification email, access token, refresh cookie |
| POST | `/api/auth/login` | no | Same error for unknown email and bad password |
| POST | `/api/auth/google` | no | `{ credential }` Google ID token. Creates or links a verified user and issues the same session as password login. Requires `GOOGLE_CLIENT_ID`. |
| POST | `/api/auth/refresh` | cookie | Rotates refresh token; reuse revokes the user's sessions |
| POST | `/api/auth/logout` | yes | Revokes the refresh session and clears the cookie |
| GET | `/api/auth/me` | yes | Current user |
| POST | `/api/auth/verify-email` | no | `{ token }` |
| POST | `/api/auth/resend-verification` | yes | Issues a new verification token |
| POST | `/api/auth/forgot-password` | no | Always `{ accepted: true }` |
| POST | `/api/auth/reset-password` | no | Single-use token; revokes refresh sessions |
| PATCH | `/api/auth/preferences` | yes | `{ email?, inApp? }` |

Access token default: `JWT_EXPIRES_IN` or `15m`.

## Items

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/items` | optional | Tenant-scoped listed items. Query: `q`, `category`, `condition`, `availableOnly`, `sort=newest\|oldest`, `page`, `limit` |
| GET | `/api/items/mine` | yes | Current user's items |
| GET | `/api/items/:id` | optional | Cross-tenant and unlisted items return 404 unless the viewer is the owner |
| POST/PATCH/DELETE | `/api/items` | verified | Owner writes; organization comes from membership |

## Loans

All loan routes require a verified account. Critical POSTs honor `Idempotency-Key`.

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/loans` | Participant list |
| POST | `/api/loans` | Request an item in the caller's organization |
| GET | `/api/loans/:id` | Borrower or owner |
| GET | `/api/loans/:id/history` | Immutable loan events |
| POST | `/api/loans/:id/approve\|reject\|cancel\|borrowed\|returned` | Existing state machine |
| POST | `/api/loans/:id/extension` | Borrower requests a later due date |
| POST | `/api/loans/:id/extension/approve\|reject` | Owner decision |
| POST | `/api/loans/:id/disputes` | Open a dispute |

Approval sets `dueDate` and `pickupDeadline`. A scheduled job cancels approved loans whose pickup window expired and releases inventory.

## Product APIs

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/notifications` | yes | In-app notifications |
| POST | `/api/notifications/:id/read` | yes | Mark one read |
| POST | `/api/notifications/read-all` | yes | Mark all read |
| GET/POST/DELETE | `/api/saved-items` | yes | Saved listings |
| GET/POST | `/api/conversations` | yes | List or create a conversation |
| GET/POST | `/api/conversations/:id/messages` | yes | Participants only |
| POST | `/api/conversations/:id/read` | yes | Mark messages read |
| POST | `/api/reports` | verified | Report item, user, or conversation |
| GET | `/api/users/:id/profile` | no | Public name, verification, reputation, reviews |
| GET | `/api/organizations/mine` | yes | Memberships |
| POST | `/api/organizations/join` | yes | Join by slug |

## Admin

Requires `moderator`, `institution_admin`, or `platform_admin`. Account status and role changes require an institution or platform admin.

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/admin/analytics` | Campus counts |
| GET | `/api/admin/users` | Members |
| PATCH | `/api/admin/users/:id/status` | Suspend or deactivate |
| PATCH | `/api/admin/users/:id/role` | Change role |
| PATCH | `/api/admin/items/:id` | Unlist or restore |
| GET/PATCH | `/api/admin/reports` | Moderation queue |
| GET | `/api/admin/disputes` | Dispute queue |
| POST | `/api/admin/disputes/:id/resolve` | Resolve dispute |
| GET | `/api/admin/audit-logs` | Admin actions |
| POST | `/api/admin/jobs/run` | Run scheduled jobs now |

## Payments

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/payments/status` | no | Active provider (`stripe` or `local`) and readiness |
| GET | `/api/payments` | verified | Payments for the caller as borrower or owner |
| POST | `/api/payments/loans/:loanId/checkout` | verified borrower | Creates a checkout session for an approved unpaid loan |
| GET | `/api/payments/:id` | verified party | Payment detail |
| POST | `/api/payments/:id/confirm` | verified borrower | Local adapter only. Test card `4242424242424242` succeeds; `4000000000000002` declines |
| POST | `/api/payments/webhook` | Stripe signature | Marks Checkout sessions paid |

Owners set `depositAmount` and `rentalFee` in USD on item create/update. Approval snapshots those amounts onto the loan. Live Stripe stays blocked until secret and webhook keys exist.

## Reviews, uploads, dashboard

Unchanged in purpose: reviews after returned loans, multipart image upload with magic-byte checks, dashboard analytics for the caller.
