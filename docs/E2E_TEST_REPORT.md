# E2E & Automated Test Report (Phase 3)

This report strictly separates **automated unit/logic tests**, **simulated fallback tests**, **automated browser E2E tests**, and **physical-device tests**. Untested items are never marked `PASS`.

## 1. Automated Unit & Logic Tests (Jest + Node)
- **Command:** `pnpm --filter @pamch/api test`
- **Result:** `PASS` — **7/7 test suites passed, 42/42 tests passed** (`42.674 s`)
  - `test/phase3-workflows.spec.ts` (`PASS` — 19.614 s)
  - `test/crypto-rotation.spec.ts` (`PASS`)
  - `test/rbac-auth.spec.ts` (`PASS` — 6.144 s)
  - `test/patient-otp.spec.ts` (`PASS`)
  - `test/consultations.spec.ts` (`PASS` — 5.132 s)
  - `test/pharmacy-orders.spec.ts` (`PASS`)
  - `test/crypto.service.spec.ts` (`PASS`)
- **WebRTC Fallback Suite:** `node --test scripts/test-call-fallback.cjs`
  - **Result:** `PASS` — **4/4 tests passed** (`733.33 ms`)
    - Call fallback when failure is doctor (`PASS`)
    - Call fallback when failure is patient (`PASS`)
    - Call fallback when failure is timeout (`PASS`)
    - Call fallback when failure is neither (`PASS`)

## 2. Type Checks & Production Builds
- `pnpm --filter @pamch/api typecheck` — `PASS`
- `pnpm --filter @pamch/web typecheck` — `PASS`
- `pnpm --filter @pamch/mobile typecheck` — `PASS`
- `pnpm --filter @pamch/api build` (`nest build`) — `PASS`
- `pnpm --filter @pamch/web build` (`next build`, **28/28** static pages incl. `/pharmacist` `8.5 kB`, `/pharmacy` `14 kB`, `/portal` `11.2 kB`, `/admin` `5.34 kB`, `/manifest.webmanifest`) — `PASS`

## 3. Automated Browser E2E Suite (Playwright)
- **Status:** `NOT TESTED`
- **Reason:** Playwright browser binaries are not installed in this workspace, and no paid CI/browser runner was added per non-negotiable cost constraints.
- **Recommended isolated E2E coverage before public launch:**
  1. Patient fictional OTP registration → intake → emergency triage → waiting room
  2. Doctor login → queue → claim → join call → end call → issue test e-Rx
  3. Patient views test e-Rx → `/pharmacy?rx=<id>` → match review → add matched items → checkout → simulated payment
  4. Pharmacist `/pharmacist` → Rx approve → FEFO allocate → pack → mock ship → verify `MOCK-*` tracking
  5. Patient cancels unshipped order → verify stock restored & refund initiated
  6. Unauthorized role checks (Patient → `/pharmacist`, `/admin` denied; Doctor → `/pharmacist` denied)

## 4. Physical Device & Network Matrix
- **Status:** `NOT TESTED` (requires real physical devices; see `docs/PHYSICAL_DEVICE_TEST_CHECKLIST.md`).
- **Load Testing on Production:** Intentionally NOT executed against production per strict rules.
