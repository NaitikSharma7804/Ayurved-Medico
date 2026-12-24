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
        doctor: { userId: 'doc-user', registrationNo: 'REG-1', qualification: 'BAMS', user: { fullName: 'Dr A' } },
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
      symptoms: 'Severe chest pain',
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
        symptoms: 'Fever',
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
        symptoms: 'Headache',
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
});
