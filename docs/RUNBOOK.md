# Deployment, Rollback, Backup & Incident Runbook (`RUNBOOK.md`)

## 1. Environments (India Region Hosting)
- **Local Dev:** `docker compose up -d`, `.env` copied from `.env.example` (sandbox keys only).
- **Staging:** Isolated DB/Redis/S3 (`ap-south-1`), Razorpay Test Mode, `PHARMACY_STORE_LIVE=false`.
- **Production:** Managed PostgreSQL 16 with PITR & daily encrypted backups, Redis 7, private India-region S3 bucket, CDN + WAF, secrets injected via secret manager.

## 2. Deployment Checklist
1. Verify CI green (`lint`, `typecheck`, `test`, `build`).
2. Confirm DB migrations reviewed (backward-compatible).
3. Run `pnpm --filter @pamch/api prisma migrate deploy`.
4. Deploy API container, verify `GET /api/v1/health` returns `status: "ok"`.
5. Deploy Web container, smoke-check `/`, `/free-consultation`, `/ncism`, `/pharmacy`.
6. Keep `PHARMACY_STORE_LIVE=false` until pharmacy licences & HSN/GST rates are signed off.

## 3. Rollback Procedure
1. Route CDN/load balancer traffic back to the previous immutable container tag.
2. Restore DB from PITR snapshot ONLY if a destructive migration occurred.
3. Re-verify `GET /api/v1/health` and inspect `AuditLog` for anomalies.

## 4. Daily Encrypted Backup & Restore Proof Procedure
```bash
# Daily encrypted dump (run via cron in production inside India region)
pg_dump "$DATABASE_URL" | gpg --symmetric --cipher-algo AES256 -o "pamch_$(date +%Y%m%d).sql.gpg"

# Restore drill into isolated scratch database
gpg --decrypt pamch_YYYYMMDD.sql.gpg | psql "$SCRATCH_DATABASE_URL"
psql "$SCRATCH_DATABASE_URL" -c "SELECT count(*) FROM \"AuditLog\";"
```
Record drill timestamp, restored row counts, and engineer sign-off below after staging provisioning:
- Latest Restore Drill: `[TO BE EXECUTED ON STAGING PROVISIONING]`

## 5. Security Incident / DPDP Breach Procedure
1. Immediately revoke compromised sessions (`logout-all` / rotate JWT secrets) and rotate affected API keys.
2. Preserve append-only `AuditLog` records for forensic analysis.
3. Notify PAMCH Leadership & Data Protection Officer (`[TO BE PROVIDED]`).
4. Follow statutory DPDP Board / CERT-In breach notification timelines with legal counsel.
