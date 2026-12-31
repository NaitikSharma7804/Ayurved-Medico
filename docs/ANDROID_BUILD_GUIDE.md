# Android Build Guide (Expo / React Native)

- **Workspace:** `apps/mobile` (`expo@52.0.37`, `react-native@0.76.7`)
- **Features Connected:** EN/HI/PA switcher (`@pamch/i18n`), Firebase Phone Auth test/live switch, SecureStore bearer tokens, live `Rx`, `Orders`, and `Alerts` tabs, DPDP in-app account deletion.
- **Note:** Native Firebase Phone Auth (`@react-native-firebase/auth`) does **not** run in standard Expo Go; use a development build:
  ```bash
  cd apps/mobile
  npx expo prebuild --platform android
  npx expo run:android
  ```
- **Google Play Store:** Do NOT purchase a developer account until approved (`USD 25` one-time). Complete Health Apps declaration and privacy policy link before release.
