import { CryptoService } from '../src/common/crypto.service';
import { PrismaService } from '../src/common/prisma.service';

describe('Encryption Key Rotation & Database Retry Safety', () => {
  const legacyKey = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const rotatedKey = 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';
  const wrongKey = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

  const origPrimary = process.env.APP_ENCRYPTION_KEY;
  const origLegacy = process.env.APP_ENCRYPTION_KEY_LEGACY;

  afterEach(() => {
    if (origPrimary === undefined) delete process.env.APP_ENCRYPTION_KEY;
    else process.env.APP_ENCRYPTION_KEY = origPrimary;
    if (origLegacy === undefined) delete process.env.APP_ENCRYPTION_KEY_LEGACY;
    else process.env.APP_ENCRYPTION_KEY_LEGACY = origLegacy;
  });

  it('reads legacy encrypted records and writes new records with rotated primary key', () => {
    process.env.APP_ENCRYPTION_KEY = legacyKey;
    delete process.env.APP_ENCRYPTION_KEY_LEGACY;
    const oldCrypto = new CryptoService();
    const legacyCiphertext = oldCrypto.encryptField('Synthetic fever complaint — TEST ONLY');

    // Rotate primary while keeping legacy key strictly for read-only fallback
    process.env.APP_ENCRYPTION_KEY = rotatedKey;
    process.env.APP_ENCRYPTION_KEY_LEGACY = legacyKey;
    const rotatedCrypto = new CryptoService();

    // Old record remains readable
    expect(rotatedCrypto.decryptField(legacyCiphertext)).toBe(
      'Synthetic fever complaint — TEST ONLY',
    );

    // New record uses rotated key (cannot be decrypted with legacy key alone)
    const freshCiphertext = rotatedCrypto.encryptField('New synthetic complaint — TEST ONLY');
    expect(rotatedCrypto.decryptField(freshCiphertext)).toBe('New synthetic complaint — TEST ONLY');
    expect(() => oldCrypto.decryptField(freshCiphertext)).toThrow();
  });

  it('throws a controlled error when neither primary nor legacy key matches', () => {
    process.env.APP_ENCRYPTION_KEY = legacyKey;
    delete process.env.APP_ENCRYPTION_KEY_LEGACY;
    const enc = new CryptoService().encryptField('Confidential clinical fixture');

    process.env.APP_ENCRYPTION_KEY = wrongKey;
    delete process.env.APP_ENCRYPTION_KEY_LEGACY;
    expect(() => new CryptoService().decryptField(enc)).toThrow();
  });

  it('rejects malformed encrypted payloads cleanly', () => {
    process.env.APP_ENCRYPTION_KEY = rotatedKey;
    expect(() => new CryptoService().decryptField('not-valid')).toThrow(
      'Malformed encrypted payload',
    );
  });

  it('detects tampering in prescription HMAC signatures', () => {
    const svc = new CryptoService();
    const base = {
      rxNumber: 'PAMCH-RX-TEST-001',
      doctorRegistrationNo: 'TEST-REG-001',
      patientId: 'pat-synthetic-1',
      issuedAtIso: '2026-12-31T00:00:00.000Z',
      items: [{ medicineName: 'Triphala Churna', dosage: '3 g', quantity: 1 }],
    };
    const sig = svc.signPrescription(base);
    const tampered = svc.signPrescription({
      ...base,
      items: [{ medicineName: 'Triphala Churna', dosage: '10 g', quantity: 5 }],
    });
    expect(svc.timingSafeEqualHex(sig, tampered)).toBe(false);
    expect(svc.timingSafeEqualHex(sig, svc.signPrescription(base))).toBe(true);
  });

  it('retries transient Postgres errors with bounded attempts and fails fast on non-transient errors', async () => {
    const prisma = new PrismaService();

    let attempts = 0;
    const recovered = await prisma.withRetry(async () => {
      attempts++;
      if (attempts < 2) {
        const err = Object.assign(new Error("Can't reach database"), { code: 'P1001' });
        throw err;
      }
      return 'ok';
    }, 2);
    expect(recovered).toBe('ok');
    expect(attempts).toBe(2);

    let nonTransientAttempts = 0;
    await expect(
      prisma.withRetry(async () => {
        nonTransientAttempts++;
        throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
      }, 2),
    ).rejects.toThrow('Unique constraint failed');
    expect(nonTransientAttempts).toBe(1);
  });
});
