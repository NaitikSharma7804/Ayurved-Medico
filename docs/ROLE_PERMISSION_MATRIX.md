# Role Permission Matrix (Enforced API-Side, Deny by Default)

| Resource / Action | Guest | Patient | Doctor | Pharmacist | Store Mgr | College Admin | Super Admin |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| Public website, `/pharmacy` browse, QR verify (no PII) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `/support` submit & public `track/:ticketNo` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `/notifications` (own only) | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `/consultations` intake & own room | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `/consultations` queue, claim, notes, prescribe | ❌ | ❌ | ✅ (verified) | ❌ | ❌ | ❌ | ❌ |
| `/prescriptions/:id/order-preview` (own Rx only) | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `/orders` create & cancel own | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `/orders` list all, update status, allocate FEFO, mock ship | ❌ | ❌ | ❌ | ✅ | ✅ | ❌ | ✅ |
| `/orders/:id/verify-rx` & `/products/:id/pharmacist-review` | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ |
| `/pharmacy/dashboard-stats`, `/inventory`, `/batches/:id/adjust` | ❌ | ❌ | ❌ | ✅ | ✅ | ❌ | ✅ |
| `/pharmacy/batches/:id/recall` | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ |
| `/admin/analytics`, `/admin/reports/orders.csv` (aggregate only) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| `/admin/settings`, `/admin/users/:id/roles`, `/audit-logs` | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

> All ownership checks (`patientId`, `doctorId`, `userId`) are enforced in NestJS services and verified by `rbac-auth.spec.ts`, `phase3-workflows.spec.ts`, and `notifications-analytics.spec.ts`.
