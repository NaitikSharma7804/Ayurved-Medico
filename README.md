# PAMCH Platform — College, Hospital, Ayurvedic Pharmacy & Free Consultation

Production-oriented Turborepo + pnpm monorepo for **Punjab Ayurved Medical College and Hospital (PAMCH)**, Hanumangarh Road, Morjandkhari, Tehsil Sadulshahar, District Sri Ganganagar, Rajasthan 335037 (Est. 2008).

> **Integrity & Safety Notice:** No college facts, faculty details, approvals, statistics, fees, prices, testimonials, or medical cure claims have been invented. Pending real-world details are marked `[TO BE PROVIDED]` and tracked in [`docs/CONTENT_NEEDED.md`](./docs/CONTENT_NEEDED.md).

## Monorepo Layout
- `apps/api` — NestJS REST API (`/api/v1`, Swagger `/api/docs`), Prisma + PostgreSQL 16, Argon2id, TOTP MFA, rotating refresh tokens with reuse detection, AES-256-GCM clinical encryption, append-only `AuditLog`, free ASU teleconsultation, pharmacy store (launch switch OFF by default), RBAC & ownership enforcement
- `apps/web` — Next.js 15 (App Router), TypeScript strict, Tailwind CSS, calm Ayurveda design system (deep green `#174030`, warm cream `#FAF6EE`, restrained saffron `#C87A28`), EN/HI (PA ready)
- `apps/mobile` — Expo React Native app sharing `/api/v1` and `@pamch/*` packages (OTP login, SecureStore, consultation, prescriptions, orders, in-app account deletion)
- `packages/` — `shared-types`, `schemas` (Zod), `design-tokens`, `i18n`, `api-client`
- `docs/` — PRD, Architecture, ER Diagram, OpenAPI 3.1, Permission Matrix, Threat Model, Task Plan, Compliance Matrix, Content Needed, Runbook, Security Checklist, Admin Guides (EN/HI)

## Quick Start
```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm run db:generate
pnpm run db:migrate
pnpm run db:seed
pnpm run dev
```

## Verification Commands
```bash
pnpm run lint
pnpm run typecheck
pnpm run test
pnpm run build
```

## Key Safety Defaults
- `PHARMACY_STORE_LIVE = false` (ordering blocked until licences verified)
- `Product.requiresPrescription = true` default; `isScheduleE1` cannot be disabled
- `Consultation.feePaise = 0` (free consultation, zero payment step)
- `Consultation.recordingEnabled = false` (calls never recorded by default)
- Emergency symptom flags stop intake immediately and show **108 / 112**
