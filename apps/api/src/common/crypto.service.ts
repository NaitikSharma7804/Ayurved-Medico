import { Injectable, Optional, Inject } from '@nestjs/common';
import * as crypto from 'crypto';
import { hash as argon2Hash, verify as argon2Verify } from '@node-rs/argon2';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

@Injectable()
export class CryptoService {
  private readonly encryptionKey: Buffer;
  private readonly legacyEncryptionKey?: Buffer;
  private readonly rxSecret: string;

  static forSignaling() {
    return new CryptoService(process.env.RTC_ENCRYPTION_KEY);
  }

  constructor(@Optional() @Inject('FIELD_ENCRYPTION_KEY') override?: string) {
    const isProd = process.env.NODE_ENV === 'production';
    const envKey = override || process.env.APP_ENCRYPTION_KEY;
    if (!envKey && isProd) {
      console.error(
        '[SECURITY WARNING] APP_ENCRYPTION_KEY is not set in production. Using legacy key ONLY for backward compatibility until safe re-encryption migration is completed.',
      );
    }
    const keyHex =
      envKey || '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const raw = Buffer.from(keyHex, 'hex');
    this.encryptionKey =
      raw.length === 32 ? raw : crypto.createHash('sha256').update(keyHex).digest();

    const legacyHex = !override ? process.env.APP_ENCRYPTION_KEY_LEGACY : undefined;
    if (legacyHex) {
      const legacyRaw = Buffer.from(legacyHex, 'hex');
      this.legacyEncryptionKey =
        legacyRaw.length === 32
          ? legacyRaw
          : crypto.createHash('sha256').update(legacyHex).digest();
    }

    const rxEnv = process.env.PRESCRIPTION_SIGNING_SECRET;
    if (!rxEnv && isProd) {
      console.error(
        '[SECURITY WARNING] PRESCRIPTION_SIGNING_SECRET is not set in production. Set a strong random secret after backing up existing prescription hashes.',
      );
    }
    this.rxSecret = rxEnv || 'dev-only-rx-signing-secret-change-me';
  }

  // ---- Password Hashing (Argon2id) ----
  async hashPassword(password: string): Promise<string> {
    return argon2Hash(password, {
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  }

  async verifyPassword(passwordHash: string, password: string): Promise<boolean> {
    try {
      return await argon2Verify(passwordHash, password);
    } catch {
      return false;
    }
  }

  // ---- One-way SHA-256 hash (for OTPs, refresh tokens, IPs) ----
  sha256(value: string): string {
    return crypto.createHash('sha256').update(value).digest('hex');
  }

  timingSafeEqualHex(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }

  randomToken(bytes = 32): string {
    return crypto.randomBytes(bytes).toString('base64url');
  }

  generateNumericOtp(digits = 6): string {
    const max = 10 ** digits;
    const num = crypto.randomInt(0, max);
    return num.toString().padStart(digits, '0');
  }

  // ---- Field-level AES-256-GCM Encryption (clinical data) ----
  encryptField(plaintext: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.encryptionKey, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
  }

  decryptField(ciphertext: string): string {
    const parts = ciphertext.split('.');
    if (parts.length !== 3) {
      throw new Error('Malformed encrypted payload');
    }
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, 'base64');
    const tag = Buffer.from(tagB64, 'base64');
    const data = Buffer.from(dataB64, 'base64');

    const tryDecrypt = (key: Buffer) => {
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    };

    try {
      return tryDecrypt(this.encryptionKey);
    } catch (err) {
      if (this.legacyEncryptionKey) {
        return tryDecrypt(this.legacyEncryptionKey);
      }
      throw err;
    }
  }

  // ---- Prescription Tamper-Evident HMAC Signature ----
  signPrescription(payload: {
    rxNumber: string;
    doctorRegistrationNo: string;
    patientId: string;
    issuedAtIso: string;
    items: Array<{ medicineName: string; dosage: string; quantity: number }>;
  }): string {
    const canonical = JSON.stringify(payload);
    return crypto.createHmac('sha256', this.rxSecret).update(canonical).digest('hex');
  }

  // ---- Razorpay Webhook HMAC-SHA256 Verification ----
  verifyHmacSha256(rawBody: string, signature: string, secret: string): boolean {
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    return this.timingSafeEqualHex(expected, signature);
  }

  // ---- RFC 6238 TOTP MFA (no fragile external dependency) ----
  generateTotpSecret(): string {
    const bytes = crypto.randomBytes(20);
    return this.encodeBase32(bytes);
  }

  verifyTotp(secretBase32: string, code: string, windowSteps = 1): boolean {
    if (!/^\d{6}$/.test(code)) return false;
    const counter = Math.floor(Date.now() / 1000 / 30);
    for (let offset = -windowSteps; offset <= windowSteps; offset++) {
      const expected = this.generateTotpAt(secretBase32, counter + offset);
      if (this.timingSafeEqualHex(expected, code)) return true;
    }
    return false;
  }

  generateTotpAt(secretBase32: string, counter: number): string {
    const key = this.decodeBase32(secretBase32);
    const buf = Buffer.alloc(8);
    buf.writeBigUInt64BE(BigInt(counter));
    const hmac = crypto.createHmac('sha1', key).update(buf).digest();
    const offset = hmac[hmac.length - 1] & 0x0f;
    const bin =
      ((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff);
    return (bin % 1_000_000).toString().padStart(6, '0');
  }

  private encodeBase32(buf: Buffer): string {
    let bits = 0;
    let value = 0;
    let output = '';
    for (const byte of buf) {
      value = (value << 8) | byte;
      bits += 8;
      while (bits >= 5) {
        output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) {
      output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
    }
    return output;
  }

  private decodeBase32(str: string): Buffer {
    const clean = str.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
    let bits = 0;
    let value = 0;
    const bytes: number[] = [];
    for (const char of clean) {
      const idx = BASE32_ALPHABET.indexOf(char);
      if (idx === -1) throw new Error('Invalid base32 character');
      value = (value << 5) | idx;
      bits += 5;
      if (bits >= 8) {
        bytes.push((value >>> (bits - 8)) & 0xff);
        bits -= 8;
      }
    }
    return Buffer.from(bytes);
  }
}
