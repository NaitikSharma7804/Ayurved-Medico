# 10-Minute Chairman Demonstration Guide

> **Safety Reminder:** Use **isolated test accounts** and **fictional data only** during demos. Do not send real SMS, process real payments, create real shipments, or issue real clinical prescriptions.

## Preparation (2 minutes before)
1. Open **Normal Chrome** → https://pamch-platform.vercel.app (Patient / Admin).
2. Open **Incognito Chrome** (or a second laptop/phone) → https://pamch-platform.vercel.app/login (Doctor).
3. Keep the pharmacy-provided Firebase test number/code and Staff/Admin credentials private (never display passwords on screen).

## Minute-by-Minute Walkthrough

| Time | Screen / Action | Talking Point |
|---|---|---|
| **0:00–1:30** | Home (`/`) — switch **EN → हिन्दी → ਪੰਜਾਬੀ** | Mobile-first rural design, transparent institutional logo, instant language persistence, `₹0` free consultation promise, 108/112 emergency safety banner. |
| **1:30–3:00** | Patient OTP login (`/login`) | Passwordless `+91` mobile OTP, linked Indian **State → District → Village/City** entry, 60s resend countdown, zero patient password burden. |
| **3:00–4:30** | Pre-Consultation Intake (`/free-consultation`) | Urgent symptom safety stop (108/112), conditional medical history/allergies, minor guardian check, explicit consent, encrypted at rest. |
| **4:30–6:30** | Live Video Call (Patient + Doctor windows) | Doctor opens `/portal` (**Doctor Desk**), uses Search/Filters, clicks **Join Video**, expands **Patient's answers** during the call. Show **Flip Camera**, **Low Data**, **Fullscreen**, **Call Stats** (`Direct`/`Relay · TLS`), `Recording: OFF`. Click **End Call**. |
| **6:30–7:30** | e-Prescription & QR Verify | Doctor enters test diagnosis & medicines (autocomplete, dosage, days, qty). Show **TEST ONLY** watermark PDF & public tamper-evident **QR Verification** (`/prescriptions/verify` — zero patient PII exposed). |
| **7:30–9:00** | Pharmacy & Test Checkout (`/pharmacy`) | 10 classical AFI formulations, search & category filters, batch/expiry transparency, Schedule E(1) Rx protection, non-intrusive Cart stepper, PIN code check, **Razorpay Test Mode** simulator, Receipt PDF download. |
| **9:00–10:00** | Chairman & Admin Console (`/admin`) | Live **Chairman & Operations Overview** (7d/30d/90d aggregates, 7-day consultations bar chart, doctor count, inventory alerts — zero patient medical PII), one-click order status dispatch, store switches, append-only audit logs. |
