# Owner Testing & Demonstration Links

**Protected Vercel Preview (final commit URL updated in handoff message — keep deployment protection ON):**  
Use your Vercel account login or generate a temporary authorized share link in Vercel Dashboard to open on a second device (Android / iPhone).

| Flow | Path | Who Uses It |
|---|---|---|
| Homepage (`EN / हिन्दी / ਪੰਜਾਬੀ`) | `/` | All |
| Patient Login / Registration (`+91` OTP) | `/login` | Patient |
| Patient Dashboard (Orders, Rx, Cancel, Receipt) | `/portal` | Patient |
| Online Video Consultation & Waiting Room | `/free-consultation` | Patient & Doctor |
| Ayurvedic Pharmacy Store | `/pharmacy` | Patient |
| Prescription-to-Order Match Review | `/pharmacy?rx=<rxId>` | Owning Patient |
| Doctor Consultation Desk | `/portal` | Verified Doctor |
| Dedicated Pharmacist & Inventory Desk | `/pharmacist` | Pharmacist / Store Mgr / Super Admin |
| Chairman & Management Dashboard | `/chairman` | College Admin / Super Admin |
| Admin Console & Settings | `/admin` | Super Admin |
| Help & Support Tickets | `/support` | All (private history when signed in) |
| Public QR Verification (Zero PII) | `/prescriptions/verify` | Public |

> Passwords and Firebase test OTP numbers are stored ONLY in your private password manager / Vercel Environment Variables — never commit or share them publicly.
