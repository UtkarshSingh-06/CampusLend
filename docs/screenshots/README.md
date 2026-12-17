# Screenshots and demonstration

Captured images are committed at the repo root in [`Screenshots/`](../../Screenshots/) and embedded in the main [`README.md`](../../README.md).

## Screenshots

| File | Screen |
|------|--------|
| `landingpage.png` | Home |
| `discover.png` | Discover grid and filters |
| `item-description.png` | Item detail and borrow request |
| `list_item.png` | List an item |
| `request.png` | Loan requests |
| `dashboard.png` | Dashboard analytics |

## Run the app

**Prerequisites:** Node.js 18+

```bash
git clone https://github.com/UtkarshSingh-06/CampusLend.git
cd CampusLend
npm run install:all
```

Copy `server/.env.example` to `server/.env` and set `JWT_SECRET`. `MONGODB_URI` is only required when you are not using the in-memory development server.

**Terminal 1 — API** (use replica-set mode so loan approve, cancel, and return work):

```bash
cd server && npm run dev:memory
```

Or, against MongoDB Atlas or a local replica set:

```bash
cd server && npm run dev
```

**Terminal 2 — client:**

```bash
cd client && npm run dev
```

Open **http://localhost:5173**. Vite proxies `/api` and `/uploads` to port **5001**.

### Seed accounts (password `password123`)

| Email | Role in the demo |
|-------|------------------|
| `alice@campus.test` | Owner — list items, approve, handover, return |
| `bob@campus.test` | Borrower — discover and request items |
| `carol@campus.test` | Second borrower |
| `dave@campus.test` | Sample returned loans |

## Demonstration script

1. Log in as `alice@campus.test` and `bob@campus.test` in two browsers, or register two new users.
2. As the owner, list an item (or edit one under **My items**).
3. As the borrower, open **Discover**, filter or search, open an item, and request it.
4. As the owner, open **Requests**, approve the request, and confirm the listing shows as on loan.
5. Mark the loan as borrowed, then mark it as returned.
6. Both parties leave a review on the returned loan.
7. As the owner, unlist the item, then list it again to show availability rules.
8. From the repo root, run `npm test` for the automated workflow and concurrency coverage.

## Replacing images

1. Save PNG or JPG files under `Screenshots/` at the repo root.
2. Update the image paths in the **Screenshots & demonstration** section of the root README.
3. Do not include secrets, tokens, or personal identifiers in screenshots.
