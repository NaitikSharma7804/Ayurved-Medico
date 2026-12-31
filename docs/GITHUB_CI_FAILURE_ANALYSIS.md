# GitHub Actions CI Failure Analysis

## Original Failed Workflow Run
- **Workflow:** `PAMCH CI` (`.github/workflows/ci.yml`)
- **Branch:** `feat/complete-healthcare-platform`
- **Commit:** `15f28b03f6754a5a14d8179f969b84646ff66417` (`15f28b0`)
- **Run ID:** `52977975429`
- **Job ID:** `164029841051` (`verify`)
- **URL:** https://github.com/NaitikSharma7804/Ayurved-Medico/actions/runs/52977975429
- **Job URL:** https://github.com/NaitikSharma7804/Ayurved-Medico/actions/runs/52977975429/job/164029841051
- **Failed Step:** Step 8 — `Run pnpm --filter @pamch/i18n build` (exit code **2**, duration < 1 s)

## Exact Failure Annotations (Retrieved from GitHub REST API)
1. `Cannot find module '@pamch/shared-types' or its corresponding type declarations.`
2. `Element implicitly has an 'any' type because expression of type 'Locale' can't be used to index type ...`
3. `Process completed with exit code 2.`
4. Runner warning (non-fatal): `Node.js 20 is deprecated... actions/checkout@v4, actions/setup-node@v4, pnpm/action-setup@v4`.

## Root Cause
`@pamch/i18n` depends on `@pamch/shared-types` via `workspace:*`, whose `types` entry points to `./dist/index.d.ts`. On a clean GitHub Actions checkout, `packages/shared-types/dist` does not exist yet. Running `pnpm --filter @pamch/i18n build` alone did not build upstream workspace dependencies first.

### Why Local & Vercel Passed
- **Local:** `packages/shared-types/dist` was already present from earlier builds.
- **Vercel (`vercel.json`):** Uses `pnpm --filter @pamch/web... build` and `pnpm --filter @pamch/api... build` (the `...` suffix builds upstream workspace dependencies in topological order).

## Additional CI Hardening Implemented
- Replaced `pnpm install --frozen-lockfile || pnpm install` with strict deterministic **`pnpm install --frozen-lockfile`** (confirmed locally that `pnpm-lock.yaml` is in sync: `--lockfile-only` exited `0` in `498 ms`).
- Replaced `pnpm --filter @pamch/i18n build` with **`pnpm --filter "./packages/*" build`**, which builds all 5 shared packages in topological order (`design-tokens`, `shared-types` → `api-client`, `i18n`, `schemas`).
- Added least-privilege **`permissions: contents: read`**, **`timeout-minutes: 15`**, and **`concurrency`** cancellation.
- Zero tests, typechecks, or builds were disabled or masked (`continue-on-error` / `|| true` NOT used).

## Files Changed
- `.github/workflows/ci.yml`
- Note: Updated run URL, commit hash, and final green CI status are appended once the re-triggered run completes.
