# Threat Model (STRIDE + OWASP ASVS Level 2)
## PAMCH Platform

## 1. High-Value Assets
1. **Patient Health Data (PHI/SPDI):** symptoms, allergies, pregnancy status, clinical notes, e-prescriptions, family member data (including minors).
2. **Authentication Secrets:** Argon2id password hashes, TOTP secrets, OTP hashes, refresh tokens, signing keys.
3. **Payment & Financial Integrity:** Razorpay webhook verification, refund triggers, GST invoices, coupons, batch inventory.
4. **Clinical Safety Controls:** Schedule E(1) flag, `requiresPrescription` default-true gate, emergency symptom stop (108/112), doctor verification gate, prescription quantity reuse prevention.
5. **Institutional Trust:** NCISM disclosure accuracy, signed e-prescription authenticity, committee grievance confidentiality.

## 2. STRIDE Analysis & Mitigations

| Category | Threat | Attack Vector | Mitigation | Test / Verification |
|---|---|---|---|---|
| **Spoofing** | Account takeover via OTP brute force | Automated requests against `/auth/otp/verify` | SHA-256 hashed OTP, 5-min expiry, max 5 attempts, resend cooldown (60s), per-IP & per-phone rate limits (Redis) | Auth unit + integration test |
| **Spoofing** | Staff/Admin account compromise | Phishing / credential stuffing | Invite-only, Argon2id hashing, breached-password k-anonymity check, mandatory TOTP MFA with recovery codes, lockout backoff | Auth MFA & lockout tests |
| **Spoofing** | Refresh token theft & replay | Reusing stolen refresh token | Rotating refresh token families; reuse detection immediately revokes the entire family and logs an alert | Refresh reuse test |
| **Spoofing** | Unverified practitioner or student prescribing | Calling `/consultations/:id/prescriptions` | Server checks `role=DOCTOR` + `DoctorProfile.isVerifiedByAdmin=true` + assigned doctor match | RBAC test |
| **Tampering** | Forged Razorpay webhook / free order | Fake `POST /orders/webhooks/razorpay` | Raw-body HMAC-SHA256 signature verification, `timingSafeEqual`, unique `webhookEventId` idempotency, server-computed totals in paise | Payment webhook tests |
| **Tampering** | Prescription alteration after issue | Modifying dosage/qty in PDF or client | Canonical JSON SHA-256/HMAC signature stored on `Prescription`, QR verification endpoint checking integrity | Prescription verification test |
| **Tampering** | Disabling Rx gate on Schedule E(1) | `PATCH` product setting `requiresPrescription=false` | Enforced in Zod + NestJS service + DB CHECK constraint | Pharmacy guard unit test |
| **Tampering** | Reusing a prescription infinitely | Placing multiple orders with same `prescriptionId` | Atomic DB check ensuring `dispensedQty + orderQty <= prescribedQty` | Order quantity limit test |
| **Tampering** | SQL / NoSQL / Prompt Injection | Crafted input fields | Prisma parameterized queries only, strict Zod/class-validator DTO validation, zero string-interpolated SQL | Static check + validation tests |
| **Tampering** | Cross-Site Request Forgery (CSRF) | Malicious third-party form submission | `SameSite=Lax` HttpOnly Secure cookies + double-submit `x-csrf-token` header validation on state-changing cookie requests | CSRF middleware test |
| **Repudiation** | Disputed clinical access or prescription | Staff denying viewing a patient record | Append-only `AuditLog` for every read/write of consultations, notes, prescriptions, roles, settings, exports (no delete/update API) | Audit log integration test |
| **Information Disclosure** | IDOR on patient records | Changing UUID in `/consultations/:id` or `/orders/:id` | Deny-by-default ownership check on every endpoint; `403` without revealing existence | Automated IDOR matrix test |
| **Information Disclosure** | XSS leaking session tokens or clinical data | Malicious text in CMS, grievance, or intake | React escaping, strict CSP headers, HttpOnly cookies, zero `dangerouslySetInnerHTML` for untrusted HTML, sanitizer for CMS | Security header & XSS tests |
| **Information Disclosure** | Public S3 exposure of prescriptions | Guessing bucket file URLs | Private S3 bucket in India region; short-lived signed URLs after RBAC check | Upload/signed-URL test |
| **Information Disclosure** | PII in logs or URLs | Logging request bodies or placing phone/name in query strings | Structured pino logger with redaction list (`password`, `token`, `otp`, `symptoms`, `phone`, `email`) | Log redaction unit test |
| **Information Disclosure** | DB breach exposing clinical notes | Read-only SQL dump leak | Field-level AES-256-GCM encryption (`APP_ENCRYPTION_KEY`) for clinical notes, allergies, symptoms | Encryption roundtrip test |
| **Information Disclosure** | Minor data without parental consent | Under-18 patient consulting without guardian | Age check in `/consultations/intake` enforces `guardianName` + `GUARDIAN_CONSENT` record | Intake validation test |
| **Denial of Service** | OTP SMS pumping / API flood | High-volume requests | Global + route-specific Redis rate limiting, strict request body size limits, WAF rules | Rate limit test |
| **Elevation of Privilege** | Receptionist / Store Mgr reading clinical notes | Calling clinical endpoints | Separate DTO projections + strict `RolesGuard`; zero clinical fields in appointment/order payloads | RBAC matrix test |
| **SSRF / File Upload** | Malicious file upload or URL fetch | Uploading SVG/HTML/executable or SSRF image URL | Allowlist MIME (`pdf`, `png`, `jpg`, `webp`), magic-byte inspection, max size (5MB), malware scan hook (ClamAV adapter), zero arbitrary outbound fetches | File validation test |

## 3. Residual Risks & Operational Requirements
- Live KMS / Secret Manager rotation in production (AWS KMS / Vault / GCP Secret Manager — India region).
- Real ClamAV daemon wired to the upload malware-scan queue in staging/production.
- Penetration test (external VAPT) by CERT-In empanelled auditor before production launch with real patient PHI.
- Annual incident response & backup restore drill (see `RUNBOOK.md`).
