# System Architecture
## PAMCH Platform — Monorepo & Deployment Architecture

## 1. High-Level Component Architecture

```mermaid
flowchart TD
    subgraph Clients["Clients"]
        Web["Next.js Web App (apps/web)\nApp Router, Tailwind, EN/HI"]
        Mobile["Expo React Native (apps/mobile)\niOS & Android (Phase 7)"]
    end

    subgraph Edge["Edge & Security (India Region)"]
        CDN["CDN + WAF + TLS 1.3\nHSTS / CSP / Rate Limiting"]
    end

    subgraph Backend["Backend Services (India Region)"]
        API["NestJS REST API (apps/api)\n/api/v1 + OpenAPI 3.1\nRBAC + Ownership + Audit Interceptor"]
        Worker["BullMQ Background Worker\nNotifications, Reconciliation, Expiry Alerts,\nPDF Generation, Malware Scan"]
    end

    subgraph Data["Data Layer (Encrypted at Rest)"]
        PG[("PostgreSQL 16\nPrisma ORM + Migrations\nField-Level AES-256-GCM")]
        Redis[("Redis 7\nCache, OTP, Rate Limits,\nRefresh Reuse, BullMQ")]
        S3[("S3-Compatible Storage (India)\nPrivate Bucket + Short-Lived Signed URLs")]
    end

    subgraph External["External Adapters (Sandbox until Launch)"]
        Pay["Razorpay\nPayments & Refunds"]
        Courier["Courier Aggregator\ne.g. Shiprocket"]
        Comms["SMS (DLT) / Email / WhatsApp"]
        Video["LiveKit WebRTC\nNo Recording by Default"]
    end

    Web --> CDN
    Mobile --> CDN
    CDN --> API
    API --> PG
    API --> Redis
    API --> S3
    API --> Worker
    Worker --> PG
    Worker --> Redis
    Worker --> S3
    Worker --> Comms
    Worker --> Pay
    API --> Pay
    API --> Courier
    API --> Video
```

## 2. Monorepo Structure (Turborepo + pnpm)

```text
pamch-platform/
├── apps/
│   ├── web/                # Next.js 15 (App Router), TypeScript strict, Tailwind CSS
│   ├── api/                # NestJS 10 REST API (/api/v1), Prisma, BullMQ, OpenAPI
│   └── mobile/             # Expo React Native app (Phase 7)
├── packages/
│   ├── shared-types/       # Shared enums, DTO types, role definitions, API contracts
│   ├── schemas/            # Shared Zod validation schemas (auth, intake, pharmacy, cms)
│   ├── api-client/         # Typed fetch client (cookie/CSRF for web, bearer for mobile)
│   ├── design-tokens/      # Ayurveda palette, typography, spacing, Tailwind preset
│   └── i18n/               # EN / HI / PA dictionaries and formatters (IST, INR paise)
├── docker/                 # Dockerfiles & docker-compose (dev/staging/prod templates)
├── docs/                   # PRD, architecture, ER, OpenAPI, RBAC, threat model, compliance
├── scripts/                # Backup/restore scripts, verification helpers
└── .github/workflows/      # CI/CD: lint, typecheck, unit/integration/RBAC tests, build
```

## 3. Authentication & Token Rotation Flow

```mermaid
sequenceDiagram
    participant C as Client (Web / Mobile)
    participant A as NestJS API (/api/v1/auth)
    participant R as Redis
    participant D as PostgreSQL

    C->>A: POST /auth/otp/request {phone}
    A->>R: Check per-IP & per-phone rate limit + cooldown
    A->>D: Store SHA-256 hashed OTP (5m TTL, max 5 attempts)
    A-->>C: 202 Accepted (SMS adapter sends DLT OTP)

    C->>A: POST /auth/otp/verify {phone, code}
    A->>D: Verify hashed OTP & attempt count
    A->>D: Create Session + RefreshToken family (hashed)
    A-->>C: Web: HttpOnly Secure SameSite=Lax cookies + CSRF token<br/>Mobile: accessToken (15m) + refreshToken (14d)

    C->>A: POST /auth/refresh
    A->>D: Lookup token hash in Session family
    alt Token already rotated (REUSE DETECTED)
        A->>D: Revoke ENTIRE Session family + write AuditLog
        A-->>C: 401 Unauthorized (Force re-login)
    else Valid active token
        A->>D: Mark old rotated, issue new RefreshToken + AccessToken
        A-->>C: 200 OK (rotated tokens)
    end
```

