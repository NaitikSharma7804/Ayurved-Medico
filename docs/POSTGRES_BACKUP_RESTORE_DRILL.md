# Synthetic PostgreSQL Backup & Restore Drill Evidence

**Executed:** 2026-12-31 against local isolated PostgreSQL 16.16 (`ayurvedmedico-postgres-1`).  
**Source DB:** `pamch_e2e` (populated by real `prisma migrate deploy` + `seed.ts` + 36-check `scripts/e2e-full-stack.cjs`)  
**Target DB:** `pamch_restore_drill` (fresh empty database)  
**Dump Size:** `121.3K` (`pg_dump -Fc`), restored cleanly via `pg_restore --no-owner`, temp dump deleted immediately.

## Row-Count & Integrity Verification (17/17 Exact Match)

| Table | Source (`pamch_e2e`) | Restored (`pamch_restore_drill`) | Match |
|---|---:|---:|:---:|
| `AuditLog` | 22 | 22 | `PASS` |
| `Batch` | 10 | 10 | `PASS` |
| `ClinicalNote` | 1 | 1 | `PASS` |
| `Consultation` | 1 | 1 | `PASS` |
| `DoctorProfile` | 1 | 1 | `PASS` |
| `Grievance` | 1 | 1 | `PASS` |
| `InventoryMovement` | 13 | 13 | `PASS` |
| `Notification` | 3 | 3 | `PASS` |
| `Order` | 2 | 2 | `PASS` |
| `OrderItem` | 2 | 2 | `PASS` |
| `PatientProfile` | 2 | 2 | `PASS` |
| `Payment` | 1 | 1 | `PASS` |
| `Prescription` | 1 | 1 | `PASS` |
| `PrescriptionItem` | 1 | 1 | `PASS` |
| `Product` | 10 | 10 | `PASS` |
| `Shipment` | 1 | 1 | `PASS` |
| `User` | 5 | 5 | `PASS` |

## Additional Reconciliation Checks
- Total unexpired `Batch.availableQty`: **`898`** (source) === **`898`** (restored) — **`PASS`**
- Orphaned `OrderItem` → `Order` FK refs: **`0`** === **`0`** — **`PASS`**
- Orphaned `PrescriptionItem` → `Prescription` FK refs: **`0`** === **`0`** — **`PASS`**
- Encrypted `ClinicalNote.assessmentEnc` confirmed stored as ciphertext (plaintext diagnosis absent) — **`PASS`**

> Note: This verifies our schema, migrations, and `pg_dump`/`pg_restore` procedure on **synthetic data**. Perform a separate owner-approved backup of the hosted Prisma Postgres database before rotating live encryption keys.
