# PAMCH — Final Project Handover Report

**Project:** Punjab Ayurved College's Pharmacy — Punjab Ayurved Medical College and Hospital (Sri Ganganagar, Rajasthan 335037)  
**Date:** 2027-01-01  
**Development Branch:** `feat/complete-healthcare-platform` (latest SHA updated after push)  
**Production Branch:** `main @ 6990057` (**untouched — awaiting explicit owner approval**)  
**Production URL:** https://pamch-platform.vercel.app  
**PR Compare Link (no `gh` CLI / write token available):** https://github.com/NaitikSharma7804/Ayurved-Medico/compare/main...feat/complete-healthcare-platform  

---

## 1. Independent Verdicts Matrix

| Area | Verdict | Evidence |
|---|---|---|
| Local Development | **VERIFIED** | NestJS API, Next.js 15 web (30/30 static routes), PostgreSQL 16, `@pamch/i18n`, `@pamch/mobile` typecheck all green |
| Backend Controlled-Mode Enforcement | **VERIFIED** | Fail-safe overrides force `realFulfilment=false` & `externalNotifications=false` whenever `CONTROLLED_TESTING_MODE=true`; live Razorpay fetch blocked; `createOrder` COD guard; `createShipment` idempotent + status gate + `PHARMACIST` limited to `MOCK-*` (`53/53` Jest) |
| Authenticated Browser Integration (Playwright) | **VERIFIED** | `tests/e2e/full-authenticated.spec.ts` **PASSED (`22.9s`)** against real NestJS + Next.js + PostgreSQL 16 with zero critical `axe-core` WCAG 2 AA violations on authenticated routes |
| Application-Level Two-Browser WebRTC | **VERIFIED** | Doctor & Patient isolated Chromium contexts both reached `readyState: 4`, `640×480`, `hasStream: true`, `● Direct` via encrypted `/api/v1/consultations/:id/rtc` (`07-video-call-doctor.png`) |
| External TURN TLS Fallback | **PARTIALLY VERIFIED** | `4/4` fallback unit tests pass (`scripts/test-call-fallback.cjs`); `METERED_TURN_*` are scoped to `production` only (not `preview`) |
| Hosted Firebase Test Authentication (Preview) | **BLOCKED** | Vercel env inspection (names only) confirmed `NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_PROJECT_ID`, and `SMS_PROVIDER` are scoped to **`production`** only, NOT **`preview`** |
| Physical Two-Device Calls (Wi-Fi ↔ 4G/5G ↔ Safari) | **NOT VERIFIED** | Requires real physical devices; printable checklist delivered in `deliverables/OWNER_TESTING_GUIDE.pdf` |
| Prescription-to-Medicine Ordering & Pharmacist Desk | **VERIFIED** | Both `36/36` API E2E (`NODE_ENV=production`) and full-stack browser E2E passed (exact match review, no auto-substitution, watermark, FEFO, cancel stock restore, idempotent `MOCK-*` ship, negative stock `400`) |
| Chairman Analytics & Support Tickets | **VERIFIED** | Real DB aggregates, date-picker `aria-label` fix, Demo Snapshot toggle, zero-PII CSV export, logged-in ticket ownership linking |
| Controlled Demonstration & Chairman Deck | **VERIFIED** | `deliverables/CHAIRMAN_PRESENTATION.pptx` (14 slides, 2.14 MB, 12 real screenshots), 6 PDF guides, `PROJECT_COST_AND_ACTIVATION_PLAN.xlsx` |
| Android Debug APK Build | **BLOCKED** | `expo prebuild --platform android` succeeded & 300 Gradle tasks executed (`NDK 26.1.10909125` + `build-tools 34.0.0` installed), then stopped on Windows 260-char MAX_PATH `ninja: manifest 'build.ninja' still dirty after 100 tries` caused by `OneDrive` path length + `pnpm` absolute symlinks. Resolve by cloning to a short path (e.g. `C:\pamch`) or Linux runner. |
| iOS Build Readiness | **NOT VERIFIED** | Config documented in `docs/IOS_BUILD_GUIDE.md`; requires macOS + Xcode |
| Database Backup & Restore (Local Drill) | **VERIFIED** | `pg_dump -Fc` → `pg_restore` matched `17/17` table row counts, `898` total stock, `0` broken FKs (`docs/POSTGRES_BACKUP_RESTORE_DRILL.md`); hosted prod backup pending owner approval |
| GitHub CI | **VERIFYING** | `.github/workflows/ci.yml` updated to run `node scripts/e2e-browser-full.cjs` alongside all existing 20 checks |
| Controlled Production Deployment (`main`) | **OWNER APPROVAL REQUIRED** | `main @ 6990057` preserved untouched |
| Real-Patient Pilot & Commercial Launch | **BLOCKED** | Renewed pharmacy licence (supplied photo ends **7 Jan 2025**), verified doctor roster, 4 missing prod secrets, staff MFA enrollment, DLT SMS, live Razorpay/Shiprocket KYC, commercial hosting, legal/clinical/CA/HI/PA sign-off |

