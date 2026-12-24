# Product Requirements Document (PRD)
## PAMCH College, Hospital, Ayurvedic Pharmacy & Free Consultation Platform

- **Document Status:** Draft v1.0 (Phase 0)
- **Organization:** Punjab Ayurved Medical College and Hospital (PAMCH)
- **Location:** Hanumangarh Road, Morjandkhari, Tehsil Sadulshahar, District Sri Ganganagar, Rajasthan 335037
- **Established:** 2008 *(must be confirmed by college)*
- **Program:** Bachelor of Ayurvedic Medicine and Surgery (BAMS)
- **Sanctioned Intake:** `[TO BE PROVIDED — listings show 59 to 60]`
- **Domain:** `www.pamch.in` *(confirm ownership)*
- **Affiliating University / NCISM Code / Permission Status:** `[TO BE PROVIDED]`

> **Data Integrity Rule:** This platform never invents institutional facts, faculty names, qualifications, statistics, approvals, accreditations, testimonials, prices, or medical cure claims. All unconfirmed data uses `[TO BE PROVIDED]` placeholders editable via the Admin CMS and tracked in [`CONTENT_NEEDED.md`](./CONTENT_NEEDED.md).

---

## 1. Product Vision & Objectives
Build a secure, mobile-first, India-region production platform serving patients, BAMS students, faculty, hospital staff, pharmacists, and prospective students of PAMCH across web and mobile using a single API-driven backend.

### Core Objectives
1. Provide transparent, accessible public information about PAMCH, its hospital services, BAMS program, admissions, committees, and NCISM disclosures in English and Hindi (with Punjabi i18n scaffolding ready).
2. Enable **free online Ayurvedic consultations** compliant with the *Telemedicine Practice Guidelines for Ayurveda, Siddha and Unani Practitioners (2020)* with zero fees and no link between consultation and medicine purchase.
3. Operate a legally compliant **Ayurvedic Pharmacy Store** defaulting all products to prescription-required until pharmacist review, keeping Schedule E(1) permanently prescription-gated, with FEFO batch tracking, pharmacist approval of copy, and a launch switch that stays **OFF** until licences are verified.
4. Provide role-scoped **Student, Faculty, Staff, Hospital, Pharmacy, and Admin** workflows backed by deny-by-default authorization and append-only medical audit logging.
5. Prepare day-one compliance for **DPDP Act 2023 / DPDP Rules 2025** (core duties commencing 13 May 2027) while meeting **IT Act SPDI Rules 2011** immediately.

---

## 2. Product Modules & Scope

### Module 1 — Public College Website
- Home, About (history, vision, mission), Principal's & Medical Superintendent's messages, Administration
- Departments, Faculty directory, BAMS course/syllabus/academic calendar
- Admissions (NEET-UG & state counselling process, eligibility, fees, documents, enquiry form)
- Hospital (OPD/IPD, Panchakarma, diagnostic lab, timings)
- Facilities (library, hostels, herbal garden, laboratories)
- Research & publications, Events/CME/gallery, Notices & tenders, Careers, Alumni
- Committees (Anti-Ragging, Internal Complaints, Grievance Redressal, SC/ST Cell) with complaint submission & ticket tracking
- RTI information (if applicable), Contact with map placeholder
- Legal pages: Privacy Policy, Terms, Refund, Shipping, Medical Disclaimer
- Site-wide search across pages, notices, departments, faculty, and products
- Languages: English (`en`) and Hindi (`hi`), with Punjabi (`pa`) locale structure ready

### Module 2 — NCISM Disclosure Section
- CMS-managed, dated, versioned records and PDFs with revision history
- Covers: Principal/Director & Medical Superintendent, Teaching staff (photo, teacher code/reg no., qualification, experience, department), Non-teaching & hospital staff counts/by department, Sanctioned intake & merit/category-wise admissions (current + previous year), Research/CME/awards, Affiliating university / VC / Registrar, Approvals & NCISM permission letters, Month-wise staff/student attendance & OPD/IPD counts, links to NCISM and Ministry of Ayush
- **Privacy Guardrail:** Never publish Aadhaar numbers, patient identities, or unnecessary personal data; DOB/phone shown only when explicitly required by the current NCISM checklist (`[TO BE PROVIDED]`).

### Module 3 — Hospital Services & OPD Appointments
- Department & doctor schedule browsing, real-time slot availability
- Online booking for self or registered family member
- Receptionist queue check-in, status transitions (`BOOKED`, `CHECKED_IN`, `IN_CONSULTATION`, `COMPLETED`, `CANCELLED`, `NO_SHOW`)
- Receptionists never view clinical notes or prescriptions

### Module 4 — Free Online Consultation
- Mandatory flow: Register/Login → Purpose-specific Consent → Patient/Guardian Identity & Age Verification → Clinical Intake (symptoms, history, allergies, current medicines, pregnancy/breastfeeding) → Emergency Symptom Triage → Slot / Queue → Chat / Audio / Video (WebRTC / LiveKit) → Doctor Clinical Notes → Signed Tamper-Evident e-Prescription PDF + QR verification → Follow-up scheduling
- Zero fee (`amountPaise = 0`), no payment step, medicines never required
- Emergency triage immediately halts flow and displays **108 / 112** emergency guidance
- Minors (`< 18`) require verifiable guardian record & consent
- Only verified, registered Ayurveda practitioners can consult or prescribe; students never consult independently
- Doctor displays name, qualification, registration number; may decline and recommend in-person visit
- Calls are **not recorded by default**
- No AI diagnosis or automatic prescribing

