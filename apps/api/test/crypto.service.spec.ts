import { CryptoService } from '../src/common/crypto.service';
import { redactSensitive } from '../src/common/audit.service';

describe('CryptoService & PII Redaction', () => {
  const cryptoSvc = new CryptoService();

  it('hashes and verifies passwords with Argon2id', async () => {
    const hash = await cryptoSvc.hashPassword('StrongAyush#2026!');
    expect(hash).toContain('$argon2id$');
    expect(await cryptoSvc.verifyPassword(hash, 'StrongAyush#2026!')).toBe(true);
    expect(await cryptoSvc.verifyPassword(hash, 'WrongPassword')).toBe(false);
  });

  it('encrypts and decrypts clinical fields with AES-256-GCM', () => {
    const secret = 'Allergy: Ashwagandha mild rash; Current meds: Triphala';
    const enc = cryptoSvc.encryptField(secret);
    expect(enc).not.toContain('Ashwagandha');
    expect(enc.split('.').length).toBe(3);
    expect(cryptoSvc.decryptField(enc)).toBe(secret);
  });

  it('generates and verifies RFC 6238 TOTP MFA codes', () => {
    const secret = cryptoSvc.generateTotpSecret();
    const counter = Math.floor(Date.now() / 1000 / 30);
    const code = cryptoSvc.generateTotpAt(secret, counter);
    expect(code).toMatch(/^\d{6}$/);
    expect(cryptoSvc.verifyTotp(secret, code)).toBe(true);
    expect(cryptoSvc.verifyTotp(secret, '000000')).toBe(false);
  });

  it('detects tampering in signed e-prescriptions', () => {
    const base = {
      rxNumber: 'PAMCH-RX-2026-TEST',
      doctorRegistrationNo: 'RAJ-AYU-1234',
      patientId: 'pat-1',
      issuedAtIso: '2026-01-01T00:00:00.000Z',
      items: [{ medicineName: 'Triphala Churna', dosage: '3g', quantity: 1 }],
    };
    const sig = cryptoSvc.signPrescription(base);
    const tamperedSig = cryptoSvc.signPrescription({
      ...base,
      items: [{ medicineName: 'Triphala Churna', dosage: '3g', quantity: 99 }],
    });
    expect(cryptoSvc.timingSafeEqualHex(sig, tamperedSig)).toBe(false);
  });

  it('verifies Razorpay webhook HMAC-SHA256 signatures', () => {
    const raw = JSON.stringify({ event: 'payment.captured', orderId: 'o1' });
    const secret = 'webhook_secret_test';
    const sig = require('crypto').createHmac('sha256', secret).update(raw).digest('hex');
    expect(cryptoSvc.verifyHmacSha256(raw, sig, secret)).toBe(true);
    expect(cryptoSvc.verifyHmacSha256(raw, 'bad_sig', secret)).toBe(false);
  });

  it('redacts sensitive PII and secrets from audit metadata', () => {
    const out = redactSensitive({
      action: 'TEST',
      password: 'secret',
      symptoms: 'chest pain',
      phone: '+919999999999',
      otp: '123456',
    });
    expect(out?.password).toBe('[REDACTED]');
    expect(out?.symptoms).toBe('[REDACTED]');
    expect(out?.phone).toBe('[REDACTED]');
    expect(out?.otp).toBe('[REDACTED]');
    expect(out?.action).toBe('TEST');
  });
});
