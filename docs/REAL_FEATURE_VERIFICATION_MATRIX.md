# Real Feature Verification Matrix (Independent Audit)

| Feature | Frontend | Backend | DB Model | Auth/Role | Auto Tests | Browser / Live Verified | Remaining Defect / Gap | Status |
|---|---|---|---|---|---|---|---|---|
| Public Homepage & Brand (`Punjab Ayurved College's Pharmacy`) | Yes | N/A | N/A | Public | Build | HTTP 200 | Licence photo ends 7 Jan 2025 (flagged) | `VERIFIED WORKING` |
| Patient `+91` Mobile OTP Login / Reg | Yes | Yes | `User`, `PatientProfile` | Firebase Test Mode | Jest (`patient-otp`) | Preview live | Real DLT SMS not enabled | `EXTERNAL CREDENTIALS REQUIRED` |
| Linked State→District + Manual Village | Yes (`india-locations.ts`) | Yes | `PatientProfile` | Patient | Typecheck/Build | Build | Full pan-India village autocomplete optional | `VERIFIED WORKING` |
| Pre-Consult Intake & Emergency `108/112` Stop | Yes | Yes | `Consultation`, `Consent` | Patient | Jest (`consultations`) | Build | Clinical review pending | `VERIFIED WORKING` |
| Waiting Room, Flip Cam, Low Data, Call Stats | Yes | Yes | `Consultation`, `RtcPeer` | Patient/Doctor | `test-call-fallback` (4/4) | Build | Physical multi-device test pending | `IMPLEMENTED BUT UNTESTED` |
| WebRTC TURN/TLS Relay (`443`) | Yes | Yes | `RtcPeer` | Participant-only | `test-call-fallback` (4/4) | Build | Live Android↔Laptop relay test pending | `IMPLEMENTED BUT UNTESTED` |
| Doctor Desk & Multi-Medicine e-Rx PDF | Yes | Yes | `Prescription`, `PrescriptionItem` | Verified Doctor | Jest (`consultations`) | Build | Watermarked `TEST ONLY` | `VERIFIED WORKING` |
| Rx-to-Order (`/pharmacy?rx=<id>`) | Yes | Yes (`order-preview`) | `Prescription`, `Product`, `Batch` | Owning Patient | Jest (`phase3-workflows`) | Build | No auto-substitution enforced | `VERIFIED WORKING` |
| Dedicated Pharmacist Desk (`/pharmacist`) | Yes | Yes | `Product`, `Batch`, `InventoryMovement`, `Order` | Pharmacist/Store Mgr/Admin | Jest (`phase3-workflows`) | Preview HTTP 200 + API 401 unauth | Real licence required before live sales | `VERIFIED WORKING` |
| Atomic FEFO & Negative-Stock Block | Yes | Yes (`updateMany`) | `Batch`, `InventoryMovement` | Pharmacist/Store Mgr | Jest (`phase3-workflows`) | Build | Concurrent Postgres load test not run | `VERIFIED WORKING` |
| Order State Machine & Cancel Restore | Yes | Yes | `Order`, `Refund`, `Batch` | Owning Patient / Staff | Jest (`phase3-workflows`) | Build | Refund is DB-recorded `INITIATED` | `VERIFIED WORKING` |
| Razorpay Checkout / Simulator | Yes | Yes | `Payment` | Owning Patient | Jest (`controlled-testing-mode`) | Fixed `NODE_ENV=production` simulator bug | Live KYC keys pending | `SIMULATED` |
| Shiprocket / Mock Shipment (`MOCK-*`) | Yes | Yes | `Shipment` | Staff | Jest (`controlled-testing-mode`) | Build | Live courier credentials pending | `SIMULATED` |
| In-App Notifications (`NotificationsBell`) | Yes | Yes (`NotificationsModule`) | `Notification` | Own user (`userId`) | Jest (`notifications-analytics`) | Preview API 401 unauth | External SMS/WhatsApp pending | `VERIFIED WORKING` |
| Help & Support (`/support`) | Yes | Yes (`GrievancesModule`) | `Grievance` | Public submit + own history | Fixed `AuthGuard` public user attach | Preview HTTP 200 + API 401 unauth | File attachment storage pending | `VERIFIED WORKING` |
| Chairman Dashboard (`/chairman`) | Yes | Yes (`AdminService`) | Aggregate DB queries | College/Super Admin | Jest (`notifications-analytics`) | Preview HTTP 200 + API 401 unauth | Live Demo Snapshot strictly isolated | `VERIFIED WORKING` |
| EN / HI / PA (Gurmukhi) i18n | Yes (`packages/i18n`) | N/A | `preferredLocale` | Public/All | Build | Build | Native clinical/legal review pending | `PARTIALLY IMPLEMENTED` |
| Expo Mobile App (`apps/mobile`) | Yes | Shared API | Shared DB | SecureStore Bearer | `tsc --noEmit` | Not run on emulator/device | Native Firebase requires dev build | `IMPLEMENTED BUT UNTESTED` |
| PWA (`manifest.webmanifest` + `sw.js`) | Yes | N/A | N/A | Static shell only | Build | Preview `sw.js` HTTP 200 | Never caches private APIs/medical data | `VERIFIED WORKING` |
| Production Encryption Keys & MFA | Audit only | `ConfigAudit` | N/A | Admin | Jest (`crypto-rotation`) | Env-key audit | 4 prod secrets missing; MFA not enrolled | `BLOCKED BY APPROVAL` |
