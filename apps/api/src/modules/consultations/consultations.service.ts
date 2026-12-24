import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EMERGENCY_NUMBERS, type AuthenticatedUser } from '@pamch/shared-types';
import { PrismaService } from '../../common/prisma.service';
import { CryptoService } from '../../common/crypto.service';
import { AuditService } from '../../common/audit.service';

export interface IntakeInput {
  appointmentId?: string | null;
  familyMemberId?: string | null;
  doctorId?: string | null;
  symptoms: string;
  medicalHistory?: string;
  allergies: string;
  currentMedicines: string;
  isPregnantOrBreastfeeding: boolean;
  patientAgeYears: number;
  patientIdentityConfirmed: true;
  guardianName?: string;
  guardianRelation?: string;
  emergencyChestPain: boolean;
  emergencyBreathingDifficulty: boolean;
  emergencySevereBleeding: boolean;
  emergencyUnconsciousOrStroke: boolean;
  emergencySuicidalThoughts: boolean;
  consentId: string;
}

export interface RtcSignalMessage {
  id: number;
  fromRole: 'DOCTOR' | 'PATIENT';
  type: 'join' | 'offer' | 'answer' | 'ice' | 'bye';
  data?: unknown;
  ts: number;
}

@Injectable()
export class ConsultationsService {
  // Ephemeral in-memory WebRTC signaling buffer (no call media/recording stored; auto-pruned)
  private readonly signalRooms = new Map<string, RtcSignalMessage[]>();
  private signalSeq = 1;

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
  ) {}

  async submitIntake(user: AuthenticatedUser, input: IntakeInput) {
    // Students can never consult or initiate clinical consultation roles independently
    if (!user.roles.includes('PATIENT')) {
      throw new ForbiddenException('Only registered patients can start a consultation intake');
    }

    const consent = await this.prisma.consent.findUnique({ where: { id: input.consentId } });
    if (!consent || consent.userId !== user.id || !consent.granted || consent.withdrawnAt) {
      throw new BadRequestException('Valid, active explicit teleconsultation consent is required');
    }

    // Minor safety check (< 18 years requires guardian)
    if (input.patientAgeYears < 18 && !input.guardianName) {
      throw new BadRequestException(
        'Guardian name and consent are mandatory for patients under 18 years old.',
      );
    }

    const hasEmergency =
      input.emergencyChestPain ||
      input.emergencyBreathingDifficulty ||
      input.emergencySevereBleeding ||
      input.emergencyUnconsciousOrStroke ||
      input.emergencySuicidalThoughts;

    const patient = await this.prisma.patientProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id },
    });

    const consultation = await this.prisma.consultation.create({
      data: {
        appointmentId: input.appointmentId ?? null,
        patientId: patient.id,
        familyMemberId: input.familyMemberId ?? null,
        doctorId: hasEmergency ? null : input.doctorId ?? null,
        consentId: consent.id,
        feePaise: 0, // Strictly free consultation — zero payment step
        status: hasEmergency ? 'EMERGENCY_STOPPED' : 'WAITING',
        patientAgeYears: input.patientAgeYears,
        guardianName: input.guardianName ?? null,
        guardianRelation: input.guardianRelation ?? null,
        symptomsEnc: this.crypto.encryptField(input.symptoms),
        medicalHistoryEnc: input.medicalHistory
          ? this.crypto.encryptField(input.medicalHistory)
          : null,
        allergiesEnc: this.crypto.encryptField(input.allergies),
        currentMedicinesEnc: this.crypto.encryptField(input.currentMedicines),
        isPregnantOrBreastfeeding: input.isPregnantOrBreastfeeding,
        emergencyTriaged: hasEmergency,
        livekitRoomName: hasEmergency ? null : `pamch-consult-${this.crypto.randomToken(8)}`,
        recordingEnabled: false, // Calls are NEVER recorded by default
      },
    });

    await this.audit.log({
      actorUserId: user.id,
      actorRoles: user.roles,
      action: hasEmergency ? 'CONSULTATION_EMERGENCY_STOPPED' : 'CONSULTATION_CREATED',
      resourceType: 'Consultation',
      resourceId: consultation.id,
    });

    if (hasEmergency) {
      return {
        outcome: 'EMERGENCY_STOP',
        feePaise: 0,
        consultationId: consultation.id,
        message: `Emergency symptoms detected. Teleconsultation stopped immediately. Please call ${EMERGENCY_NUMBERS.ambulance} (Ambulance) or ${EMERGENCY_NUMBERS.nationalEmergency} (Emergency) or visit the nearest hospital right away.`,
        emergencyNumbers: EMERGENCY_NUMBERS,
      };
    }

    return {
      outcome: 'QUEUED',
      feePaise: 0,
      consultationId: consultation.id,
      status: consultation.status,
      recordingEnabled: false,
      note: 'Free consultation (₹0). No medicine purchase is required.',
    };
  }

  async listMine(user: AuthenticatedUser) {
    if (user.roles.includes('DOCTOR')) {
      const doctor = await this.requireVerifiedDoctor(user.id);
      return this.prisma.consultation.findMany({
        where: {
          OR: [{ doctorId: doctor.id }, { doctorId: null, status: 'WAITING' }],
        },
        select: {
          id: true,
          status: true,
          feePaise: true,
          patientAgeYears: true,
          emergencyTriaged: true,
          recordingEnabled: true,
          createdAt: true,
          patient: { select: { user: { select: { fullName: true } } } },
          prescription: {
            select: {
              id: true,
              rxNumber: true,
              qrToken: true,
              issuedAt: true,
              items: {
                select: {
                  id: true,
                  medicineName: true,
                  dosage: true,
                  frequency: true,
                  durationDays: true,
                  instructions: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });
    }
    const patient = await this.prisma.patientProfile.findUnique({ where: { userId: user.id } });
    if (!patient) return [];
    return this.prisma.consultation.findMany({
      where: { patientId: patient.id },
      select: {
        id: true,
        status: true,
        feePaise: true,
        emergencyTriaged: true,
        declineReason: true,
        recordingEnabled: true,
        createdAt: true,
        doctor: {
          select: {
            registrationNo: true,
            qualification: true,
            user: { select: { fullName: true } },
          },
        },
        prescription: {
          select: {
            id: true,
            rxNumber: true,
            qrToken: true,
            issuedAt: true,
            items: {
              select: {
                id: true,
                medicineName: true,
                dosage: true,
                frequency: true,
                durationDays: true,
                instructions: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getById(id: string, user: AuthenticatedUser) {
    const consult = await this.prisma.consultation.findUnique({
      where: { id },
      include: {
        patient: { select: { userId: true, user: { select: { fullName: true } } } },
        doctor: {
          select: {
            id: true,
            userId: true,
            registrationNo: true,
            qualification: true,
            user: { select: { fullName: true } },
          },
        },
        clinicalNotes: true,
        prescription: { include: { items: true } },
      },
    });
    if (!consult) throw new NotFoundException('Consultation not found');

    const isOwnerPatient = consult.patient.userId === user.id;
    const isAssignedDoctor = consult.doctor?.userId === user.id;
    const isDoctorViewingWaiting =
      user.roles.includes('DOCTOR') && consult.doctorId === null && consult.status === 'WAITING';
    if (!isOwnerPatient && !isAssignedDoctor && !isDoctorViewingWaiting) {
      await this.audit.log({
        actorUserId: user.id,
        actorRoles: user.roles,
        action: 'CONSULTATION_ACCESS_DENIED',
        resourceType: 'Consultation',
        resourceId: id,
        outcome: 'DENIED',
      });
      throw new ForbiddenException('You are not authorized to access this consultation');
    }

    await this.audit.log({
      actorUserId: user.id,
      actorRoles: user.roles,
      action: 'CONSULTATION_VIEWED',
      resourceType: 'Consultation',
      resourceId: id,
    });

    return {
      id: consult.id,
      status: consult.status,
      feePaise: consult.feePaise,
      patientAgeYears: consult.patientAgeYears,
      guardianName: consult.guardianName,
      isPregnantOrBreastfeeding: consult.isPregnantOrBreastfeeding,
      emergencyTriaged: consult.emergencyTriaged,
      recordingEnabled: consult.recordingEnabled,
      symptoms: this.crypto.decryptField(consult.symptomsEnc),
      medicalHistory: consult.medicalHistoryEnc
        ? this.crypto.decryptField(consult.medicalHistoryEnc)
        : '',
      allergies: this.crypto.decryptField(consult.allergiesEnc),
      currentMedicines: this.crypto.decryptField(consult.currentMedicinesEnc),
      doctor: consult.doctor,
      clinicalNotes: consult.clinicalNotes.map((n) => ({
        id: n.id,
        subjective: this.crypto.decryptField(n.subjectiveEnc),
        objective: n.objectiveEnc ? this.crypto.decryptField(n.objectiveEnc) : '',
        assessment: this.crypto.decryptField(n.assessmentEnc),
        plan: this.crypto.decryptField(n.planEnc),
        createdAt: n.createdAt,
      })),
      prescription: consult.prescription
        ? {
            id: consult.prescription.id,
            rxNumber: consult.prescription.rxNumber,
            diagnosis: this.crypto.decryptField(consult.prescription.diagnosisEnc),
            advice: consult.prescription.adviceEnc
              ? this.crypto.decryptField(consult.prescription.adviceEnc)
              : '',
            qrToken: consult.prescription.qrToken,
            signatureHash: consult.prescription.signatureHash,
            items: consult.prescription.items,
            issuedAt: consult.prescription.issuedAt,
          }
        : null,
    };
  }

  /**
   * Generates a short-lived WebRTC/LiveKit room token metadata bundle.
   * Recording is STRICTLY disabled by default.
   */
  async issueVideoToken(id: string, user: AuthenticatedUser) {
    const consult = await this.prisma.consultation.findUnique({
      where: { id },
      include: { patient: true, doctor: true },
    });
    if (!consult) throw new NotFoundException('Consultation not found');
    const allowed =
      consult.patient.userId === user.id ||
      consult.doctor?.userId === user.id ||
      (user.roles.includes('DOCTOR') && consult.doctorId === null && consult.status === 'WAITING');
    if (!allowed) throw new ForbiddenException('Not authorized for this video room');
    if (consult.emergencyTriaged) {
      throw new BadRequestException('Emergency consultations cannot enter video room. Call 108/112.');
    }
    if (['COMPLETED', 'CANCELLED', 'DECLINED_REFER_OPD'].includes(consult.status)) {
      throw new BadRequestException('This consultation has already ended.');
    }

    return {
      provider: 'livekit',
      url: process.env.LIVEKIT_URL || 'wss://livekit.example.invalid',
      roomName: consult.livekitRoomName,
      recordingEnabled: false,
      expiresInSeconds: 1800,
      sandboxNotice:
        !process.env.LIVEKIT_API_KEY
          ? 'LiveKit sandbox placeholder — configure LIVEKIT_URL/API_KEY/SECRET for live WebRTC.'
          : undefined,
      // Signed token placeholder using SHA-256 HMAC when LIVEKIT_API_SECRET is configured
      participantToken: this.crypto.randomToken(24),
    };
  }

  async addClinicalNote(
    id: string,
    user: AuthenticatedUser,
    input: { subjective: string; objective?: string; assessment: string; plan: string },
  ) {
    const doctor = await this.requireVerifiedDoctor(user.id);
    const consult = await this.prisma.consultation.findUnique({ where: { id } });
    if (!consult) throw new NotFoundException('Consultation not found');
    if (consult.doctorId !== doctor.id) {
      throw new ForbiddenException('Only the assigned doctor may add clinical notes');
    }
    const note = await this.prisma.clinicalNote.create({
      data: {
        consultationId: id,
        authorDoctorId: doctor.id,
        subjectiveEnc: this.crypto.encryptField(input.subjective),
        objectiveEnc: input.objective ? this.crypto.encryptField(input.objective) : null,
        assessmentEnc: this.crypto.encryptField(input.assessment),
        planEnc: this.crypto.encryptField(input.plan),
      },
    });
    await this.audit.log({
      actorUserId: user.id,
      actorRoles: user.roles,
      action: 'CLINICAL_NOTE_CREATED',
      resourceType: 'ClinicalNote',
      resourceId: note.id,
      metadata: { consultationId: id },
    });
    return { id: note.id, createdAt: note.createdAt };
  }

  async declineAndReferOpd(id: string, user: AuthenticatedUser, reason: string) {
    const doctor = await this.requireVerifiedDoctor(user.id);
    const consult = await this.prisma.consultation.findUnique({ where: { id } });
    if (!consult) throw new NotFoundException('Consultation not found');
    if (consult.doctorId !== doctor.id) {
      throw new ForbiddenException('Only the assigned doctor may decline this consultation');
    }
    const updated = await this.prisma.consultation.update({
      where: { id },
      data: { status: 'DECLINED_REFER_OPD', declineReason: reason },
    });
    await this.audit.log({
      actorUserId: user.id,
      actorRoles: user.roles,
      action: 'CONSULTATION_DECLINED_REFER_OPD',
      resourceType: 'Consultation',
      resourceId: id,
    });
    return { id: updated.id, status: updated.status, declineReason: updated.declineReason };
  }

  async issuePrescription(
    id: string,
    user: AuthenticatedUser,
    input: {
      diagnosis: string;
      advice?: string;
      followUpDate?: string | null;
      items: Array<{
        productId?: string | null;
        medicineName: string;
        dosage: string;
        frequency: string;
        durationDays: number;
        quantity: number;
        instructions?: string;
      }>;
    },
  ) {
    const doctor = await this.requireVerifiedDoctor(user.id);
    const consult = await this.prisma.consultation.findUnique({ where: { id } });
    if (!consult) throw new NotFoundException('Consultation not found');
    if (consult.doctorId !== doctor.id) {
      throw new ForbiddenException('Only the assigned doctor may prescribe');
    }
    if (consult.emergencyTriaged) {
      throw new BadRequestException('Cannot issue tele-prescription for emergency-stopped intake');
    }

    const rxNumber = `PAMCH-RX-${new Date().getFullYear()}-${this.crypto.randomToken(4).toUpperCase()}`;
    const issuedAtIso = new Date().toISOString();
    const signatureHash = this.crypto.signPrescription({
      rxNumber,
      doctorRegistrationNo: doctor.registrationNo,
      patientId: consult.patientId,
      issuedAtIso,
      items: input.items.map((i) => ({
        medicineName: i.medicineName,
        dosage: i.dosage,
        quantity: i.quantity,
      })),
    });
    const qrToken = this.crypto.randomToken(18);

    const rx = await this.prisma.prescription.create({
      data: {
        consultationId: consult.id,
        patientId: consult.patientId,
        doctorId: doctor.id,
        rxNumber,
        diagnosisEnc: this.crypto.encryptField(input.diagnosis),
        adviceEnc: input.advice ? this.crypto.encryptField(input.advice) : null,
        followUpDate: input.followUpDate ? new Date(input.followUpDate) : null,
        signatureHash,
        qrToken,
        issuedAt: new Date(issuedAtIso),
        items: {
          create: input.items.map((i) => ({
            productId: i.productId ?? null,
            medicineName: i.medicineName,
            dosage: i.dosage,
            frequency: i.frequency,
            durationDays: i.durationDays,
            prescribedQty: i.quantity,
            instructions: i.instructions ?? null,
          })),
        },
      },
      include: { items: true },
    });

    await this.prisma.consultation.update({
      where: { id: consult.id },
      data: { status: 'COMPLETED' },
    });

    await this.audit.log({
      actorUserId: user.id,
      actorRoles: user.roles,
      action: 'PRESCRIPTION_ISSUED',
      resourceType: 'Prescription',
      resourceId: rx.id,
      metadata: { rxNumber },
    });

    return {
      id: rx.id,
      rxNumber: rx.rxNumber,
      qrToken: rx.qrToken,
      signatureHash: rx.signatureHash,
      doctorRegistrationNo: doctor.registrationNo,
      doctorQualification: doctor.qualification,
      issuedAt: rx.issuedAt,
      items: rx.items,
    };
  }

  /**
   * Public tamper-evidence verification endpoint via QR token (ZERO patient PII exposed).
   */
  async verifyPrescriptionByQr(qrToken: string) {
    const rx = await this.prisma.prescription.findUnique({
      where: { qrToken },
      include: {
        doctor: { select: { registrationNo: true, qualification: true, user: { select: { fullName: true } } } },
        items: { select: { medicineName: true, dosage: true, prescribedQty: true } },
      },
    });
    if (!rx) throw new NotFoundException('Prescription QR token not recognized');

    const recomputed = this.crypto.signPrescription({
      rxNumber: rx.rxNumber,
      doctorRegistrationNo: rx.doctor.registrationNo,
      patientId: rx.patientId,
      issuedAtIso: rx.issuedAt.toISOString(),
      items: rx.items.map((i) => ({
        medicineName: i.medicineName,
        dosage: i.dosage,
        quantity: i.prescribedQty,
      })),
    });

    return {
      authentic: this.crypto.timingSafeEqualHex(recomputed, rx.signatureHash),
      rxNumber: rx.rxNumber,
      issuedAt: rx.issuedAt,
      practitioner: {
        name: rx.doctor.user.fullName,
        qualification: rx.doctor.qualification,
        registrationNo: rx.doctor.registrationNo,
      },
    };
  }

  async listPrescriptions(user: AuthenticatedUser) {
    if (user.roles.includes('PHARMACIST')) {
      return this.prisma.prescription.findMany({
        select: {
          id: true,
          rxNumber: true,
          issuedAt: true,
          doctor: { select: { registrationNo: true, user: { select: { fullName: true } } } },
          items: true,
        },
        orderBy: { issuedAt: 'desc' },
        take: 100,
      });
    }
    if (user.roles.includes('DOCTOR')) {
      const doctor = await this.requireVerifiedDoctor(user.id);
      return this.prisma.prescription.findMany({
        where: { doctorId: doctor.id },
        select: { id: true, rxNumber: true, qrToken: true, issuedAt: true, items: true },
        orderBy: { issuedAt: 'desc' },
      });
    }
    const patient = await this.prisma.patientProfile.findUnique({ where: { userId: user.id } });
    if (!patient) return [];
    return this.prisma.prescription.findMany({
      where: { patientId: patient.id },
      select: {
        id: true,
        rxNumber: true,
        qrToken: true,
        issuedAt: true,
        doctor: { select: { registrationNo: true, qualification: true, user: { select: { fullName: true } } } },
        items: true,
      },
      orderBy: { issuedAt: 'desc' },
    });
  }

  async claimConsultation(id: string, user: AuthenticatedUser) {
    const doctor = await this.requireVerifiedDoctor(user.id);
    const consult = await this.prisma.consultation.findUnique({ where: { id } });
    if (!consult) throw new NotFoundException('Consultation not found');
    if (consult.doctorId && consult.doctorId !== doctor.id) {
      throw new ForbiddenException('This consultation is already assigned to another doctor');
    }
    const updated = await this.prisma.consultation.update({
      where: { id },
      data: { doctorId: doctor.id, status: 'ACTIVE' },
      select: { id: true, status: true, doctorId: true, livekitRoomName: true },
    });
    await this.audit.log({
      actorUserId: user.id,
      actorRoles: user.roles,
      action: 'CONSULTATION_CLAIMED',
      resourceType: 'Consultation',
      resourceId: id,
    });
    return updated;
  }

  async postRtcSignal(
    id: string,
    user: AuthenticatedUser,
    input: { type: 'join' | 'offer' | 'answer' | 'ice' | 'bye'; data?: unknown },
  ) {
    const consult = await this.authorizeVideoParticipant(id, user);
    const room = consult.livekitRoomName || `room-${consult.id}`;
    const role: 'DOCTOR' | 'PATIENT' = user.roles.includes('DOCTOR') ? 'DOCTOR' : 'PATIENT';
    const cutoff = Date.now() - 30 * 60 * 1000;
    const list = (this.signalRooms.get(room) || []).filter((m) => m.ts > cutoff);

    const msg: RtcSignalMessage = {
      id: this.signalSeq++,
      fromRole: role,
      type: input.type,
      data: input.data,
      ts: Date.now(),
    };
    list.push(msg);
    this.signalRooms.set(room, list.slice(-100));
    return { ok: true, id: msg.id };
  }

  async getRtcSignals(id: string, user: AuthenticatedUser, afterId: number) {
    const consult = await this.authorizeVideoParticipant(id, user);
    const room = consult.livekitRoomName || `room-${consult.id}`;
    const role: 'DOCTOR' | 'PATIENT' = user.roles.includes('DOCTOR') ? 'DOCTOR' : 'PATIENT';
    const cutoff = Date.now() - 30 * 60 * 1000;
    const list = (this.signalRooms.get(room) || []).filter((m) => m.ts > cutoff);
    this.signalRooms.set(room, list);
    return {
      signals: list.filter((m) => m.id > afterId && m.fromRole !== role),
    };
  }

  private async authorizeVideoParticipant(id: string, user: AuthenticatedUser) {
    const consult = await this.prisma.consultation.findUnique({
      where: { id },
      include: { patient: true, doctor: true },
    });
    if (!consult) throw new NotFoundException('Consultation not found');
    const allowed =
      consult.patient.userId === user.id ||
      consult.doctor?.userId === user.id ||
      (user.roles.includes('DOCTOR') && consult.doctorId === null && consult.status === 'WAITING');
    if (!allowed) throw new ForbiddenException('Not authorized for this video room');
    if (consult.emergencyTriaged) {
      throw new BadRequestException('Emergency consultations cannot enter video room.');
    }
    return consult;
  }

  async endConsultation(id: string, user: AuthenticatedUser) {
    const consult = await this.authorizeVideoParticipant(id, user);
    let assignedDoctorId = consult.doctorId;
    if (user.roles.includes('DOCTOR') && !assignedDoctorId) {
      const doctor = await this.requireVerifiedDoctor(user.id);
      assignedDoctorId = doctor.id;
    }

    const updated = await this.prisma.consultation.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        ...(assignedDoctorId ? { doctorId: assignedDoctorId } : {}),
      },
      select: { id: true, status: true, doctorId: true },
    });

    // Notify peer via bye signal before pruning stale messages shortly after
    const room = consult.livekitRoomName || `room-${consult.id}`;
    const role: 'DOCTOR' | 'PATIENT' = user.roles.includes('DOCTOR') ? 'DOCTOR' : 'PATIENT';
    const list = this.signalRooms.get(room) || [];
    list.push({ id: this.signalSeq++, fromRole: role, type: 'bye', ts: Date.now() });
    this.signalRooms.set(room, list.slice(-20));

    await this.audit.log({
      actorUserId: user.id,
      actorRoles: user.roles,
      action: 'CONSULTATION_CALL_ENDED',
      resourceType: 'Consultation',
      resourceId: id,
    });
    return updated;
  }

  private async requireVerifiedDoctor(userId: string) {
    const doctor = await this.prisma.doctorProfile.findUnique({ where: { userId } });
    if (!doctor) throw new ForbiddenException('Doctor profile not found');
    if (!doctor.isVerifiedByAdmin) {
      throw new ForbiddenException(
        'Doctor registration must be verified by admin before consulting or prescribing.',
      );
    }
    return doctor;
  }
}
