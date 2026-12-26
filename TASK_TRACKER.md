# CampusLend Task Tracker

Updated: 2026-12-20  
Statuses: `NOT_STARTED` | `IN_PROGRESS` | `BLOCKED` | `IN_REVIEW` | `DONE`

A task is `DONE` only when implementation, tests, and evidence are complete.

---

## Phase 0 — Repository audit and baseline

### P0-01 Repository inventory
- Priority: P0
- Dependencies: none
- Status: DONE
- Implementation details: Inspected root, `client/`, `server/`, `docs/`, tests, env examples, and git history. 119 tracked files at audit start. No Docker, Compose, or GitHub Actions.
- Files modified: none (audit)
- Tests executed: n/a
- Acceptance criteria: complete file inventory
- Verification evidence: glob of repository; `git status` clean on `main` at `f0a62c7`

### P0-02 Backend architecture audit
- Priority: P0
- Dependencies: P0-01
- Status: DONE
- Implementation details: Layered Express app with routes, validators, controllers, services, models. Documented in `ARCHITECTURE.md`.
- Files modified: `ARCHITECTURE.md`
- Tests executed: n/a
- Acceptance criteria: backend structure documented
- Verification evidence: read `server/src/**` including app, routes, services, models, middleware

### P0-03 Frontend architecture audit
- Priority: P0
- Dependencies: P0-01
- Status: DONE
- Implementation details: React Router SPA, AuthContext, Axios interceptors, protected routes, 10 pages. Discover has search/category/availability but no condition filter.
- Files modified: `ARCHITECTURE.md`
- Tests executed: n/a
- Acceptance criteria: frontend structure documented
- Verification evidence: read `client/src/App.jsx` and all pages/components

### P0-04 Database schema and index audit
- Priority: P0
- Dependencies: P0-02
- Status: DONE
- Implementation details: Four collections. Partial unique indexes on active loans and pending borrower requests. Production startup does not call `syncIndexes`.
- Files modified: `ARCHITECTURE.md`
- Tests executed: n/a
- Acceptance criteria: schemas and indexes recorded
- Verification evidence: `User.js`, `Item.js`, `Loan.js`, `Review.js`

### P0-05 Authentication and authorization audit
- Priority: P0
- Dependencies: P0-02
- Status: DONE
- Implementation details: JWT + bcrypt. No roles, verification, reset, refresh tokens, or revocation. Ownership checks exist in services. Public item payloads include emails.
- Files modified: `SECURITY.md`
- Tests executed: live probe of register + item create/get
- Acceptance criteria: authn/authz gaps recorded
- Verification evidence: `SECURITY.md`; probe output showing owner email on public GET

### P0-06 Loan lifecycle and transaction audit
- Priority: P0
- Dependencies: P0-02, P0-04
- Status: DONE
- Implementation details: State machine is implemented and tested. Approval/cancel/return/create/delete use transactions. Reject and handover are single-document. Approved loans do not expire. `dueDate` is informational plus dashboard overdue listing.
- Files modified: `ARCHITECTURE.md`, `API_DOCUMENTATION.md`
- Tests executed: `loanIntegrity.test.js` passed in baseline
- Acceptance criteria: lifecycle and transaction behaviour documented
- Verification evidence: `loanTransitionService.js`, `loanIntegrity.test.js`  pass

### P0-07 Existing test-suite audit
- Priority: P0
- Dependencies: P0-01
- Status: DONE
- Implementation details: 59 backend tests, 8 frontend tests. Baseline executed successfully outside the sandbox.
- Files modified: `TESTING.md`
- Tests executed: `npm test` → backend 59/59, frontend 8/8
- Acceptance criteria: baseline results recorded
- Verification evidence: `TESTING.md`

### P0-08 Environment and dependency audit
- Priority: P0
- Dependencies: P0-01
- Status: DONE
- Implementation details: Env templates exist. `npm audit`: server 22 vulns (4 critical), client 8 vulns (3 critical, 1 high). Multer 1.x deprecated. Install scripts may be skipped by current npm.
- Files modified: `DEPLOYMENT.md`, `SECURITY.md`
- Tests executed: `npm audit --prefix server`, `npm audit --prefix client`, `npm run lint`, `npm run build --prefix client`
- Acceptance criteria: env and dependency risks recorded
- Verification evidence: audit command output; lint 3 client warnings; build succeeded with chunk-size warning

