# Security Remaining Actions (Before Public Launch)

**Do NOT rotate live encryption keys blindly.** Follow `docs/SECURITY_KEY_ROTATION.md` with a verified DB backup and explicit approval.

## 1. Missing Vercel Production Environment Variables
Confirmed via env-key inspection (no values printed):
- `APP_ENCRYPTION_KEY` — **REQUIRED** before real patient records are stored (use `APP_ENCRYPTION_KEY_LEGACY` during rotation so existing rows stay readable)
- `PRESCRIPTION_SIGNING_SECRET` — **REQUIRED** so signed e-Rx HMAC hashes do not fall back to defaults (note: changing invalidates previously issued QR signatures unless migrated)
- `JWT_REFRESH_SECRET` — **REQUIRED** dedicated refresh-token signing secret
- `CSRF_SECRET` — **REQUIRED** dedicated CSRF protection secret

## 2. Hardening Completed in Phases 1–3
- `ConfigAudit` startup validation logs missing critical secrets clearly
- Dual-key legacy decryption (`APP_ENCRYPTION_KEY_LEGACY`) verified with unit tests (`crypto-rotation.spec.ts`)
- Ownership/IDOR guards enforced on consultations, prescriptions (`order-preview`), orders (`cancelOrder`), and video rooms
- Role-restricted `/pharmacist` dashboard and `/pharmacy/*` inventory APIs
- Atomic conditional `updateMany` for FEFO batch allocation and negative-stock prevention
- Server-side `ALLOWED_ORDER_TRANSITIONS` state machine
- Audit-logged CSV export (`GET /admin/reports/orders.csv`) with zero clinical notes or patient medical details
- Zero advertising trackers on patient pages

## 3. Remaining Actions Requiring Human Sign-Off
1. **Verified Backup & Restore Drill:** Take an encrypted snapshot of Prisma Postgres and test restoring into an isolated DB before rotating secrets.
2. **Encryption Key Rotation Window:** Set `APP_ENCRYPTION_KEY_LEGACY` (if prior records used fallback), deploy new `APP_ENCRYPTION_KEY`, re-encrypt rows, verify reads, then remove legacy key.
3. **Disable Test Mode Before Launch:** Set `NEXT_PUBLIC_FIREBASE_TEST_ONLY=false`, remove/expire `CALL_TEST_CODE_HASH`, disable seeded demo accounts, and enable real SMS/DLT templates.
4. **MFA Enforcement Verification:** Ensure `REQUIRE_STAFF_MFA=true` is enforced for all real doctors, pharmacists, and admins.
5. **External Security Review / VAPT:** Run an authorized penetration test on staging before handling real patient PII/health records.
6. **DPDP Act 2023 & IT Act SPDI Compliance Sign-Off:** Review privacy notice, grievance officer details, retention schedule, and breach notification SOP with legal counsel.
