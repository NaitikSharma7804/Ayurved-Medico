# Security Release Review (Release Candidate)

## Bugs Found & Fixed During Independent Audit
1. **`AuthGuard` on `@Public()` routes (`apps/api/src/common/guards.ts`):** Previously returned `true` without attaching `req.user` even when a valid session cookie was present, leaving `POST /grievances` unlinked (`userId: null`) so signed-in users could not see their own tickets in `/support`. Fixed to opportunistically verify & attach `req.user` silently without ever blocking anonymous access.
2. **Controlled Testing Mode Payment Guard (`apps/api/src/modules/orders/orders.service.ts`):** Previously blocked `sandbox_simulator` whenever `NODE_ENV=production`, breaking Chairman demo test checkouts on Vercel previews. Updated so simulator runs **only** when `NEXT_PUBLIC_FIREBASE_TEST_ONLY === 'true'`, and fails closed when disabled.
3. **Webhook Fail-Closed Guard:** `handleRazorpayWebhook()` now rejects placeholder webhook secrets in non-testing production.
4. **Public Ticket Privacy:** Verified `GET /grievances/track/:ticketNo` selects only `{ ticketNo, committee, status, createdAt, updatedAt }` (zero email, phone, or description).
5. **Service Worker Safety (`apps/web/public/sw.js`):** Verified it strictly bypasses `/api/`, `/portal`, `/admin`, `/pharmacist`, `/chairman`, `/free-consultation`, and `/prescriptions`.

## Production Env Keys Pending Human Action (No Secret Values Printed)
- Missing on Vercel Production: `APP_ENCRYPTION_KEY`, `PRESCRIPTION_SIGNING_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET` — follow `docs/SECURITY_KEY_ROTATION.md` after a verified backup drill.
- `REQUIRE_STAFF_MFA` remains safely unenforced until staff enroll TOTP authenticators & recovery codes.
- Live encryption keys were **NOT** rotated.
