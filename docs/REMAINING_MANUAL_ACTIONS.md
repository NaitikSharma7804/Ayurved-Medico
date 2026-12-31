# Remaining Manual Actions (Cannot Be Automated)

Only tasks requiring **external credentials, billing approval, physical hardware, or professional sign-off** are listed here.

| # | Requirement | Why Required | Owner | Where to Obtain | Cost? | Blocks Public Launch? |
|---|---|---|---|---|---|---|
| 1 | Current renewed pharmacy & manufacturing licence certificate | Supplied licence photo appears to end **7 January 2025** | Management / Pharmacist | State AYUSH / Licensing Authority | Govt renewal fee | **YES** |
| 2 | Verified doctor roster (names, degrees, state registration nos) | ASU Telemedicine Guidelines (2020) mandate verified practitioners | College Admin | Hospital HR / State Board | No | **YES** |
| 3 | Set missing Vercel production secrets (`APP_ENCRYPTION_KEY`, `PRESCRIPTION_SIGNING_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET`) | Removes fallback warnings; secures encrypted clinical notes & Rx HMAC | DevOps / Super Admin | Generate locally (`crypto.randomBytes(32)`) after verified DB backup (`SECURITY_KEY_ROTATION.md`) | No | **YES** |
| 4 | Verified DB backup & isolated restore drill | Prevents irreversible data loss before key rotation / launch | DevOps | Prisma Postgres console / `pg_dump` | Free tier / paid PITR | **YES** |
| 5 | Physical multi-device WebRTC tests (`PHYSICAL_DEVICE_TEST_CHECKLIST.md`) | Synthetic media cannot validate real Android/iPhone camera, mic, speaker & Jio/Airtel handoff | QA / Staff | Real laptops, Android & iPhone devices | No | **YES** |
| 6 | Live Razorpay KYC & keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) | Required to collect real online payments | Finance / Management | https://dashboard.razorpay.com | ~2% fee/txn | **YES** (for online pay) |
| 7 | Shiprocket account & live courier adapter credentials | Required for real AWB, pickup & tracking | Operations | https://app.shiprocket.in | Per-shipment fee | **YES** (for auto shipping) |
| 8 | India DLT registration + real SMS provider (disable Firebase test-only mode) | Sends real `+91` OTPs legally in India | Management / Admin | Jio/Airtel/Vilpower DLT portal + SMS provider | ~₹5,900 + per-SMS | **YES** |
| 9 | Private India-region object storage (S3 Mumbai / Cloudflare R2) | Permanent private storage for uploaded medical reports & PDFs | DevOps | AWS S3 (`ap-south-1`) or R2 | Pay-as-you-go | **YES** (for file uploads) |
| 10 | Commercial hosting upgrade (Vercel Hobby forbids commercial use) | Compliance with provider Terms of Service | Management | Vercel Pro or India VPS | ~₹1,700+/mo | **YES** |
| 11 | Legal, DPDP Act 2023, Drugs & Magic Remedies Act, GST/HSN & clinical sign-off | Compliance cannot be self-certified by software | Legal, Doctor, Pharmacist, Accountant | Professional advisors | Quote-based | **YES** |
| 12 | Native Hindi & Punjabi (Gurmukhi) clinical/legal translation review | Avoids altering clinical meaning for rural patients | Medical Staff | Internal bilingual clinicians | No | **YES** |
| 13 | Staff TOTP MFA enrollment & recovery test (`REQUIRE_STAFF_MFA=true`) | Protects doctor, pharmacist & admin logins without lockout | All Staff + Admin | Authenticator app via `/login` | No | **YES** |
| 14 | Confirm ownership of `www.pamch.in` & DNS config | Production domain routing | Management | Domain registrar | Renewal fee | Recommended |
| 15 | Google Play / Apple App Store accounts (if publishing Expo mobile app) | Mobile store distribution | Management | Play Console / Apple Developer | USD 25 / USD 99 yr | Optional (Web PWA works) |
