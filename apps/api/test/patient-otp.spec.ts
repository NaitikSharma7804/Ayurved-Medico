import { otpVerifySchema } from '@pamch/schemas';
import { AuthService } from '../src/modules/auth/auth.service';
import { CryptoService } from '../src/common/crypto.service';
import { RateLimitService } from '../src/common/rate-limit.service';

describe('Patient OTP', () => {
  const phone = '+919876543210';
  const code = '123456';
  const crypto = new CryptoService();
  const patient = { id: '1', isActive: true, roles: [{role: {code: 'PATIENT'}}], passwordHash: 'legacy' };
  function setup() {
    const challenge = { id: 'otp', codeHash: crypto.sha256(phone + ':' + code),
      attempts: 0, maxAttempts: 5, expiresAt: new Date(Date.now() + 300000) };
    const db = {
      otpChallenge: { findFirst: jest.fn().mockResolvedValue(challenge),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      user: { findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn().mockResolvedValue(patient),
        create: jest.fn().mockResolvedValue(patient) },
      role: { findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'patient' }) },
    };
    const service = new AuthService(db as any, crypto, {} as any, {log: jest.fn()} as any, new RateLimitService());
    jest.spyOn(service as any, 'issueSessionTokens').mockResolvedValue({ user: patient });
    return {service, db, challenge};
  }

  it('requires age and location before creating a patient, without password or email', async () => {
    const {service, db} = setup();
    expect(await service.verifyOtp(phone, code, 'web')).toEqual({registrationRequired:true});
    expect(db.otpChallenge.updateMany).not.toHaveBeenCalled();
    const location = {state:'Rajasthan', district:'Sri Ganganagar', city:'Morjandkhari'};
    const profile = {fullName:'Test Patient', ...location};
    await expect(service.verifyOtp(phone,code,'web',profile)).rejects.toThrow('age');
    expect(db.user.create).not.toHaveBeenCalled();
    expect(db.otpChallenge.updateMany).not.toHaveBeenCalled();
    const details = otpVerifySchema.parse({phone:'9876543210', code, ...profile, ageYears:'32'});
    expect(details.phone).toBe(phone);
    await service.verifyOtp(phone,code,'web',details);
    const data = db.user.create.mock.calls[0][0].data;
    expect(data.email).toBeNull();
    expect(data.passwordHash).toBeUndefined();
    expect(data.patientProfile.create).toMatchObject(location);
  });

  it('accepts a returning patient by OTP only and rejects a concurrent replay', async () => {
    const {service, db} = setup();
    db.user.findMany.mockResolvedValue([patient]);
    await expect(service.loginWithEmail('test@example.org','password','web')).rejects.toThrow('Invalid');
    expect(await service.verifyOtp(phone,code,'web')).toEqual({user:patient});
    db.otpChallenge.updateMany.mockResolvedValue({count:0});
    await expect(service.verifyOtp(phone,code,'web')).rejects.toThrow('new OTP');
  });

  it('blocks staff and expired codes', async () => {
    const {service, db, challenge} = setup();
    db.user.findMany.mockResolvedValue([{...patient,roles:[{role:{code:'DOCTOR'}}]}]);
    await expect(service.verifyOtp(phone,code,'web')).rejects.toThrow('Staff');
    challenge.expiresAt = new Date(0);
    await expect(service.verifyOtp(phone,code,'web')).rejects.toThrow('expired');
  });

  if (process.env.FIREBASE_AUTH_EMULATOR_HOST === '127.0.0.1:9099') {
    it('checks a phone sign-in with the local Firebase Auth emulator', async () => {
      const { service, db } = setup();
      const base = 'http://127.0.0.1:9099';
      const post = async (action: string, body: object) => {
        const response = await fetch(base + '/identitytoolkit.googleapis.com/v1/accounts:' + action + '?key=demo', {
          method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body),
        });
        expect(response.ok).toBe(true);
        return response.json();
      };
      const {sessionInfo} = await post('sendVerificationCode', {phoneNumber:phone});
      const {verificationCodes} = await (await fetch(base + '/emulator/v1/projects/demo-pamch/verificationCodes')).json();
      const entry = verificationCodes.find((item: {sessionInfo: string}) => item.sessionInfo === sessionInfo);
      const {idToken} = await post('signInWithPhoneNumber', {sessionInfo,code:entry.code});
      const env = process.env;
      process.env = {...env, SMS_PROVIDER:'firebase', FIREBASE_PROJECT_ID:'demo-pamch'};
      try {
        const verify = (number: string) => service.verifyOtp(number, '', 'web', {}, undefined, undefined, idToken);
        await expect(verify('+919876543211')).rejects.toThrow('invalid');
        await expect(service.verifyOtp(phone, code, 'web')).rejects.toThrow('Firebase');
        expect(await verify(phone)).toEqual({ registrationRequired:true });
        db.user.findMany.mockResolvedValue([patient]);
        Object.assign(db.otpChallenge,{ createMany: jest.fn().mockResolvedValueOnce({count:1}).mockResolvedValue({count:0}) });
        expect(await verify(phone)).toEqual({user:patient});
        await expect(verify(phone)).rejects.toThrow('new OTP');
      } finally { process.env = env; }
    });
  }
});
