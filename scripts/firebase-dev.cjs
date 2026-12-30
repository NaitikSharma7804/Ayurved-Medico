const {spawnSync} = require('node:child_process');
const result = spawnSync('firebase emulators:exec --only auth --project demo-pamch "pnpm dev"', {
  shell: true, stdio: 'inherit',
  env: {
    ...process.env,
    SMS_PROVIDER: 'firebase', FIREBASE_PROJECT_ID: 'demo-pamch',
    FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
    NEXT_PUBLIC_SMS_PROVIDER: 'firebase',
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'demo-pamch',
    NEXT_PUBLIC_FIREBASE_API_KEY: 'demo-key',
    NEXT_PUBLIC_FIREBASE_APP_ID: '1:123456789:web:demo',
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'demo-pamch.firebaseapp.com',
  },
});
process.exitCode = result.status ?? 1;
