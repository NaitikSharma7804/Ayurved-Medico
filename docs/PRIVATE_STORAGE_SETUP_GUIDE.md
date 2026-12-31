# Private Medical Document Storage Setup Guide

**Current Status:** No paid object storage bucket is enabled. Prescriptions & invoices render securely on-demand as printable A4 HTML/PDF documents from authenticated API responses.

## Mandatory Production Rules
- Use an **India-region private bucket** (AWS S3 `ap-south-1` Mumbai or Cloudflare R2 with regional controls).
- **Never** make buckets public and **never** store medical files in `apps/web/public/`.
- **Never** rely on serverless `/tmp` storage for permanent records.
- Enforce file type allowlist (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`), max size (e.g. `10 MB`), random UUID object keys, malware scanning, short-lived signed download URLs (e.g. 60–300 s), and append-only audit logs on every access.

## Planned Env Vars (When Approved)
```env
S3_REGION=ap-south-1
S3_BUCKET=pamch-medical-private
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
```
