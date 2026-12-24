# Entity-Relationship Diagram & Data Model
## PAMCH Platform — PostgreSQL + Prisma Schema

All primary keys are **UUID (`@id @default(uuid())`)**. All timestamps are stored in **UTC** and displayed in **IST (`Asia/Kolkata`)**. All monetary values are stored in **integer paise** (`INR`, e.g., ₹150.00 = `15000`). Soft deletes (`deletedAt`) are applied only where legally appropriate; `AuditLog`, `InventoryMovement`, `Payment`, and `Prescription` records are immutable / append-only.

```mermaid
erDiagram
    User ||--o{ UserRole : has
    Role ||--o{ UserRole : grants
    Role ||--o{ RolePermission : contains
    Permission ||--o{ RolePermission : mapped
    User ||--o{ Session : owns
    Session ||--o{ RefreshToken : rotates
    User ||--o{ Consent : records
    User ||--o{ AuditLog : acts
    User ||--o| PatientProfile : profile
    User ||--o| DoctorProfile : profile
    User ||--o| StaffProfile : profile
    User ||--o| StudentProfile : profile

    PatientProfile ||--o{ FamilyMember : manages
    PatientProfile ||--o{ Appointment : books
    PatientProfile ||--o{ Consultation : attends
    PatientProfile ||--o{ Order : places
    PatientProfile ||--o{ Cart : owns

    Department ||--o{ DoctorProfile : assigns
    Department ||--o{ StaffProfile : assigns
    Department ||--o{ Slot : offers
    Department ||--o{ Course : teaches

    DoctorProfile ||--o{ Slot : hosts
    DoctorProfile ||--o{ Appointment : sees
    DoctorProfile ||--o{ Consultation : conducts
    DoctorProfile ||--o{ Prescription : signs

    Slot ||--o| Appointment : filled
    Appointment ||--o| Consultation : starts
    Consultation ||--o{ ClinicalNote : documents
    Consultation ||--o| Prescription : issues
    Prescription ||--o{ PrescriptionItem : lists

    Category ||--o{ Product : groups
    Product ||--o{ Batch : stocks
    Batch ||--o{ InventoryMovement : ledger
    Product ||--o{ CartItem : in
    Cart ||--o{ CartItem : holds
    Order ||--o{ OrderItem : contains
    Order ||--o{ Payment : paid_by
    Order ||--o{ Refund : refunded_by
    Order ||--o{ Shipment : shipped_by
    OrderItem }o--|| Product : references
    OrderItem }o--o| Batch : fefo_alloc
    Prescription ||--o{ Order : fulfills
    Product ||--o{ AdverseEvent : reported_for

    StudentProfile ||--o{ Attendance : tracks
    StudentProfile ||--o{ Result : scores
    Course ||--o{ Attendance : for
    Course ||--o{ Result : for

    User ||--o{ Grievance : submits
    Page ||--o{ ContentRevision : versions
    Document ||--o{ ContentRevision : versions
```

## Core Entities Summary (Minimum Set + Compliance Extensions)

| Domain | Entities | Key Compliance & Design Notes |
|---|---|---|
| Identity & Access | `User`, `Role`, `Permission`, `UserRole`, `RolePermission`, `Session`, `RefreshToken`, `OtpChallenge`, `MfaRecoveryCode` | Argon2id password hash, TOTP secret encrypted at rest, rotating refresh token family with reuse detection, hashed 5m OTP |
| Privacy & Audit | `Consent`, `AuditLog`, `DataRequest` | Purpose-wise DPDP consent (`version`, `grantedAt`, `withdrawnAt`, `guardianUserId`), append-only `AuditLog` with IP/UA/resource/action/outcome |
| Profiles | `PatientProfile`, `FamilyMember`, `DoctorProfile`, `StaffProfile`, `StudentProfile` | Doctor has `registrationNo`, `qualification`, `isVerifiedByAdmin`; minors flagged `isMinor` with `guardianName` & consent reference |
| Academics & CMS | `Department`, `Course`, `Attendance`, `Result`, `Notice`, `Page`, `Document`, `ContentRevision`, `NcismDisclosure`, `AdmissionEnquiry`, `Committee` | Workflow `DRAFT`/`IN_REVIEW`/`PUBLISHED`/`ARCHIVED`, versioned dated PDFs for NCISM, bilingual `titleEn`/`titleHi` & `bodyEn`/`bodyHi` |
| Hospital & Teleconsult | `Slot`, `Appointment`, `Consultation`, `ClinicalNote`, `Prescription`, `PrescriptionItem` | Fee locked to `0` for teleconsultations; `emergencyTriaged`, `consentId`, encrypted `ClinicalNote` fields, tamper-evident `signatureHash` & `qrCodeToken` on `Prescription` |
| Pharmacy & Inventory | `Category`, `Product`, `Batch`, `InventoryMovement`, `Cart`, `CartItem`, `Order`, `OrderItem`, `Payment`, `Refund`, `Shipment`, `Coupon`, `PincodeServiceability`, `AdverseEvent` | `Product.requiresPrescription` defaults `true`, `isScheduleE1` blocks false; `copyApprovedByPharmacist`; immutable `InventoryMovement`; FEFO batch allocation; webhook idempotency key on `Payment` |
| Operations | `Grievance`, `Notification`, `NotificationTemplate`, `SiteSetting` | Ticket tracking IDs for committees; feature flags (`PHARMACY_STORE_LIVE`, `COD_ENABLED`, etc.); DLT SMS template IDs |

## Key Database Invariants
1. **Schedule E(1):** Application service and database check ensure `NOT (is_schedule_e1 = true AND requires_prescription = false)`.
2. **Free Consultation:** `Consultation.feePaise` defaults and is constrained to `0`.
3. **Append-Only Audit:** API exposes zero `PATCH`/`DELETE` routes on `AuditLog` or `InventoryMovement`.
4. **Prescription Reuse Protection:** `PrescriptionItem.dispensedQty <= PrescriptionItem.prescribedQty` enforced inside a serializable/atomic DB transaction.
5. **Payment Idempotency:** `Payment.webhookEventId` is `@unique` so duplicate Razorpay webhooks never double-fulfill or double-refund.
6. **Batch Expiry & Recall:** FEFO allocation filters `isRecalled = false`, `availableQty > 0`, `expiryDate > now()`, ordered by `expiryDate ASC`.
