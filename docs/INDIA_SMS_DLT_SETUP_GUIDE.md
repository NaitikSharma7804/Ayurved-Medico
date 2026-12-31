# India SMS & DLT Registration Setup Guide

**Current Status:** Fictional Firebase Phone Auth test mode (`NEXT_PUBLIC_FIREBASE_TEST_ONLY=true`). **Zero real SMS sent and zero billing enabled.**

## Steps for Real `+91` OTP Delivery in India
1. Register PAMCH as a Principal Entity (PE) on an Indian TRAI DLT portal (Jio, Airtel, Vilpower, or PingConnect).
2. Register an approved Sender ID (Header) — e.g., `PAMCHJ` / institution-approved 6-char code.
3. Submit OTP SMS template matching exact variable placeholders (`{#var#}`) and link template ID to `NotificationTemplate.dltTemplateId`.
4. Choose an SMS provider (MSG91, Twilio India, AWS SNS, or Firebase Blaze Phone Auth with reCAPTCHA).
5. Disable `NEXT_PUBLIC_FIREBASE_TEST_ONLY` and remove fictional test numbers before public launch.
