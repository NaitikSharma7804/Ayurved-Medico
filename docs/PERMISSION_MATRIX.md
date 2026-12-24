# Permission Matrix (RBAC + Ownership)
## PAMCH Platform — Deny by Default

Every endpoint in `apps/api` is protected globally by `JwtOrCookieAuthGuard` and `RolesGuard` unless explicitly decorated with `@Public()`. Ownership checks run inside service methods using the authenticated `user.id` and role profile IDs—never trusting client-supplied IDs alone.

**Legend:**
- `✅` Allowed (full scope)
- `🔒` Allowed for **own / assigned records only** (verified server-side)
- `📖` Read-only
- `❌` Denied (`403 Forbidden` or `401 Unauthorized`)
- `🧾` Every view/change writes to append-only `AuditLog`

| Capability / Endpoint Group | Guest | Patient | Student | Faculty | Doctor | Pharmacist | Receptionist | Store Mgr | Content Editor | College Admin | Super Admin |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Public website, notices, NCISM disclosures | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 |
| Submit admission enquiry / grievance | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Track grievance ticket (non-PII status) | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 |
| Own profile, sessions, logout-all | ❌ | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 |
| DPDP consent, data export, account deletion | ❌ | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 | 🔒 |
| Manage family members | ❌ | 🔒 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Browse OPD/free consultation slots | 📖 | 📖 | 📖 | 📖 | 📖 | ❌ | 📖 | ❌ | ❌ | 📖 | 📖 |
| Book OPD appointment | ❌ | 🔒 | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ | ✅ |
| Manage appointment queue status | ❌ | ❌ | ❌ | ❌ | 🔒 | ❌ | ✅ | ❌ | ❌ | ✅ | ✅ |
| Free consultation intake & chat/video | ❌ | 🔒 🧾 | ❌ | ❌ | 🔒 🧾 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Clinical notes (read/write) | ❌ | 📖 🔒 🧾 | ❌ | ❌ | 🔒 🧾 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Issue signed e-Prescription | ❌ | ❌ | ❌ | ❌ | 🔒 🧾 (verified) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| View prescription | ❌ | 🔒 🧾 | ❌ | ❌ | 🔒 🧾 | ✅ (pending/order) 🧾 | ❌ | ❌ | ❌ | ❌ | ❌ |
| Public QR prescription authenticity check | 📖 (non-PII) | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 |
| Browse pharmacy catalogue | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 | 📖 |
| Cart & place pharmacy order | ❌ | 🔒 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Verify Rx / dispense / copy approval / recall | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ 🧾 | ❌ | ❌ | ❌ | ❌ | ✅ 🧾 |
| Toggle `requiresPrescription` (non-E(1)) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ 🧾 | ❌ | ❌ | ❌ | ❌ | ✅ 🧾 |
| Disable `requiresPrescription` on Schedule E(1) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Products (draft/edit), orders, shipping, refunds | ❌ | ❌ | ❌ | ❌ | ❌ | 📖 | ❌ | ✅ 🧾 | ❌ | ❌ | ✅ 🧾 |
| Submit Adverse Event (ADR) report | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | ✅ |
| View/triage ADR reports | ❌ | ❌ | ❌ | ❌ | 📖 | ✅ 🧾 | ❌ | ❌ | ❌ | ❌ | ✅ 🧾 |
| Student dashboard (attendance/timetable/results) | ❌ | ❌ | 🔒 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 📖 | 📖 |
| Faculty dashboard, mark attendance, upload material | ❌ | ❌ | ❌ | 🔒 | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| CMS pages, notices, NCISM disclosures (draft/review/publish) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ 🧾 | ✅ 🧾 | ✅ 🧾 |
| Manage students, faculty, courses, admissions | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ 🧾 | ✅ 🧾 |
| Manage grievances & SLA | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ 🧾 | ✅ 🧾 |
| Verify Doctor registration licence | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ 🧾 | ✅ 🧾 |
| Manage users, roles, feature switches | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ 🧾 |
| Read append-only AuditLog | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

## Mandatory Security Rules
1. **No IDOR:** Requests to `/consultations/:id`, `/prescriptions/:id`, `/orders/:id`, `/appointments/:id`, `/portal/student/:id` compare the record owner/assigned doctor against `req.user`. Changing an ID returns `403 Forbidden` (never data leak) and logs security event.
2. **Unverified Doctors Blocked:** A user with role `DOCTOR` whose `DoctorProfile.isVerifiedByAdmin === false` cannot join consultations or issue prescriptions.
3. **Students Never Consult:** Role `STUDENT` is explicitly blocked from consultation execution and prescription routes.
4. **Receptionists & Store Managers:** Explicitly blocked from `ClinicalNote` and `Consultation` clinical fields even when handling appointments or orders.
5. **Automated Enforcement Tests:** `apps/api/test/rbac.e2e-spec.ts` asserts every role against every protected endpoint, including cross-user IDOR attempts.
