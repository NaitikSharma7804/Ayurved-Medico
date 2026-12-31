# Production Security Checklist (Phase 2)

| Control | Status | Evidence / Notes |
|---|---|---|
| Global deny-by-default Auth/Roles/CSRF guards | **PASS** | `apps/api/src/common/guards.ts`, `test/rbac-auth.spec.ts` |
| HttpOnly / Secure / SameSite=Lax cookies | **PASS** | Same-origin Vercel Services routing (`/api/v1`) |
| Argon2id password hashing (staff) | **PASS** | `CryptoService.hashPassword` (`memoryCost: 19456`, `timeCost: 2`) |
| Patient mobile OTP-only (no password) | **PASS** | Firebase fictional test mode (`NEXT_PUBLIC_FIREBASE_TEST_ONLY=true`) |
| Encrypted clinical notes & intake (`AES-256-GCM`) | **PASS** | `CryptoService.encryptField` / `decryptField` |
| Key-rotation dual-key read (`APP_ENCRYPTION_KEY_LEGACY`) | **PASS** | Verified in `apps/api/test/crypto-rotation.spec.ts` |
| Startup config health audit (non-secret logs) | **PASS** | `apps/api/src/common/config-validation.ts` |
| `METERED_TURN_API_KEY` server-only | **PASS** | Fetched server-side in `ConsultationsService.callServers()` |
| Append-only clinical `AuditLog` | **PASS** | Every clinical view/edit/claim/end/Rx write logged |
| HTTP headers (`HSTS`, `CSP`, `nosniff`, `DENY`) | **PASS** | Verified on live production responses |
| Zero secrets in Git | **PASS** | `.env` and `.vercel/` gitignored; verified before commits |
| Production `APP_ENCRYPTION_KEY` rotated | **BLOCKED** | Requires verified backup & approval (`docs/SECURITY_KEY_ROTATION.md`) |
| Production `PRESCRIPTION_SIGNING_SECRET` rotated | **BLOCKED** | Requires confirming zero real issued Rx or signature versioning |
| `JWT_REFRESH_SECRET` & `CSRF_SECRET` set | **BLOCKED** | Add strong random values in Vercel env vars |
| Mandatory staff TOTP MFA (`REQUIRE_STAFF_MFA=true`) | **BLOCKED** | Enable after staff enroll authenticators |
| Remove temporary `SEED_*_PASSWORD` vars | **BLOCKED** | Remove before inviting real patients/staff |
| Disable `NEXT_PUBLIC_FIREBASE_TEST_ONLY` & `CALL_TEST_*` | **BLOCKED** | Only after DLT/live auth approval |
| Malware scanning on uploaded medical reports | **NOT TESTED** | Pending private India-region S3/Blob storage |
| Redis-backed distributed rate limiting | **NOT TESTED** | Current rate limiter is per-instance in-memory |
