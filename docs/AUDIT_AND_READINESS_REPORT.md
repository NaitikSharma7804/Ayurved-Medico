# PAMCH Platform — Audit, Hardening & Production Readiness Report

**Project:** Punjab Ayurved College’s Pharmacy / Punjab Ayurved Medical College & Hospital (Sri Ganganagar, Rajasthan)
**Repository:** https://github.com/NaitikSharma7804/Ayurved-Medico
**Production URL:** https://pamch-platform.vercel.app
**Audit Date:** 2026-12-31

---

## 1. Features Completed & Verified
- **Multilingual Home & Navigation (`en` / `hi` / `pa`):** Mobile-first hero, patient tools strip, 3-step consultation guide, FAQ accordion, emergency 108/112 banner, official transparent logo (`512×512`, `81 KB`), `192×192` favicon, Google Search Console verification, `robots.txt`, and `sitemap.xml`.
- **Role-Isolated Auth:**
  - Patients: Indian `+91` 10-digit mobile OTP-only login via Firebase test mode (no patient password required, no SMS charges), duplicate phone protection (`+91`, `91`, 10-digit normalization), mandatory full name, age (1–120), state, district, city/village, optional email, and **visible 60-second resend countdown** + change-number flow.
  - Staff / Doctor / Admin: email + password (Argon2id), optional TOTP MFA with recovery codes, lockout after 5 failed attempts, HttpOnly/Secure/SameSite=Lax cookies + double-submit CSRF.
- **Consultation Intake & Waiting Room:** Urgent symptom screening (108/112 stop), conditional history/medicine/allergy questions, pregnancy/breastfeeding question, guardian name + relation for minors (<18), explicit identity & consultation consent, camera/mic permission troubleshooting instructions, **live network status indicator**, and `pagehide` track cleanup.
- **WebRTC Video Room & TURN Relay:** Encrypted DB-backed signaling (`RtcPeer` + `CallTestPeer` with `RTC_ENCRYPTION_KEY`), doctor-owned offer, session replacement detection, **automatic TLS (`turns:...:443`) relay fallback** via Metered TURN (credential-scoped key kept server-side), mic mute/unmute, camera on/off, **front/rear camera switching (`replaceTrack`)**, automatic reconnect on `window` `online`, call route indicator (`Direct` / `Relay · TLS`), and End Call → `COMPLETED` → Doctor auto-redirect to `Prescribe Medicines`.
- **Doctor Desk & Digital Prescriptions:** Patient queue with **search + status filter pills (`All`, `Waiting`, `Active`, `Completed`)**, atomic single-doctor claim (`updateMany` guard), decrypted pre-call patient answers including guardian relationship, multi-medicine e-Rx (1–30 items), HMAC tamper-evident QR verification (`/prescriptions/verify`), and printable/downloadable e-Rx PDF.
- **Online Pharmacy & Orders:** 10 classical AFI formulations, search & category filters, product detail modal, Schedule E(1) & `requiresPrescription` safeguards, non-intrusive cart & quantity stepper, delivery address/pincode serviceability check, adverse event reporting, Razorpay Test Mode order creation & HMAC signature verification, simulated non-production checkout modal, order history with progress stepper, receipt PDF download, and Admin status/tracking console.
- **Ask Assistant (Google Gemini):** Powered by `gemini-3.5-flash-lite` with fallback chain, live IST date/time, exact PAMCH navigation labels, non-diagnostic safety rules, emergency 108/112 escalation, and lazy-loaded dialog JS (`next/dynamic`).

