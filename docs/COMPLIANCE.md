# Legal & Regulatory Compliance Traceability Matrix
## PAMCH Platform (`COMPLIANCE.md`)

> **Disclaimer:** Engineering controls below implement regulatory requirements technically. Items marked **Human Sign-Off Required** must be reviewed and approved by qualified legal counsel, a chartered accountant, registered Ayurveda practitioners, or institutional leadership before production launch.

## 1. DPDP Act 2023 & DPDP Rules 2025 *(main obligations commencing 13 May 2027)*
| Requirement | Implementation | Code / Doc Reference | Verification | Human Sign-Off |
|---|---|---|---|---|
| Itemised privacy notice | Purpose-specific bilingual privacy notice & consent dialog | `apps/web/src/app/legal/privacy`, `Consent` model | E2E & UI check | Legal counsel |
| Purpose-wise explicit consent | `POST /api/v1/privacy/consents` storing `purpose`, `policyVersion`, timestamp | `apps/api/src/modules/privacy` | Unit & API tests | Legal counsel |
| Consent withdrawal | Withdraw endpoint sets `withdrawnAt`; blocks new processing for that purpose | `POST /api/v1/privacy/consents` | API test | Legal counsel |
| Access / correction / erasure rights | `POST /api/v1/privacy/data-export`, `DELETE /api/v1/privacy/account` (in-app deletion preserving legally mandated medical/tax logs) | `apps/api/src/modules/privacy`, `apps/mobile` | API test | Legal counsel |
| Verifiable parental consent for minors | Under-18 intake requires `guardianName` + `GUARDIAN_CONSENT` record | `apps/api/src/modules/consultations` | Unit test | Legal counsel |
| Breach response procedure | Incident runbook & notification steps | `docs/RUNBOOK.md` | Drill checklist | DPO / Leadership |
| Retention schedule | Soft delete for eligible profiles; immutable medical/tax/audit retention policy | `docs/ER_DIAGRAM.md`, `docs/RUNBOOK.md` | Schema review | Legal counsel |
| No ad trackers on patient pages | Zero third-party analytics/ad SDKs included in web or mobile patient flows | `apps/web`, `apps/mobile` | Build/header audit | DPO |

## 2. IT Act SPDI Rules 2011 *(applicable until DPDP transition completes)*
| Requirement | Implementation | Code Reference | Verification | Human Sign-Off |
|---|---|---|---|---|
| Reasonable security practices | OWASP ASVS L2 controls, Argon2id, TOTP MFA, TLS/HSTS/CSP, RBAC, field-level AES-256-GCM | `apps/api/src/common` | Security & RBAC tests | VAPT auditor |
| Privacy policy published | Accessible from footer on all pages in EN/HI | `/legal/privacy` | Browser check | Legal counsel |
| Encryption of Sensitive Personal Data | AES-256-GCM envelope encryption for clinical notes, symptoms, allergies | `apps/api/src/common/crypto.service.ts` | Unit test | Security lead |

## 3. Telemedicine Practice Guidelines for ASU Practitioners (2020)
| Requirement | Implementation | Code Reference | Verification | Human Sign-Off |
|---|---|---|---|---|
| Practitioner identity displayed | Doctor name, qualification & registration number shown in consultation & Rx | `DoctorProfile`, e-Rx PDF | UI + API test | Medical Superintendent |
| Only verified registered practitioners consult/prescribe | `isVerifiedByAdmin === true` checked server-side; students blocked | `consultations.service.ts` | RBAC test | Medical Superintendent |
| No anonymous consultation | Authenticated patient profile + age verification required | `JwtOrCookieAuthGuard` | API test | Legal counsel |
| Explicit consent recorded | `consentId` validated before consultation creation | `consultations.service.ts` | Unit test | Legal counsel |
| Emergency symptom escalation | Flags stop intake and return `EMERGENCY_STOP` with **108 / 112** instructions | `consultations.service.ts` | Unit + UI test | Medical Superintendent |
| Guardian required for `< 18` | Server rejects minor consultation without guardian details + consent | `consultations.service.ts` | Unit test | Legal counsel |
| Doctor may decline & refer in-person | `POST /api/v1/consultations/:id/decline` with referral note | `consultations.controller.ts` | API test | Medical Superintendent |
| No AI diagnosis / auto-prescribing | Zero AI diagnostic/prescribing logic anywhere in codebase | Codebase review | Static review | Medical Superintendent |
| Calls not recorded by default | LiveKit token generator sets recording disabled (`roomRecord: false`) | `video.service.ts` | Unit test | Security lead |
| Tamper-evident signed e-Prescription | SHA-256/HMAC signature + public non-PII QR verification endpoint | `GET /prescriptions/verify/:qrToken` | Unit test | Medical Superintendent |
| Free consultation independent of pharmacy | `feePaise = 0`, zero payment step, zero mandatory medicine purchase | `Consultation` model | Unit + E2E test | Leadership |

## 4. Drugs & Magic Remedies (Objectionable Advertisements) Act / Ayush & Pharmacy Rules
| Requirement | Implementation | Code Reference | Verification | Human Sign-Off |
|---|---|---|---|---|
| No cure/guarantee claims | Automated keyword block warning + mandatory `copyApprovedByPharmacist` before publish | `pharmacy.service.ts` | Unit test | Registered Pharmacist & Legal |
| `requiresPrescription` default true | Prisma `@default(true)` and service default | `schema.prisma`, `pharmacy.service.ts` | Unit test | Pharmacist |
| Schedule E(1) permanently Rx-gated | Hard lock in DTO validation, service logic, and DB CHECK | `pharmacy.service.ts`, migration | Unit test | Pharmacist |
| Prescription reuse prevention | Atomic check `dispensedQty + orderQty <= prescribedQty` | `orders.service.ts` | Unit test | Pharmacist |
| Store launch switch OFF by default | `PHARMACY_STORE_LIVE = false` until licences entered & verified | `SiteSetting` | Integration test | Super Admin & Legal |
| GST invoicing | Integer paise totals; HSN/GST rates configurable by accountant | `Order` / invoice endpoint | Calculation test | Chartered Accountant |
| Adverse reaction reporting | Public & authenticated ADR submission & pharmacist triage | `POST /pharmacy/adverse-events` | API test | Pharmacist |

## 5. NCISM Disclosures & Privacy
| Requirement | Implementation | Code Reference | Verification | Human Sign-Off |
|---|---|---|---|---|
| Dated, versioned records & PDFs | `NcismDisclosure` + `ContentRevision` | `apps/api/src/modules/cms` | API test | Principal / Admin |
| No Aadhaar or patient PII | Schema excludes Aadhaar; upload/publish guidelines enforced | `CONTENT_NEEDED.md` | Schema + review | Principal |
| Publish only current NCISM checklist items | Draft CMS entries hidden until checklist verified | `NcismDisclosure.status` | Review | Principal |

## 6. Mobile Store Requirements (Google Play & Apple App Store)
| Requirement | Implementation | Code Reference | Verification | Human Sign-Off |
|---|---|---|---|---|
| In-app account deletion | Dedicated Settings screen calling `DELETE /api/v1/privacy/account` | `apps/mobile/app/settings.tsx` | Flow check | Release Manager |
| Medical disclaimer & emergency banner | Prominent disclaimer before intake & on home screen | `apps/mobile`, `apps/web` | UI check | Medical Superintendent |
| Health apps declaration & privacy labels | Documented in `apps/mobile/STORE_COMPLIANCE.md` | `apps/mobile/STORE_COMPLIANCE.md` | Checklist | Legal / Release Mgr |