---

## 2. New Defects Discovered & Fixed in This Execution

1. **Contradictory Controlled-Mode Config Risk** — `apps/api/src/common/controlled-mode.ts`: `ALLOW_REAL_FULFILMENT=true` or `ALLOW_EXTERNAL_NOTIFICATIONS=true` could previously override `CONTROLLED_TESTING_MODE=true`. Fixed to fail safe (forced `false`) and emit warnings without leaking secrets.
2. **Live Razorpay Call Guard Missing** — `apps/api/src/modules/orders/orders.service.ts`: `createRazorpayOrder`/`verifyRazorpayPayment` now block outbound `api.razorpay.com` requests whenever `CONTROLLED_TESTING_MODE=true` or `ALLOW_REAL_FULFILMENT=false`.
3. **Unapproved Order / COD Bypass & Non-Idempotent Shipping** — `apps/api/src/modules/orders/orders.service.ts`: added `createOrder` controlled-mode guard, `createShipment` idempotency + order status gate + `PHARMACIST` restricted to simulated `MOCK-*` shipping (real courier booking requires `STORE_MANAGER`/`SUPER_ADMIN`), `updateOrderStatus('SHIPPED')` `MOCK-` guard, and patient notifications.
4. **Hardcoded `NEXT_PUBLIC_FIREBASE_TEST_ONLY` Checks** — Unified `consultations.service.ts` (added `isTestPrescription` & `watermark`) and `admin.service.ts` to read `controlled-mode.ts`.
5. **External Notification Block Helper** — Added `NotificationsService.dispatchExternalBlockedCheck()` ensuring outbound SMS/WhatsApp/email refuse cleanly in controlled testing mode.
6. **Registration UX Bug on `/login`** — `apps/web/src/app/login/page.tsx`: `PatientFields` rendered before OTP send so HTML5 `required` attributes blocked `"Send OTP"` on the `Register (New)` tab. Now displays cleanly after OTP is sent.
7. **Staff Login & Logo Routing** — `apps/web/src/app/login/page.tsx` & `apps/web/src/components/SiteHeader.tsx`: `PHARMACIST`/`STORE_MANAGER` now route directly to `/pharmacist` after login and on logo click.
8. **Waiting-Room Refresh Persistence Bug (Major Rural UX Fix)** — `apps/web/src/app/free-consultation/page.tsx`: submitting intake did not update the URL to `?join=<consultationId>`, so refreshing dropped patients back onto the blank intake form. Fixed via `window.history.replaceState`.
9. **Critical WCAG 2 AA Violation on `/chairman`** — `apps/web/src/app/chairman/page.tsx`: added `aria-label="From date"` and `aria-label="To date"` to both date inputs (verified `0` critical `axe-core` violations across authenticated routes).
10. **Punjabi i18n Completeness** — `packages/i18n/src/index.ts`: translated `pa.common.placeholderTag` and added `auth`, `consult`, and `pharmacy` dictionaries across EN / HI / PA (Gurmukhi).
11. **Same-Origin Test Proxy Support** — `apps/web/next.config.mjs`: added opt-in `API_PROXY_TARGET` rewrite (inactive on Vercel when unset) enabling zero-mock full-stack Playwright browser tests.

