# Demo & Isolated Test Account Setup Guide

**Security Rule:** Never commit, print, or store real passwords, OTP test numbers, or production credentials in Git or public documentation.

## 1. Account Isolation Rules
- Use **separate browser profiles or Incognito windows** when demonstrating Patient, Doctor, Pharmacist, and Admin simultaneously so HttpOnly session cookies do not overwrite each other.
- Fictional patient accounts use Firebase Phone Authentication test mode (`NEXT_PUBLIC_FIREBASE_TEST_ONLY=true`) — zero real SMS sent and zero billing enabled.
- Test doctors must **never** be granted access to real patient records.

## 2. Role Matrix for Demo Sessions
| Role | Primary Route | Allowed Actions |
|---|---|---|
| Patient (fictional test mobile) | `/portal`, `/free-consultation`, `/pharmacy` | Book free consult, view watermarked test e-Rx, link Rx to order, simulated checkout, cancel unshipped order, download receipt/packing slip |
| Doctor (verified test practitioner) | `/portal`, `/free-consultation?join=<id>` | View queue, claim consultation, join/end call, issue watermarked test e-Rx |
| Pharmacist / Store Manager | `/pharmacist` | 9 KPI overview, approve/reject Rx orders, FEFO batch allocation, pack, mock ship (`MOCK-*`), manage medicines/batches/recalls, alerts, ledger, CSV export |
| Super Admin / College Admin | `/admin`, `/pharmacist` | Chairman analytics (`Today`/`7d`/`30d`/`90d`), export orders CSV, manage store feature switches, view append-only audit logs |

## 3. Keeping Test Access Safe
- Store test email/password values only in your private password manager or protected Vercel Environment Variables (`SEED_*` keys).
- Check `CALL_TEST_EXPIRES` periodically if using the isolated diagnostic call room.
- Before public launch: disable test phone auth, rotate/remove demo passwords, and confirm no fictional accounts remain active in production.
