# Consultation relay setup

WebRTC selects a direct path when available. The browser can also use TURN when NAT or firewall rules block a direct connection. The backend supplies relay credentials after checking consultation access. Set these in the API environment and restart the API. Keep credential values out of Git.

## Metered Open Relay

Choose the free tier at https://www.metered.ca/tools/openrelay/. Use the project hostname for METERED_TURN_DOMAIN, for example yourapp.metered.live. Use the API key for a single TURN credential for METERED_TURN_API_KEY. Leave the account secret out. Check the service quota and keep paid upgrades off. The browser receives the relay username and password during the call, so rotate or expire those credentials in the provider dashboard. See https://www.metered.ca/docs/turn-server-service/quickstart/.

## Self-hosted coturn

Set TURN_URLS to comma-separated public relay endpoints supporting UDP and TCP, including TLS on 443 where possible. Set TURN_SHARED_SECRET to the matching coturn REST shared secret. The server creates two-hour credentials. A container running on localhost alone cannot serve remote callers.

## Local relay-only media test

Use Node 22 or newer, a local pamch_dev database with a test patient and verified test doctor, the latest migrations, and a configured relay. Run the following from the repository root in PowerShell. Use test credentials only.

```powershell
pnpm.cmd --dir apps/api build
$tools = Join-Path $env:TEMP 'pamch-rtc-test'
npm install --prefix $tools @roamhq/wrtc tsx --no-audit --no-fund
$env:NODE_PATH = Join-Path $tools 'node_modules'
& "$tools/node_modules/.bin/tsx.cmd" scripts/test-turn.cjs 0
& "$tools/node_modules/.bin/tsx.cmd" scripts/test-turn.cjs 1
```

Each run starts two WebRTC peers with direct candidates disabled. It checks decoded video and non-silent audio in both directions before and after rejoining, then ends the call and rolls back its temporary consultation. The two arguments change which participant joins first.

For a field test use HTTPS on two devices, one on Wi-Fi and one on mobile data. Use separate patient and doctor accounts and a test consultation. Check sound, camera, rejoin and hangup. Confirm the relay path from the selected ICE pair in browser WebRTC diagnostics. Do not share raw diagnostics containing network addresses or credentials.