## 4. Free Teleconsultation Flow (ASU Telemedicine Guidelines 2020)

```mermaid
flowchart LR
    A["Patient Login\n(No Anonymous)"] --> B["Explicit Purpose Consent\n+ Minor Guardian Check"]
    B --> C["Intake Form\n(Symptoms, Allergies,\nMeds, Pregnancy)"]
    C --> D{"Emergency\nSymptoms?"}
    D -- Yes --> E["STOP FLOW\nCall 108 / 112 Immediately"]
    D -- No --> F["Select Free Slot\n(Fee = ₹0) / Join Queue"]
    F --> G["Verified Doctor\nReviews Intake + Consent"]
    G --> H{"Appropriate for\nTeleconsult?"}
    H -- No --> I["Decline & Recommend\nIn-Person OPD Visit"]
    H -- Yes --> J["Chat / Audio / Video\n(LiveKit, No Recording)"]
    J --> K["Encrypted Clinical Note\n+ AuditLog Entry"]
    K --> L["Signed Tamper-Evident\ne-Prescription PDF + QR"]
```

## 5. Pharmacy Order, Pharmacist Gate & Payment Webhook Flow

```mermaid
flowchart TD
    A["Cart (Schedule E(1) or Rx item)"] --> B{"PHARMACY_STORE_LIVE?"}
    B -- No --> C["Blocked: Store Pre-Launch\nLicences Pending"]
    B -- Yes --> D["Upload Rx or Link e-Prescription"]
    D --> E["Order Status: PENDING_RX_REVIEW"]
    E --> F{"Pharmacist Verification\n& Remaining Qty Check"}
    F -- Reject --> G["Status: RX_REJECTED\nAuto-Refund if Prepaid"]
    F -- Approve --> H["Razorpay Order Creation\n(or COD if enabled)"]
    H --> I["Idempotent Webhook\nHMAC-SHA256 Verified"]
    I --> J["FEFO Batch Allocation\n(Earliest Unexpired Batch)"]
    J --> K["Pack & Ship Adapter\n(Shiprocket)"]
    K --> L["Delivered + GST Invoice\n(Accountant HSN/Rates)"]
```

## 6. Key Architectural Decisions
| Decision | Choice | Rationale |
|---|---|---|
| Business Logic Location | Strictly in `apps/api` | Ensures Web and Expo Mobile share identical RBAC, validation, and compliance rules |
| Money Representation | Integer paise (`Int`) | Eliminates floating-point rounding bugs |
| Timestamps | UTC in DB, IST (`Asia/Kolkata`) in UI | Standard timezone safety across servers & Indian users |
| Clinical Encryption | AES-256-GCM envelope field encryption | Protects symptoms, diagnoses, notes, and allergies at rest beyond disk encryption |
| Audit Trail | Append-only `AuditLog` table (no update/delete API) | Tracks every read & write of medical records and privileged actions |
| File Storage | Private S3-compatible bucket + short-lived signed URLs | Prevents public leaks of prescriptions & patient uploads |
| Default Safe State | `requiresPrescription = true`, `PHARMACY_STORE_LIVE = false`, call recording `false` | Fail-closed compliance until human verification |
| Pinned Stack | Node 24 LTS-track / NestJS 10 / Next.js 15 / Prisma 6 / Expo 52 / PostgreSQL 16 / Redis 7 | Stable, typed, widely supported ecosystem |

> **Local Sandbox Note:** When running without external credentials (Razorpay, Shiprocket, LiveKit, S3, DLT SMS), `apps/api` uses strictly flagged local/sandbox adapter implementations that keep real interfaces intact and log zero PII. Production startup validates required secrets and fails closed if missing.
