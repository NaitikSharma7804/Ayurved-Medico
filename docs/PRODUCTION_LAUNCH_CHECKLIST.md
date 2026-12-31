# Production Launch Checklist (Go / No-Go Gate)

## Security & Secrets
- [ ] Take & verify encrypted PostgreSQL backup (`docs/DATABASE_BACKUP_AND_RECOVERY.md`)
- [ ] Rotate `APP_ENCRYPTION_KEY` safely using `APP_ENCRYPTION_KEY_LEGACY` (`docs/SECURITY_KEY_ROTATION.md`)
- [ ] Rotate `PRESCRIPTION_SIGNING_SECRET` (after confirming zero real Rx or adding `signatureVersion`)
- [ ] Set strong random `JWT_REFRESH_SECRET` & `CSRF_SECRET` in Vercel
- [ ] Enroll TOTP MFA for all staff and set `REQUIRE_STAFF_MFA=true`
- [ ] Remove temporary `SEED_ADMIN_PASSWORD`, `SEED_DOCTOR_PASSWORD`, `SEED_PATIENT_PASSWORD` vars
- [ ] Change all demo/temporary passwords

## Auth, Communications & Storage
- [ ] Disable `NEXT_PUBLIC_FIREBASE_TEST_ONLY` & remove `CALL_TEST_*` diagnostic vars
- [ ] Enable live DLT-registered Indian SMS OTP gateway (only after billing approval)
- [ ] Provision private India-region S3/Blob storage + malware scanning for medical reports
- [ ] Replace in-memory rate limit/cache with Redis for multi-instance scale

## Testing & Hardware QA
- [ ] Complete physical device WebRTC matrix (`docs/VIDEO_CALL_TEST_REPORT.md`)
- [ ] Verify Metered TURN quota & configure fallback/paid plan only if authorized
- [ ] Add official `rzp_test_` keys and verify full webhook + failure + refund cycle
- [ ] Add Shiprocket sandbox/live integration and verify cancellation & returns
- [ ] Expand automated test coverage to 80%+ on auth, orders, prescriptions + Playwright E2E

## Legal, Clinical & Pharmacy Sign-Offs
- [ ] Renewed pharmacy manufacturing & retail/online sale licences verified (previous photo showed **7 Jan 2025**)
- [ ] All doctor registration numbers & qualifications verified (zero `CONFIRM-IN-ADMIN` values)
- [ ] Clinical sign-off on consultation intake questionnaire & emergency escalation
- [ ] Pharmacist approval of every product's composition, batch, expiry, MRP, copy & Schedule E(1) flag
- [ ] Accountant approval of GST rates, HSN codes, invoices & refund policy
- [ ] Legal counsel approval of DPDP/SPDI Privacy Policy, DPO contact, Terms, Shipping & e-Rx validity

## Infrastructure & Monitoring
- [ ] Connect official domain (`www.pamch.in`) + update `NEXT_PUBLIC_SITE_URL`
- [ ] Upgrade hosting & India-region DB (`ap-south-1`) with automated daily backups & PITR
- [ ] Enable uptime monitoring, error tracking (Sentry/Drains), and alert routing
