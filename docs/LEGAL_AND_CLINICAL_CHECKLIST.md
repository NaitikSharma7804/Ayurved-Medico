# Legal, Regulatory & Clinical Readiness Checklist

> **Disclaimer:** Engineering safeguards do **not** constitute legal certification. Every item below marked **APPROVAL REQUIRED** needs sign-off from a qualified legal professional, licensed pharmacist, accountant, or registered Ayurveda practitioner before real patient / paid launch.

| Requirement | Platform Support | Status |
|---|---|---|
| **Valid Pharmacy / Manufacturing Licence** | `PHARMACY_STORE_LIVE` launch switch + `manufacturingLicenceNo` field | **BLOCKED — RENEWAL REQUIRED.** Supplied licence photo appears to show an end date of **7 January 2025**. Provide current valid renewal documents before live sales. |
| **Online / Retail Medicine Dispensing Permissions** | Rx-gating & pharmacist approval workflow | **APPROVAL REQUIRED** (State Drug / AYUSH licensing authority + legal counsel) |
| **Schedule E(1) Strict Control** | Hard-locked `requiresPrescription=true` | **PASS** (code safeguard); pharmacist review still required per SKU |
| **Drugs & Magic Remedies Act (No Cure Claims)** | Prohibited-claim scanner + pharmacist approval gate | **PASS** (automated check); human pharmacist approval required for all copy |
| **Registered Ayurveda Practitioner Verification** | `DoctorProfile.isVerifiedByAdmin` gate + reg no. | **APPROVAL REQUIRED** (replace `CONFIRM-IN-ADMIN` with verified state board/NCISM reg nos.) |
| **ASU Telemedicine Practice Guidelines (2020)** | Consent, identity/age, emergency 108/112 stop, minor guardian, no AI diagnosis, ₹0 fee, non-recorded default | **APPROVAL REQUIRED** (clinical review of questionnaire & workflow by registered practitioner) |
| **Electronic Prescription Signature Validity** | HMAC-SHA256 tamper-evident signature + QR verify (zero PII) | **APPROVAL REQUIRED** (confirm applicable IT Act / e-Sign requirements with legal counsel) |
| **DPDP Act 2023 & DPDP Rules 2025 / SPDI Rules 2011** | Itemised privacy notice, purpose-wise consent, data export, soft erasure, AES-256-GCM encryption | **APPROVAL REQUIRED** (`[TO BE PROVIDED]` DPO name/email, retention schedule, incident breach SOP) |
| **India Data Residency** | Vercel API region `bom1` (Mumbai); DB provider region to confirm | **PENDING** — verify managed Postgres & private storage reside in India (`ap-south-1`) before real patient PHI |
| **Terms, Refund, Cancellation & Shipping Policies** | Public pages exist (`/legal/terms`, `/legal/privacy`, `/legal/medical-disclaimer`) | **APPROVAL REQUIRED** (replace `[TO BE PROVIDED]` terms with counsel & accountant approved text) |
| **GST Rates, HSN Codes & Invoicing** | Integer paise calculation, HSN/GST fields, printable receipt PDF | **APPROVAL REQUIRED** (accountant sign-off per formulation) |
| **Grievance Redressal & Support Contact** | `/committees` ticket tracking + `/contact` | **APPROVAL REQUIRED** (publish verified officer names, phone & email) |
