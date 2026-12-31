# Owner Two-Device Physical Video Test Guide

**Protected Preview URL (use an authorized Vercel share link or sign in with your Vercel account on both devices — do NOT disable deployment protection):**  
https://pamch-platform-okxttm6ql-ns-d7c2.vercel.app *(updated URL printed in final handoff message after final push)*

## Quick Route Links
- **Patient Login / Registration:** `/login` (Mobile OTP tab)
- **Patient Dashboard:** `/portal`
- **Start Video Consultation:** `/free-consultation`
- **Pharmacy Store:** `/pharmacy`
- **Doctor Login:** `/login` (Staff / Admin tab) → `/portal`
- **Pharmacist Desk:** `/pharmacist`
- **Chairman Dashboard:** `/chairman`
- **Help & Support:** `/support`

> Keep all test credentials in your private password manager / Vercel env — never share passwords in chat or public docs.

## Two-Device Test Checklist
- **Device 1:** Doctor Laptop on **Wi-Fi** (Chrome)
- **Device 2:** Patient Android Phone on **Mobile Data (4G/5G)** (Chrome)

| # | Step | Pass / Fail | Notes |
|---|---|---|---|
| 1 | Patient signs in with `+91` test OTP | `[ ]` | |
| 2 | Patient completes intake + consent & enters waiting room | `[ ]` | |
| 3 | Doctor signs in & sees waiting patient on `/portal` | `[ ]` | |
| 4 | Doctor clicks **Join Video** | `[ ]` | |
| 5 | Doctor sees Patient moving video + hears audio | `[ ]` | |
| 6 | Patient sees Doctor moving video + hears audio | `[ ]` | |
| 7 | Mute / Unmute mic works both ways | `[ ]` | |
| 8 | Flip Camera works on Android phone | `[ ]` | |
| 9 | Low Data mode & Call Stats show route/FPS/RTT | `[ ]` | |
| 10 | Toggle Wi-Fi ↔ Mobile Data recovers cleanly | `[ ]` | |
| 11 | Doctor clicks **End Call** → camera LEDs turn OFF on both | `[ ]` | |
| 12 | Doctor issues test e-Rx (`TEST ONLY` watermark) | `[ ]` | |
| 13 | Patient clicks **Order Prescribed Medicines →** & submits simulated order | `[ ]` | |
