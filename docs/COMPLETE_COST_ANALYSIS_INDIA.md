# Complete Cost Analysis (India — INR)

> **Current Testing Cost:** **₹0 / month** (strictly within free plans — zero billing enabled anywhere).  
> **Commercial-Use Warning:** Vercel **Hobby** plan is for non-commercial personal use only; moving to real commercial patient/pharmacy operations requires upgrading to Vercel Pro (or self-hosted India VPS) + paid Postgres/storage/SMS/TURN plans.

## Assumptions (Per Consult / Order)
- Average video consultation duration: **10 min** (~60–120 MB two-way at adaptive quality; ~35% needing TURN relay → ~30 MB relayed/consult average).
- Average OTPs: **1.5 SMS/patient** (DLT-registered).
- Average order value (AOV): **₹450** (illustrative assumption — replace with real AOV).
- Payment gateway fee: **~2% + GST** (Razorpay standard domestic UPI/cards vary; confirm current merchant pricing at https://razorpay.com/pricing/).
- Shipping cost: **₹45–₹90/parcel** depending on weight & slab (confirm at https://www.shiprocket.in/pricing/).
- Official provider pricing links (verify latest tariffs before approving spend):
  - Vercel: https://vercel.com/pricing
  - Firebase Auth: https://firebase.google.com/pricing
  - Metered TURN: https://www.metered.ca/tools/openrelay/
  - Prisma / Neon / Supabase Postgres: https://neon.tech/pricing
  - Cloudflare R2 / AWS S3 Mumbai: https://aws.amazon.com/s3/pricing/

## Monthly Operating Cost Estimates (Illustrative Ranges in INR)

| Item | Scenario A<br>10/day (300/mo) | Scenario B<br>50/day (1,500/mo) | Scenario C<br>100/day (3,000/mo) | Scenario D<br>500/day (15,000/mo) | Scenario E<br>1,000/day (30,000/mo) |
|---|---:|---:|---:|---:|---:|
| Hosting (Vercel Pro / VPS India) | ₹1,700–₹2,000 | ₹1,700–₹3,500 | ₹3,500–₹6,000 | ₹8,000–₹18,000 | ₹15,000–₹35,000 |
| PostgreSQL + Automated Backups | ₹0–₹1,600 | ₹1,600–₹3,000 | ₹3,000–₹6,000 | ₹8,000–₹16,000 | ₹18,000–₹35,000 |
| Object Storage (Private Rx / Reports) | ₹0–₹200 | ₹200–₹500 | ₹500–₹1,200 | ₹1,500–₹4,000 | ₹3,000–₹8,000 |
| TURN Video Relay (Metered / Self-hosted) | ₹0–₹500 | ₹500–₹2,000 | ₹2,000–₹4,500 | ₹8,000–₹20,000 | ₹16,000–₹40,000 |
| OTP SMS (DLT India ~₹0.15–₹0.25/SMS) | ₹70–₹120 | ₹350–₹600 | ₹700–₹1,200 | ₹3,500–₹6,000 | ₹7,000–₹12,000 |
| Transactional Email / WhatsApp (Optional) | ₹0–₹500 | ₹500–₹1,500 | ₹1,000–₹3,000 | ₹4,000–₹10,000 | ₹8,000–₹20,000 |
| **Fixed/Usage Infra Subtotal** | **₹1,770–₹4,920** | **₹4,850–₹11,100** | **₹10,700–₹21,900** | **₹33,000–₹74,000** | **₹67,000–₹1,50,000** |
| Razorpay Fees (~2% on ₹450 AOV) | ~₹2,700 | ~₹13,500 | ~₹27,000 | ~₹1,35,000 | ~₹2,70,000 |
| Courier Shipping (~₹55 avg/order) | ~₹16,500 | ~₹82,500 | ~₹1,65,000 | ~₹8,25,000 | ~₹16,50,000 |

## One-Time Setup Expenses (When Going Live)
- Custom Domain (`.in` / `.com`): ~₹600–₹1,200/year (confirm ownership of `www.pamch.in` first)
- India DLT Principal Entity Registration: ~₹5,900 (one-time/annual depending on operator)
- Google Play Developer Account (optional mobile launch): USD 25 (~₹2,100 one-time)
- Apple Developer Program (optional iOS launch): USD 99/year (~₹8,300/year)
- Legal / Clinical / VAPT Sign-off: Quote-based
