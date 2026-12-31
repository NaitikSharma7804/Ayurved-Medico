# Encryption Key Audit & Safe Rotation Plan

## Current Vercel Production Key Inventory (Keys Only — Zero Values Stored)
Inspected on **2026-12-31** via Vercel project `pamch-platform` (`prj_5ncS3Q7NzZPnj2TfaILQwFzoDtjM`):

| Environment Variable | Status on Production | Risk / Dependency |
|---|---|---|
| `JWT_ACCESS_SECRET` | **SET** (sensitive) | Active user sessions |
| `RTC_ENCRYPTION_KEY` | **SET** (sensitive) | Ephemeral WebRTC SDP snapshots (`RtcPeer`, `CallTestPeer`) |
| `APP_ENCRYPTION_KEY` | **MISSING** (uses legacy fallback) | Encrypts `Consultation` (`symptomsEnc`, `medicalHistoryEnc`, `allergiesEnc`, `currentMedicinesEnc`), `ClinicalNote`, `Prescription` (`diagnosisEnc`, `adviceEnc`), and `User.totpSecretEnc` |
| `PRESCRIPTION_SIGNING_SECRET` | **MISSING** (uses legacy fallback) | HMAC-SHA256 hash stored in `Prescription.signatureHash` (checked on QR verification) |
| `JWT_REFRESH_SECRET` | **MISSING** | Reserved (current refresh tokens use SHA-256 hashed opaque tokens in DB) |
| `CSRF_SECRET` | **MISSING** | Reserved (current CSRF uses random double-submit cookie `pamch_csrf`) |

> **DO NOT overwrite `APP_ENCRYPTION_KEY` or `PRESCRIPTION_SIGNING_SECRET` blindly** before completing the migration below — doing so would make previously encrypted records unreadable and invalidate existing QR verification hashes.

## Dual-Key Safety Support Added
- `CryptoService.decryptField()` in `apps/api/src/common/crypto.service.ts` now supports:
  - Primary key: `APP_ENCRYPTION_KEY`
  - Read-only fallback key: `APP_ENCRYPTION_KEY_LEGACY`
- In `NODE_ENV=production`, missing `APP_ENCRYPTION_KEY` or `PRESCRIPTION_SIGNING_SECRET` logs explicit `[SECURITY WARNING]` errors (never silently hidden).

## Safe Rotation & Rollback Procedure (Zero Data Loss)
1. **Take an encrypted PostgreSQL backup first** (`pg_dump` or Prisma Postgres snapshot) and verify restore onto a staging DB.
2. **Determine record counts** on production (`Consultation`, `ClinicalNote`, `Prescription`, `User` where `totpSecretEnc IS NOT NULL`).
3. **Generate strong 32-byte hex keys** offline:
   - `APP_ENCRYPTION_KEY` = 64 hex chars (`openssl rand -hex 32`)
   - `PRESCRIPTION_SIGNING_SECRET` = 48+ random URL-safe bytes
   - `JWT_REFRESH_SECRET` & `CSRF_SECRET` = 32+ random bytes each
4. **Set BOTH** in Vercel Environment Variables:
   - `APP_ENCRYPTION_KEY_LEGACY` = previous key value (currently the legacy fallback hex if records were created before rotation)
   - `APP_ENCRYPTION_KEY` = new 64-hex key
5. **Deploy** so new writes use the new key while existing reads remain readable via `APP_ENCRYPTION_KEY_LEGACY`.
6. **Run batch re-encryption** against every non-null encrypted column in a transaction (decrypt with legacy key, re-encrypt with new key, verify round-trip decrypt succeeds before commit).
7. **For `PRESCRIPTION_SIGNING_SECRET`:** Only rotate after either (a) confirming zero issued real prescriptions exist, or (b) adding a `signatureVersion` column so v1 QR tokens verify against `PRESCRIPTION_SIGNING_SECRET_LEGACY`.
8. **Remove `APP_ENCRYPTION_KEY_LEGACY`** only after verification confirms zero rows fail decryption with `APP_ENCRYPTION_KEY` alone.
9. **Rollback plan:** Restore the previous `APP_ENCRYPTION_KEY` / `APP_ENCRYPTION_KEY_LEGACY` values in Vercel and redeploy (or restore the verified `pg_dump` snapshot).
