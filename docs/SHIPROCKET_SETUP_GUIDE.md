# Shiprocket & Courier Integration Setup Guide

**Current Status:** `MockShippingProvider` active (`MOCK-*` tracking numbers, `SIMULATED SHIPMENT — NOT FOR REAL DISPATCH`). **Zero chargeable shipments created.**

## Architecture
- Defined in `apps/api/src/common/providers.ts` via `ShippingProvider` interface.
- `OrdersService.createShipment()` writes a `Shipment` row and transitions the order to `SHIPPED` (validated via `ALLOWED_ORDER_TRANSITIONS`).
- Staff can also enter manual courier & tracking numbers inside `/admin`.

## Steps to Activate Live Shipping Later (Requires Billing Approval)
1. Create a Shiprocket business account, complete KYC, and verify the Sri Ganganagar pickup address.
2. Create an API user (email + password stored ONLY in secret manager / Vercel env).
3. Implement `ShiprocketProvider implements ShippingProvider` calling `/v1/external/auth/login`, `/v1/external/courier/serviceability`, and `/v1/external/orders/create/adhoc`.
4. Keep `MOCK` active for staging/preview so automated tests never buy postage credits.