### P0-09 Deployment readiness audit
- Priority: P0
- Dependencies: P0-08
- Status: DONE
- Implementation details: Local/dev path works. No Docker, CI, staging, HTTPS, object storage, email, workers, or backup runbooks.
- Files modified: `DEPLOYMENT.md`
- Tests executed: client production build
- Acceptance criteria: deployment gaps recorded; production-ready claim withheld
- Verification evidence: no Dockerfile/workflows found; `DEPLOYMENT.md`

### P0-10 Development roadmap and issue tracker
- Priority: P0
- Dependencies: P0-01 through P0-09
- Status: DONE
- Implementation details: Created master plan, tracker, architecture, API, security, deployment, testing, and changelog docs.
- Files modified: `MASTER_PLAN.md`, `TASK_TRACKER.md`, `ARCHITECTURE.md`, `API_DOCUMENTATION.md`, `SECURITY.md`, `DEPLOYMENT.md`, `TESTING.md`, `CHANGELOG.md`
- Tests executed: baseline `npm test` already recorded
- Acceptance criteria: MASTER_PLAN.md and TASK_TRACKER.md exist; audit complete; no unjustified source changes
- Verification evidence: files present; git working tree contains documentation only

---

## Phase 1 — Backend engineering hardening

### P1-01 Review registration and login
- Priority: P1
- Dependencies: P0-10
- Status: DONE
- Implementation details: Reviewed register/login routes, validators, `authService`, User model, and frontend auth pages. No source changes in this review task.
- Files modified: `TASK_TRACKER.md`
- Tests executed: live probes against in-memory API
- Acceptance criteria: registration/login behaviour, validation, hashing, error handling, and race conditions reviewed and recorded
- Verification evidence:
  - Password `< 8` → 422
  - Stored password prefix `$2a$12$`, length 60, not plaintext
  - Extra body fields `role`/`passwordHash` ignored; response keys are name, email, _id, timestamps
  - Unknown email and bad password both return 401 `Invalid email or password`
  - Password of 100 `a` characters registers; login succeeds with both the full string and the first 72 characters (bcrypt truncation)
  - Concurrent duplicate register: statuses 201 and 500; 500 body leaks `E11000 duplicate key ... email_1`; only one user row exists
  - Public `GET /api/items` owner object includes `email`
- Follow-up defects assigned to P1-07, P1-09, P1-10, P1-16, P1-23

### P1-02 Secure email verification
- Priority: P1
- Dependencies: P1-01
- Status: DONE
- Implementation details: Verification tokens are hashed, expire in 24h, and unverified users cannot list, borrow, upload, or review.
- Tests executed: `auth.lifecycle.test.js`, backend 83/83
- Acceptance criteria: verification tokens expire; unverified accounts cannot use protected lending actions as specified; tests pass

### P1-03 Password reset and recovery
- Priority: P1
- Dependencies: P1-01
- Status: DONE
- Implementation details: Forgot/reset endpoints issue hashed 1h tokens, consume them once, and revoke refresh sessions.
- Tests executed: `platform.test.js` reset + reuse case
- Acceptance criteria: reset tokens expire, are single-use, and never log secrets

### P1-04 Access-token and refresh-token lifecycle
- Priority: P1
- Dependencies: P1-01
- Status: DONE
- Implementation details: Access JWT default 15m. Refresh tokens stored hashed in `RefreshToken`.
- Tests executed: `platform.test.js` refresh rotation
- Acceptance criteria: short-lived access tokens; refresh tokens stored hashed; tests pass

### P1-05 Refresh-token rotation and revocation
- Priority: P1
- Dependencies: P1-04
- Status: DONE
- Implementation details: Refresh rotates the cookie token. Reuse of a revoked token revokes remaining sessions.
- Tests executed: `platform.test.js` reuse → 401
- Acceptance criteria: reuse of rotated tokens is detected and sessions revoked

### P1-06 Logout and session invalidation
- Priority: P1
- Dependencies: P1-04
- Status: DONE
- Implementation details: Logout revokes the refresh cookie session server-side.
- Tests executed: `platform.test.js` logout then refresh → 401
- Acceptance criteria: logout invalidates refresh session server-side

