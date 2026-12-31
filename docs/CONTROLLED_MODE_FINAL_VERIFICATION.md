# Controlled Testing Mode — Final Verification

## Explicit Server-Side Controls (`apps/api/src/common/controlled-mode.ts`)
Authentication test mode (`NEXT_PUBLIC_FIREBASE_TEST_ONLY`) is now **separated** from business operation flags:

| Env Flag | Purpose | Safe Default |
|---|---|---|
| `CONTROLLED_TESTING_MODE` | Master server-side testing switch (`false` disables all implicit fallbacks) | `true` non-prod; `false` in prod unless explicitly enabled |
| `ALLOW_SIMULATED_PAYMENTS` | Enables `sandbox_simulator` when Razorpay keys are placeholders | Inherits `CONTROLLED_TESTING_MODE` |
| `ALLOW_SIMULATED_SHIPPING` | Enables `MockShippingProvider` (`MOCK-*`) | Inherits `CONTROLLED_TESTING_MODE` |
| `TEST_PRESCRIPTION_MODE` | Marks generated prescriptions as `TEST ONLY` | Inherits `CONTROLLED_TESTING_MODE` |
| `ALLOW_EXTERNAL_NOTIFICATIONS` | Real SMS/Email/WhatsApp dispatch | **`false`** (always OFF unless opted in) |
| `ALLOW_REAL_FULFILMENT` | Real commercial dispensing & dispatch | **`false`** (always OFF unless opted in) |

## Automated Regression Proof
- `apps/api/test/controlled-testing-mode.spec.ts` (`PASS`):
  - Verifies `CONTROLLED_TESTING_MODE=false` blocks payment simulation, shipping simulation, external notifications, and real fulfilment even if `NEXT_PUBLIC_FIREBASE_TEST_ONLY=true`.
  - Verifies individual flags (`ALLOW_SIMULATED_PAYMENTS=true`) toggle independently.
  - Verifies `handleRazorpayWebhook()` fails closed on placeholder secrets outside controlled testing mode.
  - Verifies `createShipment()` always emits `MOCK-*` tracking with `simulated: true`, and throws `403 Forbidden` when simulated shipping is disabled.
