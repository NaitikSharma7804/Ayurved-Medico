# Pharmacy & Inventory Management Guide

**Route:** `/pharmacist`  
**Allowed Roles:** `PHARMACIST`, `STORE_MANAGER`, `SUPER_ADMIN` (patients, students, and doctors are strictly blocked).

## 1. Dashboard Overview (9 Live KPIs)
Loaded from `GET /api/v1/pharmacy/dashboard-stats`:
- Total Medicines, Available Products, Out of Stock, Low Stock Products
- Expiring Batches (next 90 days)
- Pending Rx Approvals, Orders Awaiting Packing, Dispatched Today, Delivered Orders

## 2. Medicine Master Rules
- **No Cure Claims:** `POST /pharmacy/products` and `PATCH /pharmacy/products/:id` scan names, directions, and cautions via `findProhibitedCureClaims()` to comply with the Drugs & Magic Remedies (Objectionable Advertisements) Act.
- **Default Rx Requirement:** `requiresPrescription` defaults to `true`.
- **Schedule E(1) Safety Lock:** If `isScheduleE1` is `true`, `requiresPrescription` **cannot** be turned off by any user.
- **Pharmacist Copy Approval:** Newly added medicines start as unpublished drafts (`isPublished: false`, `copyApprovedByPharmacist: false`) until a `PHARMACIST` or `SUPER_ADMIN` clicks **Approve & Publish**.

## 3. Batch-Level Inventory & FEFO
- **Add Batch:** Records batch number, expiry date, received qty, and low-stock limit, and writes an immutable `RECEIVED` row in `InventoryMovement`.
- **First-Expiry-First-Out (FEFO):** `POST /orders/:id/allocate-batch` picks the earliest unexpired, non-recalled batch and deducts stock using an **atomic conditional `updateMany`** (`availableQty >= qty`). If two orders race for the last pack, the second receives a clean conflict error and zero negative inventory can occur.
- **Stock Adjustment:** `POST /pharmacy/batches/:batchId/adjust` requires a non-zero integer and mandatory reason, blocks negative stock atomically, blocks restocking recalled batches, and logs an `ADJUSTMENT` movement.
- **Batch Recall:** `POST /pharmacy/batches/:batchId/recall` (Pharmacist / Super Admin) marks `isRecalled = true` and immediately excludes the batch from storefront visibility and FEFO allocation.
- **CSV Export:** Click **Export Inventory CSV** to download current medicine and unexpired batch stock counts.

## 4. Order Fulfillment State Machine
Server-side transitions are validated via `ALLOWED_ORDER_TRANSITIONS` (`apps/api/src/common/providers.ts`):
- `PENDING_RX_REVIEW` → `RX_APPROVED` / `RX_REJECTED` / `CANCELLED`
- `RX_APPROVED` → `AWAITING_PAYMENT` / `PAID` / `BATCH_ALLOCATED` / `PACKED` / `CANCELLED`
- `PAID` → `BATCH_ALLOCATED` / `PACKED` / `SHIPPED` / `CANCELLED` / `REFUNDED`
- `BATCH_ALLOCATED` → `PACKED` / `SHIPPED` / `CANCELLED` / `REFUNDED`
- `PACKED` → `SHIPPED` / `CANCELLED` / `REFUNDED`
- `SHIPPED` → `DELIVERED` / `REFUNDED`
- `DELIVERED` → `REFUNDED`

> **Simulated Shipping Notice:** Clicking **Mock Ship** invokes `MockShippingProvider`, generating a `MOCK-*` tracking number marked `SIMULATED SHIPMENT — NOT FOR REAL DISPATCH`.