### P1-07 Authentication rate limiting
- Priority: P1
- Dependencies: P1-01
- Status: DONE
- Tests executed: `auth.rateLimit.test.js`
- Acceptance criteria: login/register have stricter limits than general API traffic

### P1-08 Account suspension and deactivation
- Priority: P1
- Dependencies: P1-01
- Status: DONE
- Implementation details: Login and `requireAuth` reject suspended/deactivated accounts. Admin can change status and refresh tokens are revoked.
- Acceptance criteria: suspended users cannot authenticate or mutate resources

### P1-09 Secure authentication error handling
- Priority: P1
- Dependencies: P1-01
- Status: IN_REVIEW
- Implementation details: Duplicate registration now returns 409 without `E11000`. Production 500 responses use a generic message. Login still uses a generic invalid-credentials message.
- Files modified: `server/src/services/authService.js`, `server/src/middleware/errorHandler.js`, `server/tests/auth.test.js`
- Tests executed: `npm test --prefix server` → 64/64
- Acceptance criteria: auth errors do not leak account existence beyond current login behaviour; no credentials in logs
- Outstanding: dedicated production-mode error test not added

### P1-10 Password storage and password policy
- Priority: P1
- Dependencies: P1-01
- Status: IN_PROGRESS
- Implementation details: bcrypt cost 12 retained. Register/login now enforce max 72 characters. Frontend hint updated.
- Files modified: `server/src/validators/authValidators.js`, `client/src/utils/validation.js`, `client/src/pages/RegisterPage.jsx`, `server/tests/auth.test.js`
- Tests executed: backend 64/64; browser register page shows "8 to 72 characters."
- Outstanding: complexity rules not added; that remains a product/policy choice

### P1-11 Centralize authorization policies
- Priority: P1
- Dependencies: P0-10
- Status: DONE
- Implementation details: Added `server/src/authz/policies.js` with `idsEqual` and `isOwner`. Item, loan, and review services use these helpers and authenticated IDs.
- Files modified: `server/src/authz/policies.js`, item/loan/review services
- Tests executed: backend 64/64, including existing 403 ownership cases
- Acceptance criteria: shared policy helpers used by services
- Verification evidence: helpers imported by `itemService`, `loanService`, `loanTransitionService`, `reviewService`

### P1-12 Resource ownership checks
- Priority: P1
- Dependencies: P1-11
- Status: DONE
- Implementation details: Item create whitelist; unlisted items 404 unless viewer is owner; optional auth on item detail.
- Files modified: `itemService.js`, `itemController.js`, `itemRoutes.js`, `optionalAuth.js`, `items.test.js`
- Tests executed: new item tests; live probe; browser checks
- Acceptance criteria: clients cannot set owner/system fields; unlisted items hidden from strangers; tests cover both verified Phase 0 defects
- Verification evidence:
  - Probe: create with `isListed:false,isAvailable:false` now returns both true
  - Anonymous unlisted GET → 404; owner GET → 200
  - Browser: Carol sees Cordless Drill Set; Bob and anonymous users see Item not found

### P1-13 Role-based access control
- Priority: P1
- Dependencies: P1-11
- Status: NOT_STARTED
- Acceptance criteria: student role exists; later roles can be added without rewriting checks

### P1-14 Protect administrative routes
- Priority: P1
- Dependencies: P1-13
- Status: NOT_STARTED
- Acceptance criteria: admin routes reject non-admin users

### P1-15 Object-level authorization tests
- Priority: P1
- Dependencies: P1-12
- Status: NOT_STARTED
- Acceptance criteria: tests prove users cannot read or mutate others' private resources

### P1-16 Review every endpoint for unauthorized data access
- Priority: P1
- Dependencies: P0-10
- Status: DONE
- Implementation details: Recorded the endpoint matrix in `SECURITY.md`. Removed emails from item, loan, and review responses.
- Files modified: `SECURITY.md`, item/loan/review services, `items.test.js`
- Tests executed: public item payload asserts `owner.email` is undefined; backend 64/64
- Acceptance criteria: endpoint matrix recorded; public payloads exclude private fields
- Verification evidence: `GET /api/items` owner object is `{_id,name}`; item detail UI shows owner name only

### P1-17 Review all Mongoose schemas
- Priority: P1
- Dependencies: P0-04
- Status: NOT_STARTED

### P1-18 Review database indexes
- Priority: P1
- Dependencies: P1-17
- Status: NOT_STARTED
- Acceptance criteria: production startup ensures required indexes, including partial unique loan indexes