---

## 3. Deliverable File Locations (Zero Secrets, Zero Real PII)

- **Executive PowerPoint (14 slides, 12 real screenshots):** [CHAIRMAN_PRESENTATION.pptx](file:///c:/Users/naiti/OneDrive/Desktop/Ayurved%20Medico/deliverables/CHAIRMAN_PRESENTATION.pptx)
- **Cost & Activation Excel Workbook (4 formula sheets):** [PROJECT_COST_AND_ACTIVATION_PLAN.xlsx](file:///c:/Users/naiti/OneDrive/Desktop/Ayurved%20Medico/deliverables/PROJECT_COST_AND_ACTIVATION_PLAN.xlsx)
- **6 A4 PDF Guides:**
  - [PROJECT_EXECUTIVE_SUMMARY.pdf](file:///c:/Users/naiti/OneDrive/Desktop/Ayurved%20Medico/deliverables/PROJECT_EXECUTIVE_SUMMARY.pdf)
  - [PATIENT_QUICK_START_GUIDE.pdf](file:///c:/Users/naiti/OneDrive/Desktop/Ayurved%20Medico/deliverables/PATIENT_QUICK_START_GUIDE.pdf) (EN / HI)
  - [DOCTOR_QUICK_START_GUIDE.pdf](file:///c:/Users/naiti/OneDrive/Desktop/Ayurved%20Medico/deliverables/DOCTOR_QUICK_START_GUIDE.pdf)
  - [PHARMACIST_QUICK_START_GUIDE.pdf](file:///c:/Users/naiti/OneDrive/Desktop/Ayurved%20Medico/deliverables/PHARMACIST_QUICK_START_GUIDE.pdf)
  - [ADMINISTRATOR_GUIDE.pdf](file:///c:/Users/naiti/OneDrive/Desktop/Ayurved%20Medico/deliverables/ADMINISTRATOR_GUIDE.pdf)
  - [OWNER_TESTING_GUIDE.pdf](file:///c:/Users/naiti/OneDrive/Desktop/Ayurved%20Medico/deliverables/OWNER_TESTING_GUIDE.pdf)
- **Master Tracker:** [FINAL_MASTER_COMPLETION_TRACKER.md](file:///c:/Users/naiti/OneDrive/Desktop/Ayurved%20Medico/docs/FINAL_MASTER_COMPLETION_TRACKER.md)
- **Real Synthetic Screenshots (`01`–`12`):** `docs/assets/screenshots/`

---

## 4. Production Promotion Decision & Safety Confirmations

- **Recommended immediate step:** Review & approve merging `feat/complete-healthcare-platform` into `main` in **Controlled Demonstration Mode** (and confirm setting all 6 controlled-mode env vars on Vercel `production`: `CONTROLLED_TESTING_MODE=true`, `ALLOW_SIMULATED_PAYMENTS=true`, `ALLOW_SIMULATED_SHIPPING=true`, `TEST_PRESCRIPTION_MODE=true`, `ALLOW_EXTERNAL_NOTIFICATIONS=false`, `ALLOW_REAL_FULFILMENT=false`).
- **Do NOT disable `CONTROLLED_TESTING_MODE` or launch public sales** until all items in [REMAINING_MANUAL_ACTIONS.md](file:///c:/Users/naiti/OneDrive/Desktop/Ayurved%20Medico/docs/REMAINING_MANUAL_ACTIONS.md) are resolved.

| Confirmation | Status |
|---|---|
| Billing enabled anywhere? | **NO (₹0 spent)** |
| Production changed (`main`)? | **NO (`main @ 6990057` untouched)** |
| Existing doctor passwords changed? | **NO** |
| Real medical records modified? | **NO** |
| Secrets or `.env` files committed? | **NO** |
| Temporary `subst P:` drive unmounted? | **YES** |
