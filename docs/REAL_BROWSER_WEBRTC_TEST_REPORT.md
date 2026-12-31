# Real Browser Synthetic WebRTC Test Report

> **Important Distinction:** This report records **automated two-context Chromium synthetic media tests** (`--use-fake-device-for-media-stream`). It is **NOT** a substitute for physical two-device camera/microphone/carrier-network testing (`docs/OWNER_PHYSICAL_TEST_GUIDE.md`).

## Automated Browser Test Suite
- **Test File:** `tests/e2e/two-browser-webrtc.spec.ts`
- **Projects Executed:**
  - `chromium-desktop` — **`PASS`** (`4.7 s`)
  - `chromium-mobile-android` (`Pixel 7`) — **`PASS`** (`4.8 s`)
  - `chromium-tablet` (`768×1024`) — **`PASS`** (`4.6 s`)
- **What Was Verified in Each Isolated Context Pair (Doctor + Patient):**
  - Separate browser contexts with `camera` and `microphone` permissions
  - Live `RTCPeerConnection` SDP offer/answer negotiation and ICE candidate exchange
  - `remoteTracks >= 2` (audio + video tracks received)
  - `framesDecoded > 0` (live decoded synthetic video frames)
  - `audioBytesReceived > 0` (live received synthetic audio bytes)
  - Clean media track `.stop()` and `RTCPeerConnection.close()` teardown

## Signaling Fallback Evidence
- `node --test scripts/test-call-fallback.cjs` — **`PASS` (4/4)** (doctor failure, patient failure, timeout, neither).

## Remaining Physical Device Testing (`NOT VERIFIED`)
- Laptop Wi-Fi ↔ Android 4G/5G Chrome
- Laptop Wi-Fi ↔ iPhone Safari
- Restricted firewall UDP-blocked TLS `443` relay verification
- Mid-call Wi-Fi → 4G handoff & audio quality confirmation
