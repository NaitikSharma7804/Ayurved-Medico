# Production Go-Live Checklist

Every item below must be checked and signed off by the responsible owner **before** switching off Controlled Testing Mode or accepting real patients/money.

## A. Regulatory & Licensing (HUMAN SIGN-OFF REQUIRED)
- [ ] **Current Renewed Pharmacy Licence:** Verify valid, unexpired retail/wholesale/manufacturing licences. *(Flag: supplied licence photo appears to end **7 January 2025** — obtain current renewal certificate.)*
- [ ] **Online Sale & Interstate Dispatch Approval:** Legal counsel confirms permitted categories and interstate shipping rules for Ayurvedic formulations.
- [ ] **Drugs & Magic Remedies Act Review:** Registered pharmacist signs off every product name, description, direction, and caution.
- [ ] **Practitioner Verification:** Every consulting doctor's degree, photo, and State AYUSH registration number verified by College Admin.
- [ ] **ASU Telemedicine Guidelines (2020):** Consent text, emergency `108/112` escalation, minor guardian flow, and clinical intake questionnaire reviewed by a registered Ayurvedic practitioner.
- [ ] **DPDP Act 2023 / IT Act SPDI Rules:** Legal counsel signs off Privacy Policy, Terms, Refund/Shipping Policy, Medical Disclaimer, Grievance Officer contact, and data retention schedule.

## B. Security & Infrastructure
- [ ] Set missing Vercel Production secrets: `APP_ENCRYPTION_KEY`, `PRESCRIPTION_SIGNING_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET` (following `docs/SECURITY_KEY_ROTATION.md`).
- [ ] Complete verified database backup + isolated restore drill.
- [ ] Disable test mode: `NEXT_PUBLIC_FIREBASE_TEST_ONLY=false`, remove/expire `CALL_TEST_CODE_HASH`.
- [ ] Remove/disable fictional demo accounts and test records.
- [ ] Confirm `REQUIRE_STAFF_MFA=true` across all staff accounts.
- [ ] Complete external security review / VAPT on staging.

## C. Payments, Logistics & Hosting (Requires Explicit Billing Approval)
- [ ] Enable real **Razorpay** live/sandbox merchant keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) after KYC approval.
- [ ] Enable real **Shiprocket** (or approved courier) API integration and disable `MockShippingProvider`.
- [ ] Register **DLT SMS templates** and configure real SMS/WhatsApp provider.
- [ ] Review Vercel, Postgres, Firebase, and Metered TURN usage limits and approve any required paid upgrades.

## D. QA & Device Verification
- [ ] Complete all 11 scenarios in `docs/PHYSICAL_DEVICE_TEST_CHECKLIST.md`.
- [ ] Execute isolated Playwright E2E suite against staging database.
- [ ] Verify Hindi and Punjabi clinical/validation translations with native medical staff.
- [ ] Perform final `PHARMACY_STORE_LIVE` launch-switch sign-off (College Admin + Pharmacist + Super Admin).
