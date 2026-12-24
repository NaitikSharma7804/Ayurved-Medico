# Mobile App Store Compliance Checklist (Google Play & Apple App Store)

- [x] **In-app Account Deletion:** Available in `Settings → Delete My Account` calling `DELETE /api/v1/privacy/account`.
- [x] **Secure Token Storage:** Uses `expo-secure-store` (iOS Keychain / Android Keystore); never AsyncStorage.
- [x] **Medical Disclaimer & Emergency Escalation:** Prominent `108 / 112` banner and ASU Telemedicine 2020 disclaimer.
- [x] **No Ad Trackers / Data Minimization:** Zero third-party ad SDKs included.
- [x] **Call Recording Default:** Video/audio room tokens default `recordingEnabled = false`.
- [x] **Deep Links:** Custom scheme `pamch://` + verified universal link path `/app`.
- [ ] **Google Play Health Apps Declaration:** Must be submitted under Developer Account `[TO BE PROVIDED]`.
- [ ] **Apple App Store Privacy Nutrition Labels:** Complete during TestFlight submission `[TO BE PROVIDED]`.