### P1-19 Review transaction boundaries
- Priority: P1
- Dependencies: P0-06
- Status: NOT_STARTED

### P1-20 Fix concurrency vulnerabilities
- Priority: P1
- Dependencies: P1-19
- Status: NOT_STARTED
- Acceptance criteria: concurrent approve/reject/handover cannot double-assign an item

### P1-21 Review deletion constraints
- Priority: P1
- Dependencies: P1-19
- Status: NOT_STARTED

### P1-22 Uniqueness constraints
- Priority: P1
- Dependencies: P1-17
- Status: NOT_STARTED

### P1-23 Consistent database error handling
- Priority: P1
- Dependencies: P1-17
- Status: IN_REVIEW
- Implementation details: Register maps Mongo duplicate key `11000` to 409. Loan transactions already map duplicate/write conflicts. Other unexpected DB errors still become 500.
- Files modified: `server/src/services/authService.js`, `server/tests/auth.test.js`
- Tests executed: concurrent register test expects `[201, 409]` and no `E11000` in bodies
- Acceptance criteria: duplicate key on register returns 409, not 500
- Verification evidence: live probe statuses 201 and 409, leak false
- Outstanding: schema review P1-17 is still open; remaining driver errors are not centrally mapped

### P1-24 Validate rollback behaviour
- Priority: P1
- Dependencies: P1-19
- Status: NOT_STARTED

### P1-25 Query performance review
- Priority: P1
- Dependencies: P1-18
- Status: NOT_STARTED

---

## Phase 2 — Loan management

| ID | Title | Priority | Dependencies | Status |
|----|-------|----------|--------------|--------|
| P2-01 | Review existing loan state machine | P1 | P1-19 | DONE |
| P2-02 | Define all permitted transitions | P1 | P2-01 | DONE |
| P2-03 | Define cancellation policies | P1 | P2-02 | DONE |
| P2-04 | Pickup deadlines | P1 | P2-02 | DONE |
| P2-05 | Return deadlines | P1 | P2-02 | DONE |
| P2-06 | Overdue detection | P1 | P2-05 | DONE |
| P2-07 | Extension requests | P2 | P2-05 | DONE |
| P2-08 | Handover confirmation | P1 | P2-02 | DONE |
| P2-09 | Return confirmation | P1 | P2-02 | DONE |
| P2-10 | Dispute creation | P2 | P2-08 | DONE |
| P2-11 | Dispute resolution | P2 | P2-10 | DONE |
| P2-12 | Immutable loan event history | P1 | P2-02 | DONE |
| P2-13 | Idempotency for critical operations | P1 | P2-02 | IN_REVIEW |
| P2-14 | Comprehensive transition tests | P1 | P2-02 | IN_REVIEW |

Acceptance for Phase 2: authorized transitions only; expired approvals release inventory; invalid transitions rejected; inventory updates stay transactional.

---

## Phase 3 — Product features

