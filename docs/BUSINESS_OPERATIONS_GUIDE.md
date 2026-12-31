# Business Operations Guide — PAMCH Online Consultation & Pharmacy

## 1. Daily Operating Workflow
1. **Free Teleconsultation (₹0 Fee):**
   - Patients register via mobile OTP (no password needed), complete emergency screening (`108/112` redirect if red-flag symptoms), submit health intake, and wait in the queue.
   - Verified registered practitioners claim and conduct the video consultation (calls are **never** recorded by default), record encrypted clinical notes, and issue a signed QR e-prescription.
   - Purchasing medicines is **never** a condition of the free consultation.
2. **Prescription-Linked & Direct Pharmacy Orders:**
   - Patients can link an e-prescription via `/pharmacy?rx=<id>` or browse approved catalogue products.
   - `PENDING_RX_REVIEW` orders wait for a registered `PHARMACIST` in `/pharmacist`.
   - Rejected prepaid prescriptions automatically initiate a refund.
3. **Packing, FEFO & Dispatch:**
   - Warehouse/pharmacist allocates unexpired, non-recalled batches using First-Expiry-First-Out (FEFO).
   - Print the **Packing Slip** and **Receipt**, verify physical batch numbers & expiry dates, pack, and dispatch.
   - *Note: Currently running with `MockShippingProvider` (`MOCK-*` tracking) until real courier integration is approved.*
4. **Cancellations, Returns & Adverse Reactions:**
   - Unshipped orders can be cancelled by the owning patient or staff; allocated batch stock is restored automatically and refunds are initiated for captured payments.
   - Monitor the **ADR Reports** tab in `/pharmacist` daily; escalate `MODERATE`/`SEVERE` reports to the Medical Superintendent.

## 2. Weekly & Monthly Review (`/admin` & `/pharmacist`)
- Export **Orders CSV** (`Today`/`7d`/`30d`/`90d`) from `/admin` for accountant reconciliation (excludes clinical notes & health data).
- Export **Inventory CSV** from `/pharmacist` for physical stock audits.
- Review **Alerts** (batches expiring within 90 days and low-stock SKUs) and initiate quarantines or recalls promptly.
- Keep `SIMULATED_TEST` records strictly separated from live financial reporting.

## 3. Escalation Contacts (`[TO BE PROVIDED]` by College)
- **Medical Superintendent:** `[TO BE PROVIDED]`
- **Chief Pharmacist:** `[TO BE PROVIDED]`
- **Grievance Officer (DPDP Act):** `[TO BE PROVIDED]`
- **Technical Support / DevOps:** `[TO BE PROVIDED]`
- **National Emergency:** `108` (Ambulance) / `112` (Emergency)
