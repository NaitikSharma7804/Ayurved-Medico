# WebRTC Final Test Report

## Honest Evidence Separation
| Test Category | Status | Evidence |
|---|---|---|
| Signaling & fallback logic unit tests | `PASS` | `node --test scripts/test-call-fallback.cjs` (doctor failure, patient failure, timeout, neither) |
| API consultation/RTC auth & IDOR unit tests | `PASS` | `apps/api/test/consultations.spec.ts` & `phase3-workflows.spec.ts` |
| Automatic TURN/TLS relay config | `IMPLEMENTED` | Server fetches short-lived Metered TURN credentials (`METERED_TURN_DOMAIN`, `METERED_TURN_API_KEY`) without exposing provider key to browser |
| Camera flip, Low-Data (`320×240 @ 12fps`), Fullscreen, Call Stats | `IMPLEMENTED` | Built into `/free-consultation` with `replaceVideoTrack()`, `window.online` recovery & `pagehide` track cleanup |
| Call recording policy | `VERIFIED` | `recordingEnabled: false` hardcoded server-side |
| Live two-device Laptop↔Android↔iPhone & Jio/Airtel tests | `NOT VERIFIED` | Physical devices unavailable in this environment; complete `docs/PHYSICAL_DEVICE_TEST_CHECKLIST.md` before launch |

## Two-Device Manual Test Steps
1. Open Chrome on Device A (Doctor) → sign in → `/portal`.
2. Open Chrome/Safari on Device B (Patient) → sign in with test mobile OTP → `/free-consultation` → complete intake & consent → enter waiting room.
3. On Device A, click **Join Video** → verify both sides receive moving video & clear audio.
4. Open **Call Stats** → confirm ICE route (`host` / `srflx` / `relay`), FPS > 0, RTT, and packet loss.
5. Test mute/unmute, camera toggle, **Flip Camera** (mobile), **Low Data**, refresh/rejoin, and **End Call**.
6. Confirm camera/mic indicator turns OFF on both devices immediately after ending the call.