| ID | Title | Priority | Dependencies | Status |
|----|-------|----------|--------------|--------|
| P3-01 | University email verification design | P1 | P1-02 | NOT_STARTED |
| P3-02 | Institution-specific domains | P1 | P3-01 | NOT_STARTED |
| P3-03 | Verification token expiry | P1 | P3-01 | NOT_STARTED |
| P3-04 | Resend verification | P1 | P3-01 | NOT_STARTED |
| P3-05 | Verified-account indicators | P2 | P3-01 | NOT_STARTED |
| P3-06 | Improve item listing creation | P2 | P1-12 | NOT_STARTED |
| P3-07 | Item condition management | P2 | P3-06 | NOT_STARTED |
| P3-08 | Multiple item images | P2 | P3-09 | NOT_STARTED |
| P3-09 | Secure image uploads | P1 | P1-12 | NOT_STARTED |
| P3-10 | Image removal and replacement | P2 | P3-09 | NOT_STARTED |
| P3-11 | Item availability management | P1 | P2-04 | NOT_STARTED |
| P3-12 | Search and filtering | P2 | P0-03 | NOT_STARTED |
| P3-13 | Sorting and pagination | P2 | P3-12 | NOT_STARTED |
| P3-14 | Saved listings | P3 | P3-12 | NOT_STARTED |
| P3-15 | Item reporting | P2 | P1-13 | NOT_STARTED |
| P3-16 | Notification architecture | P1 | P2-02 | NOT_STARTED |
| P3-17 | In-app notifications | P1 | P3-16 | NOT_STARTED |
| P3-18 | Email notifications | P1 | P3-16 | NOT_STARTED |
| P3-19 | Notification preferences | P2 | P3-17 | NOT_STARTED |
| P3-20 | Notification retry logic | P2 | P3-18 | NOT_STARTED |
| P3-21 | Scheduled due-date reminders | P2 | P2-06, P3-16 | NOT_STARTED |
| P3-22 | Conversation model | P2 | P1-12 | NOT_STARTED |
| P3-23 | Conversation creation | P2 | P3-22 | NOT_STARTED |
| P3-24 | Message sending | P2 | P3-23 | NOT_STARTED |
| P3-25 | Conversation retrieval | P2 | P3-23 | NOT_STARTED |
| P3-26 | Read status | P2 | P3-25 | NOT_STARTED |
| P3-27 | Conversation authorization | P1 | P3-23 | NOT_STARTED |
| P3-28 | Abuse reporting and moderation | P2 | P3-27 | NOT_STARTED |
| P3-29 | Review existing reviews | P1 | P0-06 | NOT_STARTED |
| P3-30 | Reviews only after eligible loans | P1 | P3-29 | NOT_STARTED |
| P3-31 | Prevent duplicate reviews | P1 | P3-29 | NOT_STARTED |
| P3-32 | Reputation summaries | P2 | P3-30 | NOT_STARTED |
| P3-33 | User reporting | P2 | P1-13 | NOT_STARTED |
| P3-34 | Moderation workflows | P2 | P3-33 | NOT_STARTED |

Email and object-storage live delivery stay BLOCKED until credentials exist. Local adapters and tests still proceed.

---

## Phase 4 — Multi-tenant architecture

| ID | Title | Priority | Dependencies | Status |
|----|-------|----------|--------------|--------|
| P4-01 | Design tenant architecture | P1 | P1-13, P3-01 | NOT_STARTED |
| P4-02 | Organization model | P1 | P4-01 | NOT_STARTED |
| P4-03 | Membership model | P1 | P4-02 | NOT_STARTED |
| P4-04 | Organization-scoped auth context | P1 | P4-03 | NOT_STARTED |
| P4-05 | Organization-scoped authorization | P1 | P4-04 | NOT_STARTED |
| P4-06 | Organization-scoped item queries | P1 | P4-05 | NOT_STARTED |
| P4-07 | Organization-scoped loan queries | P1 | P4-05 | NOT_STARTED |
| P4-08 | Organization-scoped reviews | P1 | P4-05 | NOT_STARTED |
| P4-09 | Organization-scoped conversations | P1 | P4-05, P3-27 | NOT_STARTED |
| P4-10 | Organization-scoped notifications | P1 | P4-05, P3-17 | NOT_STARTED |
| P4-11 | Tenant index review | P1 | P4-06 | NOT_STARTED |
| P4-12 | Tenant isolation tests | P1 | P4-06–P4-10 | NOT_STARTED |
| P4-13 | Organization onboarding | P1 | P4-03 | NOT_STARTED |
| P4-14 | Organization administration | P1 | P4-13 | NOT_STARTED |

Critical rule: never trust frontend `organizationId`. Cross-tenant access fails by default.

---

## Phase 5 — Administration and moderation

| ID | Title | Priority | Dependencies | Status |
|----|-------|----------|--------------|--------|
| P5-01 | Administrative dashboard | P2 | P4-14 | NOT_STARTED |
| P5-02 | Student management | P2 | P5-01 | NOT_STARTED |
| P5-03 | Moderator management | P2 | P5-01 | NOT_STARTED |
| P5-04 | Organization management | P2 | P4-14 | NOT_STARTED |
| P5-05 | Item moderation | P2 | P3-15 | NOT_STARTED |
| P5-06 | Account suspension | P1 | P1-08, P5-02 | NOT_STARTED |
| P5-07 | Dispute management | P2 | P2-11 | NOT_STARTED |
| P5-08 | Reported-content management | P2 | P3-34 | NOT_STARTED |
| P5-09 | Administrative audit logs | P1 | P5-01 | NOT_STARTED |
| P5-10 | Platform analytics | P2 | P5-01 | NOT_STARTED |
| P5-11 | Administrative permission tests | P1 | P5-01 | NOT_STARTED |

