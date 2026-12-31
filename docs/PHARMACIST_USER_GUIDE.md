# Pharmacist User Guide

## Roles & Safety Rules
- **Prescription gating:** `requiresPrescription` defaults to `true`. **Schedule E(1)** products can **never** be switched off.
- **No cure/guarantee claims:** Product copy is automatically screened against prohibited Drugs & Magic Remedies Act phrases and requires pharmacist approval before publishing.
- **Batch integrity:** Expired and recalled batches are excluded automatically; First-Expiry-First-Out (FEFO) allocation prevents selling expired stock or negative inventory.

## Workflows
1. **Product Review & Publishing:** Verify ingredients, manufacturer, **valid manufacturing licence number**, batch, expiry, MRP, selling price, HSN code, GST rate, cautions, and contraindications before approving copy & publishing.
2. **Order Fulfillment (`API /orders` & Admin Console):**
   - `PENDING_RX_REVIEW` → Verify prescription authenticity & quantity limits → `RX_APPROVED` (or `RX_REJECTED` triggering automatic refund record for prepaid orders).
   - `PAID` / `RX_APPROVED` → `allocate-batch` (FEFO deduction + `InventoryMovement` ledger) → `PACKED` → `SHIPPED` (courier + tracking number) → `DELIVERED`.
3. **Alerts & Recalls:** Check `/api/v1/pharmacy/alerts` for near-expiry batches (≤90 days) and low stock (≤10 units). Use `/api/v1/pharmacy/batches/:batchId/recall` to immediately block any recalled batch.
4. **Adverse Reactions:** Review patient reports submitted on `/pharmacy` via `/api/v1/pharmacy/adverse-events`.

> **Important Licence Warning:** The supplied pharmacy licence photo appears to show an end date of **7 January 2025**. Obtain and verify current valid renewal documents before enabling real-money orders.
