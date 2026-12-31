# Two-Device Physical Video Call Test Guide

Use this exact procedure to validate real camera, microphone, speaker, and carrier NAT traversal before public launch.

## Setup
- **Device A (Doctor):** Windows/Mac laptop on **Wi-Fi** (Chrome). Sign in via `/login` (Staff / Admin tab) with your isolated test doctor account → open `/portal`.
- **Device B (Patient):** Android phone on **Mobile Data (4G/5G)** (Chrome), or iPhone on **Safari**. Sign in via `/login` with the configured Firebase test phone number → open `/free-consultation`.

## Step-by-Step Verification
1. On Device B (Patient): complete intake (synthetic complaint) + consent → enter waiting room. Verify camera preview & mic level.
2. On Device A (Doctor): refresh `/portal`, click **Join Video**.
3. Confirm both screens show **live moving video** and **clear two-way audio** (speak from A, listen on B; speak from B, listen on A).
4. Open **Call Stats** on both devices and record: ICE Route (`host`/`srflx`/`relay`), FPS, RTT (ms), Packet Loss (%).
5. Test: Mute/Unmute Mic → Camera Off/On → **Flip Camera** (Device B) → **Low Data Mode** → Refresh tab & rejoin → Toggle Wi-Fi↔4G.
6. Click **End Call** on Doctor device. Confirm Patient transitions to completed/ended state and camera/mic LEDs turn **OFF** on both devices.
7. Record results in `docs/PHYSICAL_DEVICE_TEST_CHECKLIST.md`.