### Module 5 — Ayurvedic Pharmacy Store
- **Launch Switch (`PHARMACY_STORE_LIVE`):** Defaults to `false` until pharmacy/manufacturing licences are entered and verified by Super Admin
- Catalogue fields: ingredients, form, pack size, manufacturer, manufacturing licence no., batch, expiry, MRP (paise), directions, cautions, contraindications, `isScheduleE1`, `requiresPrescription` (defaults `true`), `copyApprovedByPharmacist`
- Schedule E(1) flag forces `requiresPrescription = true` at DB + API + UI layers (cannot be turned off)
- Copy gate: no cure/guarantee claims; pharmacist must approve text before publishing
- Flow: Cart → Prescription Upload or Linked e-Prescription → Pharmacist Verification (approve/reject with reason) → Payment (Razorpay sandbox/live) → FEFO Batch Allocation → Packing → Shipping (courier adapter, e.g., Shiprocket) → Tracking → Delivery
- Auto-refund on rejected prescriptions (if prepaid); quantity enforcement prevents reusing a prescription beyond prescribed quantity
- Inventory: batches, expiry alerts, low-stock alerts, batch recall workflow, immutable `InventoryMovement` ledger
- GST invoicing (HSN/GST rates set by accountant — `[TO BE PROVIDED]`), coupons, returns, refunds, COD toggle, pincode serviceability
- Payments: server-side HMAC signature verification, idempotent webhook processing, reconciliation job, zero card data storage
- Adverse Drug Reaction (ADR) reporting form

### Module 6 — Student, Faculty & Staff Portal
- Students: own attendance, timetable, results, notices, study material (never consultations/prescriptions)
- Faculty: assigned classes, attendance marking, study material upload, own profile
- Staff/Doctor/Pharmacist/Receptionist/Store Manager: role-specific operational dashboards

### Module 7 — Admin Panel & CMS
- CMS workflow: `DRAFT` → `IN_REVIEW` → `PUBLISHED` → `ARCHIVED` with immutable revision history
- User & role management, doctor registration verification, slot schedules
- Pharmacy operations, batch recall, copy approval, ADR review
- Admissions enquiries, grievance ticket management with SLA status
- Bulk CSV import (students, timetable, attendance, inventory)
- Permission-controlled, audited exports & reports
- Notification templates (SMS DLT, Email, WhatsApp)
- Append-only Audit Log viewer
- Feature switches (`PHARMACY_STORE_LIVE`, `COD_ENABLED`, `FREE_CONSULTATION_ENABLED`, etc.)

### Module 8 — Mobile App (Expo React Native — Phase 7)
- Consumes the exact same `/api/v1` API
- Mobile OTP login with secure device token storage (`expo-secure-store`)
- Appointments, free consultation & WebRTC video entry, e-prescriptions viewer & QR verification, pharmacy orders, push notifications, deep links, in-app account deletion & DPDP consent withdrawal
- Play Store & App Store health-app compliance metadata and medical disclaimer

---

## 3. Non-Functional Requirements
| Category | Target |
|---|---|
| Performance | LCP < 2.5s on 4G, Lighthouse 90+ on public pages, slow-rural-network friendly |
| Accessibility | WCAG 2.1 AA, keyboard navigable, high contrast, readable Devanagari/Hindi typography |
| Security | OWASP ASVS Level 2, Argon2id, rotating refresh tokens with reuse detection, TOTP MFA for staff, field-level AES-256-GCM encryption for clinical data, CSRF + CSP + HSTS |
| Privacy | DPDP Act 2023 / Rules 2025 + IT Act SPDI Rules 2011; zero ad trackers on patient pages; no PII in logs or URLs |
| Reliability | Daily encrypted backups, PITR, tested restore runbook, idempotent payment webhooks, health/readiness endpoints |
| Testing | Unit, integration, RBAC/IDOR matrix, payment webhook, Playwright E2E, load test; 80%+ coverage target on auth, orders, and prescriptions |
| Localization | `en`, `hi`, ready for `pa`; UTC stored in DB, IST (`Asia/Kolkata`) displayed |
| Money | Stored strictly in integer paise (`INR`) |

---

## 4. Design Direction
Calm, trustworthy Ayurvedic visual system:
- **Primary Deep Forest Green:** `#174030`
- **Secondary Sage / Neem:** `#2F634D`
- **Warm Parchment Cream Background:** `#FAF6EE`
- **Elevated Ivory Surface:** `#FFFFFF` / `#F3ECE0`
- **Restrained Saffron Accent:** `#C87A28` (CTAs, badges, alerts — used sparingly)
- **Ink / Body Text:** `#1E2521`
- **Typography:** `Inter` / `Lora` for English + `Noto Sans Devanagari` for Hindi (high legibility on mobile)
- Official logo and real campus/hospital photos only (`[TO BE PROVIDED]`); clean geometric crest placeholder until provided.
