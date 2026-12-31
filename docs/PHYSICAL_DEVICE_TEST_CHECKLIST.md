# Physical Device & Network WebRTC Test Checklist

**Status:** `NOT TESTED` (physical hardware & carrier networks unavailable during automated build)  
Record real test evidence here before public telemedicine launch. Do **not** substitute synthetic Chrome media results for physical device verification.

| # | Scenario | Devices / Networks | Expected Result | Status | Tester / Date / Notes |
|---|---|---|---|---|---|
| 1 | Laptop to Laptop | Windows Chrome ↔ Laptop Chrome (same Wi-Fi) | Direct peer or TURN route; smooth audio/video; clean hangup | `NOT TESTED` | |
| 2 | Laptop to Android | Windows Chrome ↔ Android Chrome (same Wi-Fi) | Two-way audio/video; camera flip works | `NOT TESTED` | |
| 3 | Android to Android | Two Android phones (Wi-Fi ↔ 4G/5G) | Auto-reconnects; clear audio priority | `NOT TESTED` | |
| 4 | iPhone Safari | iPhone Safari ↔ Windows Chrome | Audio playback unmuted after tap; camera toggle works | `NOT TESTED` | |
| 5 | Independent Wi-Fi | Two separate home/office broadband networks | Direct STUN or Metered TURN fallback connects < 10s | `NOT TESTED` | |
| 6 | Wi-Fi to Mobile Data | Doctor Wi-Fi ↔ Patient Jio/Airtel 4G/5G | Symmetric NAT handled via TURN relay | `NOT TESTED` | |
| 7 | Restricted Firewall (TLS 443) | Corporate/campus network blocking UDP | Automatic TLS relay on port `443` succeeds | `NOT TESTED` | |
| 8 | Network Handoff Mid-Call | Toggle patient phone Wi-Fi → 4G during active call | Session recovers automatically without duplicate room | `NOT TESTED` | |
| 9 | Low-Data Mode | Enable Low Data (`320×240 @ 12fps`) on slow 3G/4G | Audio stays intelligible; FPS/bitrate drop verified in Call Stats | `NOT TESTED` | |
| 10 | Refresh & Rejoin | Refresh browser tab during call | Rejoins same consultation; camera & mic released on end | `NOT TESTED` | |
| 11 | Background / Screen Lock | Switch app on Android/iOS for 15s and return | Call recovers cleanly or prompts rejoin | `NOT TESTED` | |

## Required Metrics to Capture Per Test
- Selected ICE candidate route (`host` / `srflx` / `relay`) from **Call Stats**
- Decoded FPS & RTT (ms) & packet loss (%)
- Connection time (s) and recovery time (s) after network drop
- Confirmation that **no** camera/microphone indicator remains active after pressing **End Call**
- Metered TURN free bandwidth check (dashboard quota usage after tests)
