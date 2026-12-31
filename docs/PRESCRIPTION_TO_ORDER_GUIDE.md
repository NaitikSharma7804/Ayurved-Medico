# Prescription-to-Order Workflow Guide

## End-to-End Flow
1. Patient signs in and completes a free video consultation with a verified registered practitioner.
2. Doctor issues a signed e-Prescription (`PAMCH-RX-...`) with optional linked catalogue `productId`.
3. On **Patient Portal** (`/portal`), the patient clicks **Order Prescribed Medicines →** on their prescription card.
4. Browser opens `/pharmacy?rx=<prescriptionId>`.
   - **Privacy Rule:** Zero medical details, diagnosis, or medicine names are placed in URL parameters — only the opaque prescription UUID.
5. Storefront calls authenticated `GET /api/v1/prescriptions/:id/order-preview`.
   - Server enforces ownership (`rx.patientId === patient.id`) and rejects any other user with `403 Forbidden`.
   - Every access is recorded in the append-only `AuditLog`.
6. Each prescribed medicine is classified strictly (zero auto-substitution):
   - **`MATCHED`:** Exact verified `productId` or unique catalogue name match with unexpired, non-recalled stock. `suggestedQty = min(prescribedQty - dispensedQty, availableStock)`.
   - **`OUT_OF_STOCK`:** Matched catalogue product currently has zero unexpired stock.
   - **`AMBIGUOUS`:** Multiple name matches found — requires pharmacist review before dispensing.
   - **`UNAVAILABLE`:** Not found in the published pharmacy catalogue. Never substituted automatically.
   - **`ALREADY_DISPENSED`:** Full prescribed quantity has already been dispensed (`remainingQty === 0`).
7. Patient clicks **Add Matched Medicines to Cart** (guarded with `useRef` to prevent duplicate cart additions on re-clicks/refreshes).
8. Checkout attaches `prescriptionId` to `POST /orders`. Server re-validates ownership, `requiresPrescription`, Schedule E(1) rules, and remaining quantity limits before creating the order.
9. Pharmacist reviews and approves/rejects the prescription in `/pharmacist`. Rejecting a prepaid order automatically records an `INITIATED` refund.
10. If an unshipped order is cancelled (`POST /orders/:id/cancel`), allocated batch stock is restored, a `RETURNED` movement is logged, and `prescriptionItem.dispensedQty` is safely decremented.

## Safety & Testing Mode
- When `NEXT_PUBLIC_FIREBASE_TEST_ONLY === 'true'`, preview banners and printable PDFs display **`TEST ONLY — NOT VALID FOR TREATMENT`**.
- Simulated prescriptions must **never** be used to authorize real medicine dispensing.
