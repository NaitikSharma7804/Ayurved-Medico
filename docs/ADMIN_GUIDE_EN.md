# PAMCH Admin User Guide (English)

1. **Signing In:** Go to `/login` → select **Staff / Student** → enter invited email & password → complete **TOTP MFA** verification.
2. **Managing Pages & NCISM Disclosures:** Open CMS (`/admin/pages` API). All entries start in `DRAFT`, move to `IN_REVIEW`, and require explicit approval before `PUBLISHED`. Never upload Aadhaar numbers or patient identities.
3. **Verifying Doctors:** In Admin, verify the practitioner's state/NCISM registration number before toggling `isVerifiedByAdmin = true`. Unverified practitioners cannot consult or prescribe.
4. **Pharmacy Launch Switch:** Leave `PHARMACY_STORE_LIVE = false` until retail/manufacturing licences, GSTIN/HSN codes, and pharmacist-approved copy are entered.
5. **Pharmacist Workflow:** Review uploaded/linked prescriptions before dispatching. Schedule E(1) products cannot have `requiresPrescription` turned off. Rejecting a prepaid order automatically triggers a refund record.
6. **Audit Logs:** Super Admins can inspect the append-only audit log (`GET /api/v1/audit-logs`). Audit logs cannot be edited or deleted.