## 2. Bugs Discovered and Fixed
1. **2.07 MB Hero Image (`consultation.png`):** Compressed to `consultation.webp` (`1200×900`, **`81 KB`**, **96.1% reduction**) for rural 3G/4G LCP.
2. **UTF-8 Mojibake (2 lines in `consultations.service.ts`):** Fixed `â€”` → `—` and user-facing `â‚¹0` → `₹0`.
3. **Missing OTP Resend Countdown:** Added live `60s` countdown timer in `usePhoneOtp()` and surfaced it in `/login`, `/free-consultation`, and `/pharmacy`.
4. **Missing Front/Rear Camera Switching & Network Recovery:** Added `replaceVideoTrack()` in `consultation-call.ts`, **Flip Camera** button, `window` `online` immediate reconnect, `pagehide` track cleanup, and live network status badge in `/free-consultation`.
5. **Doctor Intake Missing Guardian Relationship:** Added `guardianRelation` display in `<DoctorIntake>`.
6. **Doctor Desk Missing Search & Status Filters:** Added search bar and `All` / `Waiting` / `Active` / `Completed` pills on `/portal`.
7. **Silent Production Encryption Fallback:** Added explicit `[SECURITY WARNING]` logs in `CryptoService` and dual-key `APP_ENCRYPTION_KEY_LEGACY` decryption support for safe zero-downtime key rotation.
8. **Transient Serverless Postgres Drops:** Added `PrismaService.withRetry()` bounded retry helper for `P1001`/`P1002`/`P1008`/`P1017`/`ECONNRESET`/`ETIMEDOUT`.

## 3. Security Improvements & Findings
- **Vercel Production Secrets Inventory (Keys Only — Inspected 2026-12-31):**
  - Set: `JWT_ACCESS_SECRET`, `RTC_ENCRYPTION_KEY`, `DATABASE_URL`, `DATABASE_URL_POOLED`, `METERED_TURN_API_KEY`, `METERED_TURN_DOMAIN`, `GEMINI_API_KEY`, Firebase keys.
  - **Missing (Action Required via Safe Rotation Plan in `docs/SECURITY_KEY_ROTATION.md`):**
    - `APP_ENCRYPTION_KEY` (must NOT be changed blindly before backing up & re-encrypting existing records using `APP_ENCRYPTION_KEY_LEGACY`)
    - `PRESCRIPTION_SIGNING_SECRET` (rotate only after confirming no real issued prescriptions depend on existing hashes or adding `signatureVersion`)
    - `JWT_REFRESH_SECRET` & `CSRF_SECRET` (safe to add as random secrets)
  - **Temporary Dev Credentials:** `SEED_ADMIN_PASSWORD`, `SEED_DOCTOR_PASSWORD`, `SEED_PATIENT_PASSWORD` still exist in Vercel env — rotate and remove before public launch.
- **Confirmed Security Controls:** Global deny-by-default `AuthGuard` + `RolesGuard` + `CsrfGuard`, ownership checks on consultations/prescriptions/orders, atomic consultation claim preventing two doctors claiming the same patient, `METERED_TURN_API_KEY` never sent to browser, append-only audit logs for clinical views/edits, DPDP consent/export/erasure endpoints, security headers (`HSTS`, `CSP`, `X-Content-Type-Options`, `COOP`, `CORP`).
- **Pre-Launch Test Mode Flags:** `NEXT_PUBLIC_FIREBASE_TEST_ONLY=true` and `SMS_PROVIDER=firebase` are active; disable test mode and verify DLT SMS / Firebase billing plan only when explicitly authorized for launch.

## 4. Database Improvements
- Verified Prisma Postgres (`prisma-postgres-aquamarine-car`) pooled runtime connection (`DATABASE_URL_POOLED`) and direct migration URL (`DATABASE_URL`).
- Added bounded retry helper `PrismaService.withRetry()` (2 retries, 200ms/400ms backoff) for transient serverless cold-start disconnects (`P1001`, `P1002`, `P1008`, `P1017`).
- Live production cold-start probe: `/api/v1/health` returned `200 OK` (`database: "ok"`) in `4675ms` on cold start; warm endpoints returned in `207ms–392ms`.

## 5. Automated Test Results & Verification Evidence
- **TypeScript Strict Typecheck:**
  - `@pamch/api`: **PASS** (`0` errors)
  - `@pamch/web`: **PASS** (`0` errors)
  - `@pamch/mobile`: **PASS** (`0` errors)
- **API Unit Tests (`jest --runInBand`):** **5/5 suites, 27/27 tests PASS**
  - `test/patient-otp.spec.ts`
  - `test/rbac-auth.spec.ts`
  - `test/pharmacy-orders.spec.ts`
  - `test/crypto.service.spec.ts`
  - `test/consultations.spec.ts`
