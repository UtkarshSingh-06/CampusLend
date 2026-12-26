# CampusLend

**CampusLend** is a community resource-sharing platform for students and neighbours. It reduces waste and cost by letting people lend items they already own—textbooks, calculators, lab gear, tools, cameras—and borrow what they need for a short time instead of buying once.

### Problem & approach

**Problem:** Students and neighbours often buy single-use gear (textbooks, lab kits, tools) that sits idle while others need it short-term.

**Solution:** A MERN web app where owners list items, borrowers request loans, owners run an explicit approve → handover → return workflow, and both parties can leave reviews. MongoDB stores users, items, loans, and reviews; Express exposes a REST API; React provides the UI.

## Features

- JWT authentication (register, login, logout) with bcrypt password hashing, plus Google sign-in when `GOOGLE_CLIENT_ID` is set
- Item listings: full CRUD (create, edit, delete in the UI), categories, condition, optional photo upload or image URL, owner `isListed` toggle, derived availability status
- Search, filter, and pagination on public listings
- Borrow workflow as an explicit loan state machine with `statusHistory` audit trail
- Atomic approval / double-booking prevention (conditional `findOneAndUpdate` + partial unique index)
- Personal dashboard with MongoDB aggregation analytics and Recharts visualizations
- Ratings/reviews: one review per party per completed loan
- Layered Express API, React (Vite) SPA, validation, rate limiting, Helmet, CORS
- Backend tests (Jest + Supertest + MongoMemoryReplSet) and frontend tests (Vitest + RTL)

## Tech stack

| Layer | Technologies |
|--------|----------------|
| Frontend | React 18, Vite, React Router, Context API, Axios, Recharts |
| Backend | Node.js, Express, Mongoose |
| Database | MongoDB |
| Auth | JWT, bcryptjs |
| Testing | Jest, Supertest, Vitest, Testing Library |

## Architecture

```mermaid
flowchart TB
  subgraph client [Client - React/Vite]
    UI[Pages & Components]
    CTX[AuthContext]
    APIc[Axios + interceptors]
    UI --> CTX
    UI --> APIc
  end

  subgraph server [Server - Express]
    R[Routes]
    CTRL[Controllers]
    SVC[Services]
    MDW[Middleware: auth, validate, errors]
    R --> CTRL --> SVC --> MDW
  end

  subgraph data [MongoDB]
    U[(Users)]
    I[(Items)]
    L[(Loans)]
    RV[(Reviews)]
  end

  APIc -->|REST /api| R
  SVC --> U
  SVC --> I
  SVC --> L
  SVC --> RV
```

## Loan state machine

```mermaid
stateDiagram-v2
  [*] --> requested
  requested --> approved: owner approves
  requested --> rejected: owner rejects
  requested --> cancelled: borrower cancels
  approved --> borrowed: owner confirms handover
  approved --> cancelled: borrower cancels
  borrowed --> returned: owner confirms return
  rejected --> [*]
  cancelled --> [*]
  returned --> [*]
```

Each transition is implemented in `server/src/services/loanTransitionService.js`, validated against `LOAN_TRANSITIONS`, and appended to `statusHistory` with `status`, `at`, and `by`.

## Data models (summary)

- **User** — `name`, `email`, `password` (hashed)
- **Item** — `owner`, `title`, `description`, `category`, `condition`, `imageUrl`, `isListed` (owner), `isAvailable` (system)
- **Loan** — `item`, `borrower`, `owner`, `status`, timestamps, `statusHistory[]`
- **Review** — `loan`, `reviewer`, `reviewee`, `rating`, `comment` (unique per `loan` + `reviewer`)

### Relationships

```mermaid
erDiagram
  User ||--o{ Item : owns
  User ||--o{ Loan : borrows
  User ||--o{ Loan : lends
  Item ||--o{ Loan : subject
  Loan ||--o{ Review : receives
  User ||--o{ Review : writes
  User ||--o{ Review : receives
```

- **User → Item:** one owner, many listings (`Item.owner`).
- **User + Item → Loan:** borrower and owner (denormalized from item) per request; many loans over time, at most one *active* approved/borrowed loan per item (partial unique index).
- **Loan → Review:** after `returned`, borrower and owner may each leave one review (`loan` + `reviewer` unique).

## Folder structure

