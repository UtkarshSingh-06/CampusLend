# CampusLend Security

Updated: 2026-12-20  
This is the current posture after the local implementation pass. The system is **not** production-ready.

## Controls now in place

- bcrypt cost 12; passwords 8–72 characters with a letter and a number
- Google ID tokens are verified server-side against `GOOGLE_CLIENT_ID`; unverified Google emails are rejected; Google-only accounts have no password hash
- Email verification required for listing, loans, uploads, and reviews
- Access JWT default 15 minutes; refresh tokens stored hashed, rotated, reuse-detected, and revoked on logout/reset/suspension
- Auth-specific rate limits
- Roles: student, moderator, institution_admin, platform_admin
- Suspended/deactivated accounts cannot authenticate or mutate resources
- Organization resolved from membership; `x-organization-id` is honored only after membership verification
- Cross-tenant item reads return 404
- Upload magic-byte checks for JPEG/PNG/GIF/WebP
- Public payloads omit emails
- Request IDs and structured logs that do not print tokens or passwords
- Production 500 responses use a generic message

## Remaining risks

1. Access tokens still live in `localStorage`, so XSS remains a session risk even with short TTLs.
2. `/uploads` is still world-readable local disk.
3. Multer 1.x remains in use.
4. Production email and object storage are unconfigured.
5. Dependency audit findings from Phase 0 have not been fully upgraded.
6. Console mailer prints verification/reset links in development.
7. Local payment confirmation is for development and tests only. Production card charging requires Stripe secrets and webhook verification.
8. Card numbers are not stored. Local confirm checks a test PAN in memory and does not persist it.

## Tenant rule

Never trust a client-supplied organization id by itself. Resolve the active organization from the authenticated user's membership. Cross-tenant access fails by default.
