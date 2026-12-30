import { consultationIntakeSchema } from '@pamch/schemas';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ConsultationsService } from '../src/modules/consultations/consultations.service';
import { CryptoService } from '../src/common/crypto.service';
import type { AuthenticatedUser } from '@pamch/shared-types';

describe('ConsultationsService (ASU Telemedicine Guidelines 2020)', () => {
  const crypto = new CryptoService();
  const audit = { log: jest.fn().mockResolvedValue(undefined) };

  const makePrisma = (overrides: Record<string, any> = {}) => ({
    consent: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'c1',
        userId: 'pat-user',
        granted: true,
        withdrawnAt: null,
      }),
    },
    patientProfile: {
      upsert: jest.fn().mockResolvedValue({ id: 'pat-prof-1', userId: 'pat-user' }),
    },
    doctorProfile: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'doc-prof-1',
        userId: 'doc-user',
        registrationNo: 'REG-1',
        qualification: 'BAMS',
        isVerifiedByAdmin: true,
      }),
    },
    consultation: {
      create: jest.fn().mockImplementation(async ({ data }) => ({ id: 'cons-1', ...data })),
      findUnique: jest.fn().mockResolvedValue({
        id: 'cons-1',
        patientId: 'pat-prof-1',
        doctorId: 'doc-prof-1',
        emergencyTriaged: false,
        recordingEnabled: false,
        patientAgeYears: 30,
        symptomsEnc: crypto.encryptField('mild cough'),
        allergiesEnc: crypto.encryptField('none'),
        currentMedicinesEnc: crypto.encryptField('none'),
        patient: { userId: 'pat-user', user: { fullName: 'Patient A' } },
        doctor: {
          userId: 'doc-user',
          registrationNo: 'REG-1',
          qualification: 'BAMS',
          user: { fullName: 'Dr A' },
        },
        clinicalNotes: [],
        prescription: null,
      }),
      update: jest.fn().mockResolvedValue({}),
    },
    ...overrides,
  });

  const patientUser: AuthenticatedUser = {
    id: 'pat-user',
    email: null,
    phone: '+919999999999',
    fullName: 'Patient A',
    roles: ['PATIENT'],
    mfaEnabled: false,
  };

  it('halts intake and directs to 108/112 on emergency symptoms with zero fee', async () => {
    const prisma = makePrisma();
    const svc = new ConsultationsService(prisma as any, crypto, audit as any);
    const res = await svc.submitIntake(patientUser, {
      duration: '2 days', symptoms: 'Severe chest pain',
      allergies: 'None',
      currentMedicines: 'None',
      isPregnantOrBreastfeeding: false,
      patientAgeYears: 45,
      patientIdentityConfirmed: true,
      emergencyChestPain: true,
      emergencyBreathingDifficulty: false,
      emergencySevereBleeding: false,
      emergencyUnconsciousOrStroke: false,
      emergencySuicidalThoughts: false,
      consentId: 'c1',
    });
    expect(res.outcome).toBe('EMERGENCY_STOP');
    expect(res.feePaise).toBe(0);
    expect(res.message).toContain('108');
    expect(res.message).toContain('112');
  });

  it('blocks under-18 consultations without guardian name', async () => {
    const svc = new ConsultationsService(makePrisma() as any, crypto, audit as any);
    await expect(
      svc.submitIntake(patientUser, {
        duration: '2 days', symptoms: 'Fever',
        allergies: 'None',
        currentMedicines: 'None',
        isPregnantOrBreastfeeding: false,
        patientAgeYears: 12,
        patientIdentityConfirmed: true,
        emergencyChestPain: false,
        emergencyBreathingDifficulty: false,
        emergencySevereBleeding: false,
        emergencyUnconsciousOrStroke: false,
        emergencySuicidalThoughts: false,
        consentId: 'c1',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks students from starting consultation intake as patients or consulting', async () => {
    const svc = new ConsultationsService(makePrisma() as any, crypto, audit as any);
    const student: AuthenticatedUser = { ...patientUser, id: 'stu-1', roles: ['STUDENT'] };
    await expect(
      svc.submitIntake(student, {
        duration: '2 days', symptoms: 'Headache',
        allergies: 'None',
        currentMedicines: 'None',
        isPregnantOrBreastfeeding: false,
        patientAgeYears: 20,
        patientIdentityConfirmed: true,
        emergencyChestPain: false,
        emergencyBreathingDifficulty: false,
        emergencySevereBleeding: false,
        emergencyUnconsciousOrStroke: false,
        emergencySuicidalThoughts: false,
        consentId: 'c1',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('blocks IDOR access when a different patient requests consultation by ID', async () => {
    const svc = new ConsultationsService(makePrisma() as any, crypto, audit as any);
    const attacker: AuthenticatedUser = { ...patientUser, id: 'other-user' };
    await expect(svc.getById('cons-1', attacker)).rejects.toThrow(ForbiddenException);
  });

  it('blocks unverified doctors from issuing prescriptions', async () => {
    const prisma = makePrisma({
      doctorProfile: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'doc-prof-1',
          userId: 'doc-user',
          isVerifiedByAdmin: false,
        }),
      },
    });
    const svc = new ConsultationsService(prisma as any, crypto, audit as any);
    const doc: AuthenticatedUser = { ...patientUser, id: 'doc-user', roles: ['DOCTOR'] };
    await expect(
      svc.issuePrescription('cons-1', doc, {
        diagnosis: 'Vata imbalance',
        items: [
          { medicineName: 'Triphala', dosage: '3g', frequency: 'HS', durationDays: 7, quantity: 1 },
        ],
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('keeps recordingEnabled strictly false for video tokens', async () => {
    const svc = new ConsultationsService(makePrisma() as any, crypto, audit as any);
    const tok = await svc.issueVideoToken('cons-1', patientUser);
    expect(tok.recordingEnabled).toBe(false);
  });

  it('only lets a verified doctor claim an available room and rejects concurrent claims', async () => {
    const doc: AuthenticatedUser = { ...patientUser, id: 'doc-user', roles: ['DOCTOR'] };
    const consultation = {
      findUnique: jest.fn().mockResolvedValue({ status: 'WAITING', doctorId: null }),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    };
    const svc = new ConsultationsService(makePrisma({ consultation }) as any, crypto, audit as any);
    await expect(svc.issueVideoToken('cons-1', doc)).rejects.toThrow(ForbiddenException);
    expect(consultation.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'cons-1',
          OR: [{ doctorId: null }, { doctorId: 'doc-prof-1' }],
        }),
      }),
    );
    consultation.findUnique.mockResolvedValue({ status: 'COMPLETED', doctorId: 'doc-prof-1' });
    await expect(svc.issueVideoToken('cons-1', doc)).rejects.toThrow('ended');
    expect(consultation.updateMany).toHaveBeenCalledTimes(1);
  });

  it('targets call setup to the current session and ends polling after hangup', async () => {
    const session = 'patient-session';
    const state = { target: session, description: { type: 'offer', sdp: 'test' }, candidates: [] };
    const room = {
      status: 'ACTIVE',
      patient: { userId: patientUser.id },
      doctor: { userId: 'doc-user', isVerifiedByAdmin: true },
      rtcPeers: [
        { role: 'PATIENT', session, updatedAt: new Date() },
        {
          role: 'DOCTOR',
          session: 'doctor-session',
          updatedAt: new Date(),
          signalEnc: crypto.encryptField(JSON.stringify(state)),
        },
      ],
    };
    const prisma = makePrisma({ consultation: { findUnique: jest.fn().mockResolvedValue(room) } });
    const svc = new ConsultationsService(prisma as any, crypto, audit as any);
    const sync = (body: object) => svc.postRtcSignal('cons-1', patientUser, body);
    const first = await sync({ session });
    expect(first.state).toEqual(state);
    expect((await sync({ session, seen: first.version })).state).toBeNull();
    expect(await sync({ session: 'old-session' })).toEqual({ replaced: true });
    await expect(sync({ session, state })).rejects.toThrow(BadRequestException);
    await expect(svc.postRtcSignal('cons-1', { ...patientUser, id: 'other' }, {})).rejects.toThrow(
      ForbiddenException,
    );
    room.status = 'COMPLETED';
    expect(await sync({ session })).toEqual({ ended: true });
  });

  it('supplies TURN over UDP and TLS without exposing the Metered API key', async () => {
    const env = process.env;
    process.env = {
      ...env,
      METERED_TURN_DOMAIN: 'example.metered.live',
      METERED_TURN_API_KEY: 'test-key',
    };
    const relay = { username: 'temporary', credential: 'temporary-password' };
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(
        Response.json([
          { ...relay, urls: 'turn:relay.metered.ca:80' },
          { ...relay, urls: 'turns:relay.metered.ca:443?transport=tcp' },
          { ...relay, urls: 'https://invalid.example' },
        ]),
      )
      .mockRejectedValueOnce(new Error('unavailable'));
    try {
      const service = new ConsultationsService(makePrisma() as any, crypto, audit as any);
      const result = await service.issueVideoToken('cons-1', patientUser);
      expect(result.iceServers).toHaveLength(3);
      expect(JSON.stringify(result)).not.toContain('test-key');
      expect((await service.issueVideoToken('cons-1', patientUser)).iceServers).toHaveLength(1);
    } finally {
      fetchMock.mockRestore();
      process.env = env;
    }
  });
});

describe('Patient intake validation', () => {
  const valid = {
    symptoms:'Headache', duration:'2 days', medicalHistory:'Not sure', currentMedicines:'None',
    allergies:'None', isPregnantOrBreastfeeding:false, patientAgeYears:25, patientIdentityConfirmed:true,
    emergencyChestPain:false, emergencyBreathingDifficulty:false, emergencySevereBleeding:false,
    emergencyUnconsciousOrStroke:false, emergencySuicidalThoughts:false,
    consentId:'77c1acda-47b4-4224-9ab0-b0468b625abc',
  };
  it('requires explicit safety and history answers and a valid patient age', () => {
    expect(consultationIntakeSchema.safeParse(valid).success).toBe(true);
    for (const key of Object.keys(valid)) {
      expect(consultationIntakeSchema.safeParse({...valid,[key]:undefined}).success).toBe(false);
    }
    for (const age of ['', null, -1, 120.5, 121]) {
      expect(consultationIntakeSchema.safeParse({...valid,patientAgeYears:age}).success).toBe(false);
    }
  });
  it('requires both guardian fields before age 18', () => {
    const minor={...valid,patientAgeYears:17,guardianName:'Test Guardian'};
    expect(consultationIntakeSchema.safeParse(minor).success).toBe(false);
    expect(consultationIntakeSchema.safeParse({...minor,guardianRelation:'Parent'}).success).toBe(true);
    expect(consultationIntakeSchema.safeParse({...valid,patientAgeYears:18}).success).toBe(true);
  });
});
