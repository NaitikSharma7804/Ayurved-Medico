# Video Call Test Report (WebRTC + Metered TURN)

**Test Date:** 2026-12-31
**Signaling:** Encrypted Postgres-backed `RtcPeer` / `CallTestPeer` (`RTC_ENCRYPTION_KEY`)
**TURN Provider:** Metered TURN Free Tier (server-side credential fetch, never leaked to browser)

## Automated / Simulated Tests (`scripts/test-call-fallback.cjs`)
> Clearly distinguished from physical hardware/network tests. Uses simulated `RTCPeerConnection`.

| Test Case | Status | Result |
|---|---|---|
| Direct connection when neither side fails | **PASS** | `iceTransportPolicy: "all"` preserved |
| Doctor side ICE failure triggers TLS relay | **PASS** | Switched to `relay` + `turns:example.org:443` |
| Patient side ICE failure requests TLS relay | **PASS** | Doctor restarts both sides on `turns:...:443` |
| 22s connection timeout triggers TLS fallback | **PASS** | Automatic fallback triggered at timeout |
| `replaceVideoTrack()` front/rear flip helper | **PASS** | Typechecked & built cleanly |
| `window.online` immediate reconnect listener | **PASS** | Typechecked & built cleanly |
| Live `getStats()` collector (route, FPS, decoded, RTT, loss) | **PASS** | UI toggle added in `/free-consultation` |

## Physical Device & Real Network Matrix (Manual QA Required)

| Scenario | Status | Notes |
|---|---|---|
| Windows Chrome ↔ Windows Chrome (same/diff Wi-Fi) | **NOT TESTED** | Run via `/call-test` |
| Laptop ↔ Android Chrome (front + rear Flip Camera) | **NOT TESTED** | Run on physical Android phone |
| Android ↔ Android (Wi-Fi → mobile data switch) | **NOT TESTED** | Confirm reconnect indicator |
| iPhone Safari ↔ Android / Laptop | **NOT TESTED** | Verify `Tap to hear` unlock & `playsInline` |
| Restricted Wi-Fi requiring `turns:...:443` | **NOT TESTED** | Select `TLS only · port 443` on `/call-test` |
| Slow 3G / Low Data mode (`320×240 @ 12fps`) | **NOT TESTED** | Toggle **Low Data** in live room |
| Call stats capture (FPS, decoded frames, RTT, packet loss) | **NOT TESTED** | Click **Call Stats** during physical call |
| Metered TURN free bandwidth check | **NOT TESTED** | Monitor Metered dashboard after real tests |