- **WebRTC TLS Relay Fallback Tests (`node --test scripts/test-call-fallback.cjs`):** **4/4 PASS** (simulated `RTCPeerConnection` covering `doctor`, `patient`, `timeout`, `neither` failure paths).
- **Live Production Route Probe (`https://pamch-platform.vercel.app`):** **17/17 HTTP `200 OK`** (`/`, `/free-consultation`, `/pharmacy`, `/login`, `/portal`, `/admin`, `/prescriptions/verify`, legal pages, `/api/v1/health`, `/api/v1/auth/session`, `/api/v1/pharmacy/products` [`10` products], `/api/v1/pharmacy/status`, `/robots.txt`, `/sitemap.xml`, `/google6614a35e3e9adbf7.html`).
- **Vercel Runtime Errors (`last 7d`):** `0` errors found.
- **UTF-8 Mojibake Scan:** `0` remaining hits across `apps/api/src`, `apps/web/src`, `apps/mobile/src`, `packages`, `docs` after fixing the 2 lines in `consultations.service.ts`.

## 6. Incomplete / Not Automated in This Session
- Full **Playwright end-to-end browser tests** across two concurrent sessions (Doctor + Patient) and **load tests** are not yet automated in CI.
- **Razorpay live/official test checkout keys** (`rzp_test_*`) and **Shiprocket live/sandbox API** are not configured; simulated Razorpay test mode and manual courier tracking entry are currently active.
- **File upload malware scanning + private S3/India-region Blob storage** for uploaded external prescriptions remain pending before public launch.
- **Redis-backed distributed rate limiting & caching** (currently per-instance in-memory) should be added before scaling to multiple concurrent production instances.
- **Test coverage** on auth/orders/prescriptions was previously ~32% (below the 80% target) and should be expanded before production sign-off.
- **Patient mobile OTP test account expiry:** controlled via `CALL_TEST_EXPIRES` env var; renew intentionally in Vercel env vars during development and unset before launch.

## 7. Remaining Physical Device & Network Tests (Manual QA Required)
The WebRTC fallback test above uses **simulated `RTCPeerConnection`** objects. Physical tests still required before real patient launch:
1. Laptop ↔ Laptop (two independent browsers/networks)
2. Laptop ↔ Android Chrome (front + rear camera flip, audio routing)
3. Android ↔ Android (Wi-Fi ↔ mobile data switching mid-call)
4. iPhone Safari ↔ Android / Laptop (autoplay unlock button, `playsInline`, mic permissions)
5. Restricted corporate/college network requiring `turns:...:443` TLS relay
6. Monitor free **Metered TURN** bandwidth quota after test calls

## 8. Live Links
- **Production Website:** https://pamch-platform.vercel.app
- **Video Consultation:** https://pamch-platform.vercel.app/free-consultation
- **Pharmacy Store:** https://pamch-platform.vercel.app/pharmacy
- **Patient / Doctor Portal:** https://pamch-platform.vercel.app/portal
- **Admin Console:** https://pamch-platform.vercel.app/admin
- **Verify e-Rx QR:** https://pamch-platform.vercel.app/prescriptions/verify
- **Two-Device Video Test:** https://pamch-platform.vercel.app/call-test
- **API Health:** https://pamch-platform.vercel.app/api/v1/health
- **Sitemap:** https://pamch-platform.vercel.app/sitemap.xml

## 9. Test Account Access Instructions
- **Doctors / Admin (Staff / Admin tab on `/login`):** Existing doctor passwords were **not modified**. Use the credentials configured in your private Vercel environment (`SEED_DOCTOR_EMAIL` / `SEED_ADMIN_EMAIL`) — never store or share passwords in Git.
- **Patients:** Use the **Sign In** / **Register (New)** tab with the configured Firebase fictional test number (`NEXT_PUBLIC_FIREBASE_TEST_NUMBER`) and test code stored in Firebase Console. Zero SMS charges.
- **Two-Device Call Test:** Open `/call-test` with the private `CALL_TEST_CODE` (stored hashed as `CALL_TEST_CODE_HASH` with expiry `CALL_TEST_EXPIRES`).

## 10. GitHub Commit Information
- Prior commits inspected: `ef0d370`, `f5a76d5`, `b88622c`, `0bb893b`, `f801edc`, `0fafd6e`, `8091dcd`.
- Current phase commit & preview/production deployment SHAs are recorded in the final deployment response.