```
CampusLend/
├── client/                 # React SPA
│   └── src/
│       ├── api/
│       ├── components/
│       ├── context/
│       └── pages/
├── server/
│   ├── scripts/seed.js
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── validators/
│   └── tests/
├── docs/
└── README.md
```

## Setup & installation

**Prerequisites:** Node.js 18+ and MongoDB Atlas or a local MongoDB replica set. Alternatively, use the included in-memory replica-set development setup with `npm run dev:memory`.

1. Clone the repository and install dependencies:

```bash
git clone https://github.com/UtkarshSingh-06/CampusLend.git
cd CampusLend
npm run install:all
```

`install:all` installs the API and the client. From the repo root, `npm install` also installs `concurrently` so `npm run dev` can start both processes.

If your npm version skips dependency install scripts, Vite and the in-memory test database will not be ready until those scripts run. From `client/` run `node node_modules/esbuild/install.js`. From `server/` run `node node_modules/mongodb-memory-server/postinstall.js`.

2. Configure the API. Copy the example env file and set a long random `JWT_SECRET`. Set `MONGODB_URI` only when you are using a real MongoDB replica set. To enable Google sign-in, create a Google OAuth web client, add `http://localhost:5173` as an authorized JavaScript origin, and set `GOOGLE_CLIENT_ID` in `server/.env`.

```bash
cp server/.env.example server/.env
```

```powershell
Copy-Item server\.env.example server\.env
```

Optional client env (only if the API is not the Vite proxy default `/api`):

```bash
cp client/.env.example client/.env
```

```powershell
Copy-Item client\.env.example client\.env
```

3. (Optional) Seed sample data when using a real MongoDB replica set. `npm run dev:memory` seeds automatically and does not need this step.

```bash
npm run seed
```

Seed users (password `password123`): `alice@campus.test`, `bob@campus.test`, `carol@campus.test`, `dave@campus.test`.  
The seed script creates **17 listings** (sample loans in several states) so Discover is populated out of the box.

4. Run the app (API on port 5001, client on port 5173):

```bash
# Terminal 1 — with local MongoDB
cd server && npm run dev

# Terminal 1 — without MongoDB (in-memory DB + auto-seed)
cd server && npm run dev:memory

# Terminal 2
cd client && npm run dev
```

Open **http://localhost:5173**. The Vite dev server proxies `/api` and `/uploads` to the API.

From the repo root, after `npm install`: `npm run dev` starts the API and the client together. Use `npm run dev:memory` inside `server/` when you do not have a MongoDB replica set.

## Render deploy

This repo can run as one Render web service. Render builds the React app, then the API serves both `/api` and the frontend.

1. Create a MongoDB Atlas replica-set cluster and copy its connection string.
2. In Render, create a Blueprint from this repository, or a Web Service with:
   - Build: `npm install --prefix server && npm install --include=dev --prefix client && npm run build`
   - Start: `npm start`
3. Set `MONGODB_URI`, `GOOGLE_CLIENT_ID`, and `CLIENT_URL` to the Render site URL.
4. Add that same Render URL to the Google OAuth authorized JavaScript origins.

Password signup still needs a real email provider. Google sign-in works without one because Google already verifies the email.

## Tests

```bash
cd server && npm test
cd client && npm test
# or from root:
npm test
```

**Test coverage highlights**

- Auth, item CRUD, validation errors
- Every allowed transition + invalid transition (422)
- Authorization (401/403/404/409/422)
- Owner `isListed` toggle while item on loan
- Dashboard analytics response shape
- **Concurrency / integrity:** parallel approvals, transactional rollback, delete guards (`server/tests/loanIntegrity.test.js`)
- Frontend: `ItemCard`, `ItemArt`, `ItemDetailPage` request flow, `LoginPage` validation, `AuthProvider`

Server tests run Jest through `node --experimental-vm-modules` so the same `npm test` script works on Windows and Unix. The suite uses an in-memory MongoDB replica set and does not need a local database. Current coverage is 59 backend tests and 8 frontend tests.

