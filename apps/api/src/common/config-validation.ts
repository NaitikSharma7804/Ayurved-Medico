import { Logger } from '@nestjs/common';

export function logProductionConfigHealth(): void {
  if (process.env.NODE_ENV !== 'production') return;
  const logger = new Logger('ConfigAudit');
  const checks: Array<[string, boolean, string]> = [
    [
      'DATABASE_URL_POOLED/DATABASE_URL',
      Boolean(process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL),
      'Database connection URL is missing.',
    ],
    [
      'JWT_ACCESS_SECRET',
      Boolean(process.env.JWT_ACCESS_SECRET && process.env.JWT_ACCESS_SECRET.length >= 32),
      'Set a strong >=32 char JWT_ACCESS_SECRET.',
    ],
    [
      'RTC_ENCRYPTION_KEY',
      Boolean(process.env.RTC_ENCRYPTION_KEY),
      'Set RTC_ENCRYPTION_KEY for encrypted signaling snapshots.',
    ],
    [
      'APP_ENCRYPTION_KEY',
      Boolean(process.env.APP_ENCRYPTION_KEY),
      'Follow docs/SECURITY_KEY_ROTATION.md before setting a new APP_ENCRYPTION_KEY.',
    ],
    [
      'PRESCRIPTION_SIGNING_SECRET',
      Boolean(process.env.PRESCRIPTION_SIGNING_SECRET),
      'Follow docs/SECURITY_KEY_ROTATION.md before rotating PRESCRIPTION_SIGNING_SECRET.',
    ],
    [
      'REQUIRE_STAFF_MFA',
      process.env.REQUIRE_STAFF_MFA === 'true',
      'Mandatory TOTP MFA for staff is currently disabled.',
    ],
    [
      'FIREBASE_TEST_ONLY',
      process.env.NEXT_PUBLIC_FIREBASE_TEST_ONLY !== 'true',
      'Patient OTP is currently in fictional test-only mode.',
    ],
  ];

  for (const [key, ok, msg] of checks) {
    if (!ok) {
      logger.warn(`[CONFIG_NOTICE] ${key}: ${msg}`);
    }
  }
}
