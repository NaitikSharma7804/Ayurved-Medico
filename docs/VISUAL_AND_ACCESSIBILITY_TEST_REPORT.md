# Visual & Accessibility Test Report (Playwright + axe-core)

## Automated Checks Executed
- **Viewports Verified (11 total):** `320px`, `360px`, `375px`, `390px`, `412px`, `430px`, `768px`, `1024px`, `1366px`, `1440px`, `1920px` on `/` and `320px` on `/support`.
- **WCAG 2.0/2.1 AA Scans (`@axe-core/playwright`):** `/`, `/support`, `/prescriptions/verify`, `/login`.

## Real Defects Caught & Fixed
1. **Critical WCAG Violation on `/support` (`select-name`):** `<select>` for Issue Category had no accessible name. Fixed by adding explicit `id="support-category"` + `htmlFor="support-category"` (and explicit `id`/`htmlFor`/`aria-label` across `/support` inputs).
2. **Horizontal Overflow at `320px` on `/support`:** The track-ticket `<input>` inside `flex gap-2` overflowed at `320px`. Fixed with `flex-wrap` + `min-w-0 flex-1` and `shrink-0` on the Track button.
3. **Result After Fixes:** **Zero** critical axe-core violations and **zero** horizontal overflow across all 11 standard viewports on desktop, Android mobile emulation, and tablet!

## Items Still Pending Human Review
- Visual inspection of printed A4 e-Rx PDFs & Hindi/Punjabi clinical phrasing on physical phones.
- Full formal WCAG 2.2 AA certification audit (not claimed).