---

## Phase 6 — Frontend product completion

| ID | Title | Priority | Dependencies | Status |
|----|-------|----------|--------------|--------|
| P6-01 | Application navigation | P1 | P0-03 | NOT_STARTED |
| P6-02 | Authentication screens | P1 | P1-01 | NOT_STARTED |
| P6-03 | Registration and verification UI | P1 | P1-02 | NOT_STARTED |
| P6-04 | Student dashboard | P2 | P0-03 | NOT_STARTED |
| P6-05 | Item discovery | P1 | P3-12 | NOT_STARTED |
| P6-06 | Item details | P1 | P1-16 | NOT_STARTED |
| P6-07 | Listing creation | P1 | P3-06 | NOT_STARTED |
| P6-08 | Borrower dashboard | P1 | P2-02 | NOT_STARTED |
| P6-09 | Lender dashboard | P1 | P2-02 | NOT_STARTED |
| P6-10 | Loan management screens | P1 | P2-02 | NOT_STARTED |
| P6-11 | Notification centre | P1 | P3-17 | NOT_STARTED |
| P6-12 | Messaging UI | P2 | P3-25 | NOT_STARTED |
| P6-13 | Profile and reputation pages | P2 | P3-32 | NOT_STARTED |
| P6-14 | Dispute interface | P2 | P2-10 | NOT_STARTED |
| P6-15 | Administrative interface | P2 | P5-01 | NOT_STARTED |
| P6-16 | Loading states | P1 | P0-03 | NOT_STARTED |
| P6-17 | Empty states | P1 | P0-03 | NOT_STARTED |
| P6-18 | Error states | P1 | P0-03 | NOT_STARTED |
| P6-19 | Responsive layouts | P1 | P0-03 | NOT_STARTED |
| P6-20 | Accessibility review | P1 | P6-19 | NOT_STARTED |
| P6-21 | Frontend route protection | P1 | P1-13 | NOT_STARTED |
| P6-22 | Form validation | P1 | P0-03 | NOT_STARTED |
| P6-23 | API integration review | P1 | P0-03 | NOT_STARTED |

UI tasks require opening the real interface and exercising the flow.

---

## Phase 7 — Infrastructure and DevOps

| ID | Title | Priority | Dependencies | Status |
|----|-------|----------|--------------|--------|
| P7-01 | Audit Docker configuration | P1 | P0-09 | NOT_STARTED |
| P7-02 | Optimize backend Dockerfile | P1 | P7-01 | NOT_STARTED |
| P7-03 | Optimize frontend build | P2 | P7-01 | NOT_STARTED |
| P7-04 | Production Docker Compose | P2 | P7-02 | NOT_STARTED |
| P7-05 | Environment configuration templates | P1 | P0-08 | NOT_STARTED |
| P7-06 | Separate env settings | P1 | P7-05 | NOT_STARTED |
| P7-07 | MongoDB production connectivity | P1 | P7-05 | NOT_STARTED |
| P7-08 | Object storage configuration | P1 | P3-09 | NOT_STARTED |
| P7-09 | Email provider configuration | P1 | P3-18 | NOT_STARTED |
| P7-10 | Background workers | P1 | P3-16 | NOT_STARTED |
| P7-11 | API health checks | P1 | P0-09 | NOT_STARTED |
| P7-12 | Graceful shutdown | P1 | P7-11 | NOT_STARTED |
| P7-13 | Structured logging | P1 | P0-09 | NOT_STARTED |
| P7-14 | CI pipelines | P1 | P0-07 | NOT_STARTED |
| P7-15 | Automated testing in CI | P1 | P7-14 | NOT_STARTED |
| P7-16 | Deployment pipeline | P2 | P7-15 | NOT_STARTED |
| P7-17 | Staging environment | P2 | P7-16 | NOT_STARTED |
| P7-18 | Production deployment procedure | P1 | P7-16 | NOT_STARTED |
| P7-19 | Rollback procedure | P1 | P7-18 | NOT_STARTED |
| P7-20 | Disaster recovery documentation | P1 | P7-19 | NOT_STARTED |

Live cloud deploy stays BLOCKED without credentials. Local Docker/CI config can still be implemented and tested.

---

## Phase 8 — Testing and QA