## API endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | — | Register |
| POST | `/api/auth/login` | — | Login |
| POST | `/api/auth/logout` | ✓ | Logout (client drops token) |
| GET | `/api/auth/me` | ✓ | Current user |
| GET | `/api/items` | — | List/search (query: `q`, `category`, `condition`, `availableOnly`, `page`, `limit`) |
| GET | `/api/items/mine` | ✓ | Owner's items |
| GET | `/api/items/:id` | — | Item detail |
| POST | `/api/items` | ✓ | Create item |
| PATCH | `/api/items/:id` | ✓ | Update item (owner) |
| DELETE | `/api/items/:id` | ✓ | Delete item (owner) |
| PATCH | `/api/items/:id/listed` | ✓ | `{ "isListed": boolean }` |
| POST | `/api/uploads` | ✓ | Multipart image → `{ "url": "/uploads/..." }` (dev/local storage) |
| GET | `/api/loans` | ✓ | My loans (`role`: all \| borrowing \| lending) |
| POST | `/api/loans` | ✓ | `{ "itemId", "message"? }` — create request |
| POST | `/api/loans/:id/approve` | ✓ | Owner |
| POST | `/api/loans/:id/reject` | ✓ | Owner |
| POST | `/api/loans/:id/cancel` | ✓ | Borrower (requested/approved) |
| POST | `/api/loans/:id/borrowed` | ✓ | Owner handover |
| POST | `/api/loans/:id/returned` | ✓ | Owner return |
| POST | `/api/reviews` | ✓ | `{ "loanId", "rating", "comment"? }` |
| GET | `/api/dashboard/analytics` | ✓ | Dashboard metrics |

Responses: `{ "success": true, "data": ..., "meta"?: ... }` or `{ "success": false, "message": "..." }`.

## MongoDB requirements

Loan approval, cancellation, return, item deletion guards, and borrow-request creation use **multi-document transactions**. The deployment must use a **MongoDB replica set** (MongoDB Atlas qualifies; a single standalone `mongod` without replica-set mode is not supported).

Local options:

- `npm run dev` against a local replica set, or
- `npm run dev:memory` (in-memory single-node replica set via `mongodb-memory-server`).

## Preventing double booking

1. **Partial unique index** on `loans`: at most one document per `item` with `status` in `approved` or `borrowed`.
2. **Transactional approval:** in one transaction — reserve the item (`isAvailable: false` when `isListed` and available), save the approved loan, then **auto-reject** other `requested` loans for that item. Failure rolls back the whole transaction.
3. **Conflict responses:** item no longer available, duplicate active loan (`11000`), or transaction write conflicts surface as **409**.
4. **Transactional cancel/return:** availability is released only when `isListed` remains `true`; `isListed` is never changed by the loan flow.

**Item deletion:** owners cannot delete while any loan is `requested`, `approved`, or `borrowed` (**409**). Delete and borrow-request creation run in transactions with a re-check for blocking loans / item existence.

## Screenshots & demonstration

Images live in [`Screenshots/`](Screenshots/).

### Home

![CampusLend landing page](./Screenshots/landingpage.png)

### Discover

![Discover listings](./Screenshots/discover.png)

### Item detail

![Item description and borrow request](./Screenshots/item-description.png)

### List an item

![List an item form](./Screenshots/list_item.png)

### Requests

![Loan requests](./Screenshots/request.png)

### Dashboard

![Dashboard analytics](./Screenshots/dashboard.png)

**Quick demo (seed users, password `password123`)**

1. `npm run dev:memory` (server) + `npm run dev` (client) → http://localhost:5173  
2. Log in as `alice@campus.test` (owner) and `bob@campus.test` (borrower) in two browsers.  
3. Run: list item → discover → request → approve → borrowed → returned → reviews → unlist/re-list.  
4. Run `npm test` for automated workflow coverage.

## Known limitations

- **Replica set required** for loan transitions that use transactions (see above).
- Image upload stores files on the API host (`server/uploads/`) — development only; production needs object storage (e.g. S3).
- Notifications (email/push) for approve/reject are not implemented.
- Live card charging needs Stripe keys. Local development uses a test-card adapter until those keys exist.
- Text search requires MongoDB text indexes (created via Mongoose on `Item`).
- `logout` is stateless JWT—true revocation would need a token blocklist.
- Deleting an item with only terminal loan history leaves historical `Loan` documents pointing at a removed item.
- Reject/borrowed handover transitions are single-document updates (no multi-doc transaction).
- Extreme concurrency (delete vs approve on different sessions) relies on transaction aborts and blocking-loan checks; always run integration tests after infrastructure changes.

## License

MIT — see [`LICENSE`](LICENSE).