# Final Public Launch Checklist (Grouped by Readiness)

## Implemented & Verified in Code / Tests
- [x] Official branding (`Punjab Ayurved College's Pharmacy`) across header, metadata, PWA manifest, mobile, and printable docs
- [x] Indian `+91` OTP login/registration (mandatory age, optional email, linked State→District + manual village entry)
- [x] Step-by-step intake, emergency `108/112` redirect, waiting room, camera flip, Low-Data mode, Call Stats
- [x] Digital prescriptions (A4 printable, Devanagari/Gurmukhi fonts, `TEST ONLY` watermark, QR verification without PII)
- [x] Prescription-to-Order (`/pharmacy?rx=<id>`), no auto-substitution, remaining-qty enforcement
- [x] Dedicated `/pharmacist` dashboard, atomic FEFO, negative-stock guard, batch recall, immutable ledger
- [x] Order state machine, cancellation with stock restore + refund initiation, `MockShippingProvider`
- [x] Notifications API + `NotificationsBell` + `/support` ticket submission & tracking
- [x] Dedicated `/chairman` Management Dashboard (`Today`/`7d`/`30d`/`90d`/custom range, charts, CSV export, labelled Demo Snapshot)
- [x] Static-shell PWA Service Worker (`sw.js` — never caches private APIs/medical data) + `error.tsx` + `not-found.tsx`

## Implemented — Awaiting External Credentials / Billing Approval
- [ ] Real `+91` SMS/DLT delivery (currently Firebase test mode)
- [ ] Live Razorpay keys & webhook secret (currently test simulator)
- [ ] Live Shiprocket API credentials (currently `MockShippingProvider`)
- [ ] Private India-region object storage (`ap-south-1` S3 / R2)
- [ ] Commercial hosting upgrade (Vercel Hobby → Pro or India VPS)

## Requires Human / Professional Approval (Blocks Public Launch)
- [ ] Current renewed pharmacy & manufacturing licence (supplied photo ends **7 Jan 2025**)
- [ ] Legal, DPDP Act 2023, Drugs & Magic Remedies Act, ASU Telemedicine & GST/HSN sign-off
- [ ] Verified doctor roster & state registration numbers
- [ ] Missing production secrets (`APP_ENCRYPTION_KEY`, `PRESCRIPTION_SIGNING_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET`) after backup drill
- [ ] Staff TOTP MFA enrollment before setting `REQUIRE_STAFF_MFA=true`
- [ ] Native Hindi/Punjabi clinical & legal translation sign-off
- [ ] Physical multi-device WebRTC testing (`docs/PHYSICAL_DEVICE_TEST_CHECKLIST.md`)
- [ ] Isolated Playwright browser E2E suite execution
