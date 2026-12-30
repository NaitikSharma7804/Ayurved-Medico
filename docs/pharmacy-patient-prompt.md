# Implementation prompt

Use Punjab Ayurved College’s Pharmacy as the pharmacy name from Form 25-D across the storefront, product manufacturer records, payment screen and receipts. Retain the hospital’s own name. Explain free video consultations, prescriptions, optional purchases and PIN code delivery checks in plain language. Keep existing store controls and avoid claims about current licence validity.

Use SMS OTP alone for patients on web and mobile, including consultation and checkout. Preserve staff sign-in and MFA. Accept Indian mobile numbers with or without +91. Ask first-time patients for a name, state, district and city, town or village in that order. Allow optional age and email. Save locations, clear dependent fields on edits, and let returning patients use only a phone and code. Prevent password access for patients and OTP access for staff. Test expiry, reuse, registration and returning sign-in.

## Test Firebase locally

Apply the Prisma migration and install Firebase CLI. Run `pnpm dev:firebase` with the local PostgreSQL development database. Use a fictional number and read the OTP in the emulator terminal. This sends no SMS. The regular development command retains the existing sandbox unless configured.

Run the API suite with the emulator using `firebase emulators:exec --only auth --project demo-pamch "pnpm --dir apps/api test"`.

## Activate Firebase phone sign-in

1. Create or select the pharmacy project at https://console.firebase.google.com/. Register a Web app. Under Authentication enable Phone, allow India in SMS region policy and add the actual website hostname to authorized domains. Use Firebase fictional numbers with preset codes for initial testing. Do not leave known test accounts with access to patient records.
2. Set SMS_PROVIDER=firebase and FIREBASE_PROJECT_ID on the API. Remove FIREBASE_AUTH_EMULATOR_HOST outside local tests. Verification uses Firebase public signing keys and the project ID. No private key belongs in the browser.
3. In apps/web/.env.local or the deployment build environment set NEXT_PUBLIC_SMS_PROVIDER=firebase and copy the Firebase Web app values for apiKey, projectId, authDomain and appId to the matching NEXT_PUBLIC_FIREBASE_* settings in .env.example. Rebuild the website and restart the API together.
4. For native builds register Android and iOS apps with identifier in.pamch.app. Place google-services.json and GoogleService-Info.plist in apps/mobile. Set EXPO_PUBLIC_SMS_PROVIDER=firebase for the native build, register Android SHA-1 and SHA-256 signing fingerprints, configure iOS APNs and build a development client. Expo Go does not include the native modules.
5. Real SMS requires Blaze billing. Review rates, set usage alerts and test receipt on a consenting phone before rollout. Alerts do not cap spending. Firebase controls delivery and throttling. The API accepts a verified phone sign-in for five minutes and exchanges it once for an application session.