## 11. Services Currently Running on Free Plans
- **Vercel Hobby Plan** (Frontend Next.js + NestJS Backend via Vercel Services Beta, region `bom1`)
- **Prisma Postgres Free Plan** (`prisma-postgres-aquamarine-car`)
- **Firebase Authentication** (fictional test phone numbers only — billing disabled)
- **Metered TURN Free Tier** (relay credentials scoped server-side)
- **Google Gemini API** (free/configured key via `GEMINI_API_KEY`)
- **Razorpay Test Simulator** (no live charges)

## 12. Expected Future Operating Costs (Indicative — Confirm Vendor Pricing Before Enabling Billing)
- **Vercel Pro:** required for commercial/production SLA & higher bandwidth
- **Managed PostgreSQL (India region `ap-south-1`, PITR & daily encrypted backups):** paid tier when exceeding free limits / for DPDP India residency
- **Managed TURN / LiveKit Cloud:** usage-based per GB relayed / participant minutes
- **DLT-registered SMS Gateway (India):** per-SMS + TRAI DLT registration fees
- **S3-compatible India-region private storage:** low per-GB + egress
- **Razorpay:** standard per-transaction gateway fee (no setup fee on standard plan)
- **Shiprocket / courier aggregator:** per-shipment postage/label cost

## 13. Remaining Legal, Clinical & Pharmacist Approvals (Human Sign-Off Required)
1. **Valid Pharmacy & Manufacturing Licences** + retail/online dispensing permissions (enter & verify before taking real orders).
2. **Registered Ayurveda Practitioner Verification:** replace `CONFIRM-IN-ADMIN` registration numbers & verify qualifications with state board/NCISM.
3. **Clinical Review of Consultation Questionnaire & Emergency Screening** by a registered Ayurveda doctor (ASU Telemedicine Practice Guidelines 2020).
4. **Pharmacist Review of Every Product's Copy, Schedule E(1) Flag, Batch, Expiry, MRP, HSN & GST** (Drugs & Magic Remedies Act compliance; zero cure/guarantee claims).
5. **Accountant Sign-Off** on GST rates, HSN codes, invoice format, refund/cancellation policies.
6. **Legal Counsel Sign-Off** on DPDP Act 2023 / Rules 2025 notice, IT Act SPDI Rules 2011, DPO name/email (`[TO BE PROVIDED]` in `/legal/privacy`), retention schedule, terms, shipping & refund policies, and e-signature validity for digital prescriptions.

## 14. Production Launch Checklist
- [ ] Complete safe `APP_ENCRYPTION_KEY` + `PRESCRIPTION_SIGNING_SECRET` rotation (`docs/SECURITY_KEY_ROTATION.md`)
- [ ] Set `JWT_REFRESH_SECRET`, `CSRF_SECRET`, and remove `SEED_*_PASSWORD` vars
- [ ] Disable `NEXT_PUBLIC_FIREBASE_TEST_ONLY` and `CALL_TEST_*` before public launch
- [ ] Enable mandatory TOTP MFA (`REQUIRE_STAFF_MFA=true`) for all doctors/pharmacists/admins
- [ ] Complete physical device WebRTC matrix (Section 7)
- [ ] Add live/sandbox `rzp_test_` keys and verify full Razorpay webhook & refund cycle
- [ ] Add private India-region S3/Blob storage + malware scanning for prescription uploads
- [ ] Replace in-memory rate limit/cache with Redis for multi-instance scale
- [ ] Expand automated test coverage to 80%+ on auth, orders, and prescriptions + Playwright E2E
- [ ] Connect official custom domain (`www.pamch.in`) + update `NEXT_PUBLIC_SITE_URL` + enable uptime & error monitoring

## 15. Final Readiness Assessment
**Status: READY FOR CONTROLLED TESTING & CHAIRMAN DEMO — NOT YET APPROVED FOR REAL PATIENT / PAID PUBLIC LAUNCH.**
The core end-to-end architecture, role isolation, database pooling, consultation intake, WebRTC TLS fallback signaling, Doctor Desk, QR prescription workflow, pharmacy store, and 24/7 cloud hosting are working and verified in automated/simulated and live HTTP checks. Real-world public launch requires completing the secret rotation, physical device/network call matrix, official DLT/payment/storage integrations, and human legal/pharmacist/clinical sign-offs listed above.
