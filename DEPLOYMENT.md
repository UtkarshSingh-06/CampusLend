# CampusLend Deployment

## Local run

```bash
npm run install:all
cp server/.env.example server/.env
# set JWT_SECRET
cd server && npm run dev:memory
cd client && npm run dev
```

Open `http://localhost:5173`.

## Docker

```bash
docker compose up --build
```

- MongoDB replica set on 27017
- API on 5001
- Web on 8080

Compose currently uses `NODE_ENV=development` so the console mailer can print local links. Production must set a real `JWT_SECRET` and `EMAIL_PROVIDER`.

Docker Compose was added in this pass and was **not** executed in this environment.

## Environment

See `server/.env.example`.

| Name | Purpose |
|------|---------|
| `JWT_EXPIRES_IN` | Access token TTL, default `15m` |
| `EMAIL_PROVIDER` | `console` locally; production delivery is blocked until a provider is configured |
| `STORAGE_PROVIDER` | `local` disk; S3/Cloudinary remain blocked without credentials |
| `PAYMENT_PROVIDER` | `local` without Stripe keys; `stripe` when live keys exist |
| `STRIPE_SECRET_KEY` | Stripe secret; live charging blocked until set |
| `STRIPE_WEBHOOK_SECRET` | Verifies `/api/payments/webhook` |
| `CLIENT_URL` | CORS origin |
| `GOOGLE_CLIENT_ID` | Public Google OAuth web client ID. Google sign-in stays disabled until this is set. Authorized JavaScript origins must include the web app origin. |

## Health and shutdown

- `GET /api/health` pings MongoDB and returns 503 when the database is unavailable
- `SIGTERM`/`SIGINT` stop the job loop, close the HTTP server, and disconnect MongoDB
- Production startup syncs loan, membership, refresh-token, and user indexes

## Production readiness

The application is **not** production-ready.

Still blocked or unfinished:

- Live transactional email
- Object storage
- Staging/production cloud deploy
- Secret manager
- Automated backups and restore drills
- HTTPS termination
- Executed load tests

## Rollback

Redeploy the previous image/commit and restore MongoDB from the latest backup. No automated rollback pipeline exists yet.
