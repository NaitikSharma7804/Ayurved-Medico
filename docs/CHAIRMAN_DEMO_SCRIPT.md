# Chairman Demonstration Script (10 Minutes)

**Environment:** Controlled Testing Mode (zero billing, simulated payments/shipments, watermarked test e-Rx)  
**Opening Disclaimer:** State clearly upfront: *"This demonstration runs in controlled testing mode using fictional test records and simulated payments/shipments. No real money is charged, no real SMS is sent, and no real prescriptions are issued."*

## Flow (Step-by-Step)
1. **Homepage (`/`):** (1 min)
   - Show Punjab Ayurved College’s Pharmacy branding, logo, EN/हिन्दी/ਪੰ language switcher, emergency `108/112` banner, and **₹0 Free Online Video Consultation** promise.
2. **Pharmacy Storefront (`/pharmacy`):** (2 min)
   - Highlight the **CONTROLLED TESTING MODE** banner, classical formulations, Hindi/English names, Schedule E(1) / Rx badges, and pincode check.
   - Open a product detail modal showing composition, directions, cautions, and HSN/GST.
3. **Patient Consultation Journey (`/free-consultation` → `/portal`):** (2.5 min)
   - Show emergency screening step (`108/112` hard stop), intake form, consent, and waiting room (camera preview, mic indicator, Low-Data mode, Call Stats).
   - Open Patient Portal (`/portal`) to show live consultation status, watermarked A4 e-Rx PDF, and **Order Prescribed Medicines →** button.
4. **Prescription-to-Order Flow (`/pharmacy?rx=<id>`):** (1.5 min)
   - Show the Match Review card (`MATCHED`, `OUT OF STOCK`, `AMBIGUOUS`, `UNAVAILABLE` — zero auto-substitution).
   - Add matched items to cart, show GST breakdown, and demonstrate the Razorpay Test Mode checkout simulator (coin burst + success receipt).
5. **Pharmacist Operations Desk (`/pharmacist`):** (2 min)
   - Walk through the 9 live KPI cards, **Order Verification & Fulfillment** (Approve Rx → Allocate FEFO Batch → Mark Packed → Mock Ship generating `MOCK-*`), **Medicines & Batches** (add batch, adjust stock, recall), **Expiry Alerts**, **Stock Ledger**, and **Inventory CSV Export**.
6. **Admin & Chairman Analytics (`/admin`):** (1 min)
   - Show **Chairman & Operations Overview** (`Today` / `7d` / `30d` / `90d`), 7-day consultations bar chart, **Export Orders CSV** (zero clinical PII), feature switches, and append-only audit logs.

## Closing Decisions Needed from Chairman
- Confirm official renewed pharmacy & manufacturing licence documents (supplied licence photo appears to end **7 January 2025**)
- Confirm verified doctor list, qualifications, and state registration numbers
- Confirm final GST/HSN rates, pricing, and courier partner before approving any paid services
