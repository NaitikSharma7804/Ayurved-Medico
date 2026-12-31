# Phase 2 Production Readiness Report

**Project:** Punjab Ayurved College’s Pharmacy / PAMCH  
**Branch:** `feat/phase-2-production-readiness`  
**Production URL:** https://pamch-platform.vercel.app  
**Date:** 2026-12-31

## Executive Status
**PASS for Controlled Testing & Chairman Demonstration — BLOCKED for Real Patient / Paid Public Launch** pending legal/licence renewals, key rotation approval, physical device video testing, and production integrations.

## Completed in Phase 2
1. **Security & Database Hardening:**
   - Added `ConfigAudit` non-secret startup validator (`apps/api/src/common/config-validation.ts`).
   - Added `apps/api/test/crypto-rotation.spec.ts` proving dual-key `APP_ENCRYPTION_KEY_LEGACY` decryption, controlled wrong-key failure, malformed payload rejection, prescription HMAC tamper detection, and bounded `PrismaService.withRetry()` behavior.
   - Zero live keys rotated blindly; zero staff passwords modified; zero production data touched.
2. **Patient Registration & PWA:**
   - Linked Indian States/UTs → District autocomplete dataset (`apps/web/src/lib/india-locations.ts`) with full manual village/city/district entry inside `PatientFields.tsx`.
   - Added `apps/web/src/app/manifest.ts` + viewport theme color / Apple Web App metadata (no service-worker caching of private medical records or auth tokens).
   - Persisted `EN` / `हिन्दी` / `ਪੰਜਾਬੀ` selection across navigation & refreshes (`localStorage` + `<html lang>`).
3. **Consultation & Video Room Upgrades:**
   - Added **Low Data (`320×240 @ 12fps`)** toggle, **Fullscreen** mode, **Live WebRTC `Call Stats`** (`Route`, `FPS`, `Decoded`, `RTT`, `Packet Loss`), and **Cancel Waiting Consultation** (`POST /api/v1/consultations/:id/cancel` with patient ownership & audit log).
   - Preserved `Flip Camera`, `window.online` auto-reconnect, `pagehide` track cleanup, `Recording: OFF`, and automatic `turns:...:443` TLS relay fallback.
4. **Digital Prescription Safety:**
   - Added prominent **`TEST ONLY — NOT VALID FOR TREATMENT`** watermark on printable e-Rx PDFs when `NEXT_PUBLIC_FIREBASE_TEST_ONLY === 'true'`.
5. **Chairman & Operations Analytics (`/admin`):**
   - Added real DB-backed `GET /api/v1/admin/analytics?days=7|30|90` endpoint (aggregate counts only — zero identifiable patient medical data).
   - Added live KPIs (Patients total/today, Consultations waiting/active/completed, Verified Doctors, Inventory low-stock/expiring alerts) + 7-day consultations bar chart inside `/admin`.
6. **Complete Phase 2 Documentation Suite (12 docs):**
   - `PRODUCTION_SECURITY_CHECKLIST.md`, `DATABASE_BACKUP_AND_RECOVERY.md`, `VIDEO_CALL_TEST_REPORT.md`, `PATIENT_USER_GUIDE.md`, `DOCTOR_USER_GUIDE.md`, `PHARMACIST_USER_GUIDE.md`, `ADMIN_USER_GUIDE.md`, `CHAIRMAN_DEMO_GUIDE.md`, `MONTHLY_COST_ESTIMATE.md`, `LEGAL_AND_CLINICAL_CHECKLIST.md`, `PRODUCTION_LAUNCH_CHECKLIST.md`, and this report.

## Blocked / Pending Items (Honest Status)
- **Live Key Rotation (`APP_ENCRYPTION_KEY`, `PRESCRIPTION_SIGNING_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET`):** **BLOCKED** pending verified backup & explicit approval.
- **Pharmacy Licence Verification:** **BLOCKED** — supplied photo appears to show an end date of **7 January 2025**; current renewal documents required.
- **Medical Report Private Uploads (S3/India region + malware scan):** **NOT TESTED** (pending approved storage).
- **Live Razorpay (`rzp_test_` / live) & Shiprocket API:** **BLOCKED** (missing credentials; simulated test mode active).
- **Physical Multi-Device / Network Video Matrix:** **NOT TESTED** (see `VIDEO_CALL_TEST_REPORT.md`).
- **Legal, Clinical, Pharmacist & Accountant Sign-Offs:** **BLOCKED** (see `LEGAL_AND_CLINICAL_CHECKLIST.md`).
- **Billing Status:** **100% disabled everywhere** (free tiers only — ₹0/month).
