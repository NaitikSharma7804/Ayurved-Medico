# Database Backup, Recovery & Reliability Runbook

## Current Production Database
- **Provider:** Prisma Postgres Free Plan (`prisma-postgres-aquamarine-car`)
- **Direct URL (migrations):** `DATABASE_URL`
- **Pooled URL (runtime serverless):** `DATABASE_URL_POOLED` (preferred automatically in `PrismaService`)
- **Reliability Hardening:** `PrismaService.withRetry()` provides bounded retries (max 2 retries, 200ms / 400ms backoff) on transient serverless disconnect errors (`P1001`, `P1002`, `P1008`, `P1017`, `ECONNRESET`, `ETIMEDOUT`) while failing immediately on schema/constraint errors (`P2002`). Verified by `apps/api/test/crypto-rotation.spec.ts`.

## Backup Procedure
1. **Manual snapshot before migrations or key rotation:**
   ```bash
   pg_dump "$DATABASE_URL" --format=custom --no-owner --file="pamch_backup_$(date +%Y%m%d_%H%M).dump"
   ```
2. Encrypt the dump offline before archiving (`gpg -c` or KMS-managed encrypted bucket). Never commit `.dump` files to Git.
3. For real patient operations, upgrade to a managed **India-region (`ap-south-1`)** PostgreSQL plan with daily automated encrypted backups and Point-in-Time Recovery (PITR).

## Restore Test Procedure (Staging Only — Never Overwrite Production)
1. Provision a blank isolated staging database (`STAGING_DATABASE_URL`).
2. Restore the dump:
   ```bash
   pg_restore --no-owner --dbname="$STAGING_DATABASE_URL" pamch_backup_YYYYMMDD_HHMM.dump
   ```
3. Verify row counts across `User`, `PatientProfile`, `Consultation`, `Prescription`, `Product`, `Batch`, `Order`, `AuditLog`.
4. Confirm encrypted fields decrypt cleanly using `APP_ENCRYPTION_KEY` (or `APP_ENCRYPTION_KEY_LEGACY` during rotation).

## Rollback Procedure
- **App rollback:** Use Vercel dashboard → **Deployments** → promote previous `READY` deployment.
- **Schema rollback:** Only add backward-compatible migrations (add columns nullable first). Restore from pre-migration dump if a destructive migration fails.
- **Key rotation rollback:** Restore previous `APP_ENCRYPTION_KEY` / `APP_ENCRYPTION_KEY_LEGACY` values in Vercel and redeploy (see `docs/SECURITY_KEY_ROTATION.md`).
