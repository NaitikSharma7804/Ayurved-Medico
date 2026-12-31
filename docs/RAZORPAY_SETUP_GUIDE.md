# Razorpay Setup Guide (Test → Live)

**Current Status:** Controlled Testing Mode (`MockPaymentProvider` / Razorpay test simulator active; **no real money charged**).

## Backend Integration Status
- `POST /api/v1/orders/:id/razorpay-order` — computes amount server-side in integer paise; calls Razorpay REST API when real keys are configured.
- `POST /api/v1/orders/:id/razorpay-verify` — verifies HMAC-SHA256 signature (`razorpay_order_id|razorpay_payment_id`) server-side.
- `POST /api/v1/orders/webhooks/razorpay` — idempotent webhook handler (`webhookEventId` deduplication).

## Environment Variables Required Later (Do NOT commit)
```env
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
```

## Activation Steps (Requires Management Approval & KYC)
1. Complete Razorpay merchant KYC in Dashboard (test mode first).
2. Generate `rzp_test_*` keys and store them in Vercel Project Environment Variables.
3. Configure webhook URL `https://pamch-platform.vercel.app/api/v1/orders/webhooks/razorpay` with events `payment.captured` and `payment.failed`.
4. Verify success, failure, cancel, retry, duplicate webhook, and refund flows in test mode.
5. Switch to `rzp_live_*` only after written finance + legal approval.
