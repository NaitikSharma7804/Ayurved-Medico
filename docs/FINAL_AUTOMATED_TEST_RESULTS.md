# Final Automated Test Results

| Command / Gate | Result | Evidence |
|---|---|---|
| `pnpm install --frozen-lockfile --lockfile-only` | `PASS` | `Done in 498ms` — lockfile in sync |
| `pnpm --filter @pamch/api prisma:generate` | `PASS` | Prisma Client v6.3.1 generated (`277ms`) |
| `pnpm --filter @pamch/api exec prisma validate` | `PASS` | Schema valid (`DATABASE_URL` CI placeholder) |
| `pnpm --filter "./packages/*" build` | `PASS` | 5/5 packages built in topological order (`design-tokens`, `shared-types` → `api-client`, `i18n`, `schemas`) |
| `pnpm --filter @pamch/api typecheck` | `PASS` | `tsc --noEmit` exit `0` |
| `pnpm --filter @pamch/web typecheck` | `PASS` | `tsc --noEmit` exit `0` |
| `pnpm --filter @pamch/mobile typecheck` | `PASS` | `tsc --noEmit` exit `0` |
| `pnpm --filter @pamch/api test` | `PASS` | **9/9 suites, 50/50 tests passed** (`12.365 s`) |
| `node --test scripts/test-call-fallback.cjs` | `PASS` | **4/4 passed** (`362.65 ms`) |
| `pnpm --filter @pamch/api build` | `PASS` | `nest build` exit `0` |
| `pnpm --filter @pamch/web build` | `PASS` | `next build` exit `0` (**30/30** static pages) |
| Playwright Browser E2E | `NOT VERIFIED` | `playwright` package not installed in repo (kept lockfile untouched) |
| Physical Multi-Device WebRTC | `NOT VERIFIED` | Requires real laptop, Android & iPhone devices |
| Live DB Backup / Restore Drill | `NOT VERIFIED` | Requires owner isolated database snapshot |

## Jest Test Suites (9/9)
1. `test/controlled-testing-mode.spec.ts` (new — public auth linking, `sandbox_simulator` prod guard, fail-closed webhook secret, `MOCK-*` shipment)
2. `test/notifications-analytics.spec.ts`
3. `test/phase3-workflows.spec.ts`
4. `test/rbac-auth.spec.ts`
5. `test/consultations.spec.ts`
6. `test/patient-otp.spec.ts`
7. `test/crypto-rotation.spec.ts`
8. `test/pharmacy-orders.spec.ts`
9. `test/crypto.service.spec.ts`