| ID | Title | Priority | Dependencies | Status |
|----|-------|----------|--------------|--------|
| P8-01 | Audit existing unit tests | P1 | P0-07 | NOT_STARTED |
| P8-02 | Missing backend unit tests | P1 | P8-01 | NOT_STARTED |
| P8-03 | Integration tests | P1 | P8-01 | NOT_STARTED |
| P8-04 | Database transaction tests | P1 | P1-24 | NOT_STARTED |
| P8-05 | Authentication tests | P1 | P1-06 | NOT_STARTED |
| P8-06 | Authorization tests | P1 | P1-15 | NOT_STARTED |
| P8-07 | Tenant isolation tests | P1 | P4-12 | NOT_STARTED |
| P8-08 | Loan lifecycle tests | P1 | P2-14 | NOT_STARTED |
| P8-09 | Frontend component tests | P2 | P6-23 | NOT_STARTED |
| P8-10 | API integration tests | P1 | P8-03 | NOT_STARTED |
| P8-11 | Playwright E2E tests | P1 | P6-10 | NOT_STARTED |
| P8-12 | k6 load testing | P2 | P7-11 | NOT_STARTED |
| P8-13 | Security testing | P1 | P1-16 | NOT_STARTED |
| P8-14 | Accessibility testing | P2 | P6-20 | NOT_STARTED |
| P8-15 | Fix critical and high findings | P1 | P8-13 | NOT_STARTED |

---

## Phase 9 — Monitoring and operations

| ID | Title | Priority | Dependencies | Status |
|----|-------|----------|--------------|--------|
| P9-01 | Centralized error tracking | P2 | P7-13 | NOT_STARTED |
| P9-02 | Structured logs | P1 | P7-13 | NOT_STARTED |
| P9-03 | Request correlation IDs | P1 | P9-02 | NOT_STARTED |
| P9-04 | Uptime monitoring | P2 | P7-11 | NOT_STARTED |
| P9-05 | Application alerts | P2 | P9-04 | NOT_STARTED |
| P9-06 | Database monitoring | P2 | P7-07 | NOT_STARTED |
| P9-07 | Automated database backups | P1 | P7-07 | NOT_STARTED |
| P9-08 | Test database restoration | P1 | P9-07 | NOT_STARTED |
| P9-09 | Operational documentation | P1 | P7-18 | NOT_STARTED |
| P9-10 | Incident response procedures | P1 | P9-09 | NOT_STARTED |
| P9-11 | Deployment rollback procedures | P1 | P7-19 | NOT_STARTED |
| P9-12 | Production health reporting | P2 | P9-04 | NOT_STARTED |

---

## Implementation snapshot — 2026-12-20 evening

Evidence: backend 85/85, frontend 8/8, lint 0 errors, client build succeeded, browser checks listed in `TESTING.md`. Payment checkout was exercised locally with the test-card adapter. Live Stripe remains blocked without keys.

| Area | Status | Notes |
|------|--------|-------|
| Phase 1 auth/session/roles | DONE for implemented controls | Access token still in localStorage |
| Phase 2 loan operations | Implemented | Idempotency middleware exists; dedicated idempotency tests still thin |
| Phase 3 product APIs/UI | Implemented locally | Live email BLOCKED; object storage BLOCKED |
| Phase 4 tenancy | Implemented | Isolation test in `platform.test.js` |
| Phase 5 admin | APIs + basic UI | Browser admin login not separately exercised |
| Phase 6 frontend | Core flows verified | Not every new page has component tests |
| Phase 7 Docker/CI | Files added | Compose not executed here |
| Phase 8 QA | Unit/integration expanded | Playwright not installed; k6 not run |
| Phase 9 ops | Docs + request IDs | Live monitoring/backups BLOCKED |

## Baseline evidence log

| Command | Result |
|---------|--------|
| `git status` | `main`, clean, tracking `origin/main` |
| `npm test` | Backend 59 passed; frontend 8 passed |
| `npm run lint` | 0 errors, 3 client warnings |
| `npm run build --prefix client` | success, 648 kB JS chunk warning |
| Item create mass-assignment probe | `isListed=false`, `isAvailable=false` accepted |
| Public item GET probe | HTTP 200 for unlisted item; owner email returned |
| Sandboxed `npm test` | Failed: mongod exit 48; discarded as environment failure |
