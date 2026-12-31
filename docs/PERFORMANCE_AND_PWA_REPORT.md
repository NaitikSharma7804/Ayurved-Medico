# Performance, PWA & Playwright Status Report

## Next.js Production Build Bundle Highlights (Measured)
- Shared First Load JS: `103 kB`
- `/` homepage: `14.8 kB` (`121 kB` total) — retains optimised `consultation.webp` (`81 KB`)
- `/chairman`: `9.54 kB` (`116 kB` total)
- `/pharmacist`: `8.68 kB` (`121 kB` total)
- `/pharmacy`: `15.1 kB` (`127 kB` total)
- `/portal`: `11.4 kB` (`123 kB` total)
- `/support`: `3.08 kB` (`115 kB` total)
- `/free-consultation`: `13.4 kB` (`124 kB` total)
- Static prerendered pages: **30/30**

## PWA
- `manifest.webmanifest` HTTP `200` (`Punjab Ayurved College's Pharmacy`, theme `#174030`, icons `192×192` & `512×512`).
- `sw.js` HTTP `200` (static assets only — **zero** caching of APIs, medical data, prescriptions, stock, or payments).

## Playwright / Lighthouse / Visual Multi-Viewport Matrix
- **Playwright Browser E2E:** **`NOT VERIFIED`** (`playwright` package is not installed in `package.json`; avoided installing new heavyweight binaries or modifying `pnpm-lock.yaml` without approval). Local Chrome & Edge binaries are present (`True`).
- **Lighthouse Scores:** **`NOT MEASURED`** (no synthetic numbers reported).
- **11-Viewport Physical Visual QA:** **`NOT VERIFIED`** (requires Playwright/human browser walkthrough).
