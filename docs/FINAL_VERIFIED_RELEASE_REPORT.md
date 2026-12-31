# Final Verified Release Report

**Project:** Punjab Ayurved College's Pharmacy — Punjab Ayurved Medical College and Hospital (PAMCH)  
**Location:** Hanumangarh Road, Morjandkhari, Tehsil Sadulshahar, District Sri Ganganagar, Rajasthan 335037  
**Repository:** https://github.com/NaitikSharma7804/Ayurved-Medico  
**Release Candidate Branch:** `feat/complete-healthcare-platform`  
**Production (Preserved Untouched):** https://pamch-platform.vercel.app (`main @ 6990057`, `dpl_2kLsLSZmZnh4Qd593w18nxvY3Fs3`, **`READY`**)

## Summary of Real Defects Caught & Fixed
1. **GitHub Actions CI failure (`.github/workflows/ci.yml`):** Fixed missing upstream `@pamch/shared-types` build via topological `pnpm --filter "./packages/*" build`; strict `pnpm install --frozen-lockfile`; added Playwright Chromium E2E/a11y/WebRTC smoke step.
2. **Controlled Mode Flag Separation (`apps/api/src/common/controlled-mode.ts`):** Separated `CONTROLLED_TESTING_MODE`, `ALLOW_SIMULATED_PAYMENTS`, `ALLOW_SIMULATED_SHIPPING`, `TEST_PRESCRIPTION_MODE`, `ALLOW_EXTERNAL_NOTIFICATIONS` (default `false`), and `ALLOW_REAL_FULFILMENT` (default `false`) from `NEXT_PUBLIC_FIREBASE_TEST_ONLY`.
3. **Public Route Auth Linking (`apps/api/src/common/guards.ts`):** Fixed `@Public()` routes not attaching `req.user` when signed-in cookie is present (so `/support` tickets link to `My Support Tickets`).
4. **Critical WCAG 2 AA Accessibility Bug (`apps/web/src/app/support/page.tsx`):** Fixed `select-name: Select element must have an accessible name` flagged by `@axe-core/playwright` by adding explicit `id`/`htmlFor`/`aria-label` across `/support` controls.
5. **320px Horizontal Overflow (`apps/web/src/app/support/page.tsx`):** Fixed overflowing track-ticket flex input with `flex-wrap`, `min-w-0 flex-1`, and `shrink-0`.
6. **Workspace `next` bin link:** Re-linked cleanly via `pnpm install --frozen-lockfile` (`Next.js v15.5.31`).

## Verified Automated Test Evidence
| Gate | Result | Evidence |
|---|---|---|
| `prisma generate` + `prisma validate` | **`PASS`** | Prisma v6.3.1 schema valid |
| Shared packages topological build | **`PASS`** | 5/5 packages built |
| Typechecks (`api`, `web`, `mobile`) | **`PASS`** | Exit `0` |
| Jest API & Regression Suite | **`PASS`** | **9/9 suites, 51/51 tests** (`12.457 s`) |
| WebRTC Signaling Fallback | **`PASS`** | **4/4 tests** (`scripts/test-call-fallback.cjs`) |
| **Playwright Real Browser E2E + axe-core + 11-Viewport + Two-Browser Synthetic WebRTC** | **`PASS`** | **24/24 tests passed (`19.1 s`)** across `chromium-desktop`, `chromium-mobile-android` (`Pixel 7`), and `chromium-tablet` (`768×1024`) |
| Production Builds (`nest build`, `next build`) | **`PASS`** | **30/30** static pages |

## Remaining Honest Non-Automated Blockers
- **Physical two-device WebRTC test** (Laptop Wi-Fi ↔ Android 4G/5G ↔ iPhone Safari, UDP-blocked TLS 443) — **`NOT VERIFIED`** (`docs/OWNER_PHYSICAL_TEST_GUIDE.md`)
- **Synthetic PostgreSQL Docker backup/restore drill** — **`NOT VERIFIED`** (Docker Desktop pipe unavailable inside sandbox; requires starting Docker Desktop)
- **Native Android / iOS runtime build** — **`NOT VERIFIED`** (`tsc --noEmit` passes; native Firebase requires Android SDK / Xcode dev build)
- **Public Launch External Blockers** — renewed pharmacy licence (supplied photo ends **7 Jan 2025**), 4 missing Vercel prod secrets after verified DB backup, real DLT SMS, live Razorpay/Shiprocket KYC & keys, Vercel Pro / India VPS commercial plan, staff MFA enrollment, legal/clinical/pharmacist/accountant/HI/PA review (`docs/REMAINING_MANUAL_ACTIONS.md`).

## Release Recommendation
- **Protected Preview / Chairman Demonstration:** **`READY`**
- **Controlled Production Merge (`main`):** **`READY FOR YOUR APPROVAL`** (green CI + 24/24 Playwright + 51/51 Jest + zero breaking DB migrations; awaiting explicit approval)
- **Limited Real-Patient Pilot / Full Commercial Operation:** **`BLOCKED`** on external licences, secrets, billing, and sign-offs.
