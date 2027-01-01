import { createHmac } from 'node:crypto';
import { z } from 'zod';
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
import {
  isTestPrescriptionMode,
  TEST_PRESCRIPTION_WATERMARK,
} from '../../common/controlled-mode';

export interface IntakeInput {
  appointmentId?: string | null;
  familyMemberId?: string | null;
  doctorId?: string | null;
  symptoms: string;
  duration: string;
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

const rtcUpdate = z
  .object({
    seen: z.string().max(64).optional(),
    session: z.string().min(8).max(80).optional(),
    state: z
      .object({
        tls: z.boolean().optional(),
        target: z.string().min(8).max(80),
        description: z.object({ type: z.enum(['offer', 'answer']), sdp: z.string().max(48000) }),
        candidates: z
          .array(
            z.object({
              candidate: z.string().max(1500),
              sdpMid: z.string().nullable().optional(),
              sdpMLineIndex: z.number().int().nullable().optional(),
              usernameFragment: z.string().nullable().optional(),
            }),
          )
          .max(64),
      })
      .optional(),
  })
  .strict();

@Injectable()
export class ConsultationsService {
  private readonly signalCrypto = CryptoService.forSignaling();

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
    if (input.patientAgeYears < 18 && (!input.guardianName || !input.guardianRelation)) {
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
        doctorId: hasEmergency ? null : (input.doctorId ?? null),
        consentId: consent.id,
        feePaise: 0, // Strictly free consultation — zero payment step
        status: hasEmergency ? 'EMERGENCY_STOPPED' : 'WAITING',
        patientAgeYears: input.patientAgeYears,
        guardianName: input.guardianName ?? null,
        guardianRelation: input.guardianRelation ?? null,
        symptomsEnc: this.crypto.encryptField(input.symptoms + '\nDuration: ' + input.duration),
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

  async issueVideoToken(id: string, user: AuthenticatedUser) {
    // A direct Join link must claim the waiting consultation too.
    if (user.roles.includes('DOCTOR')) await this.claimConsultation(id, user);
    const consult = await this.authorizeVideoParticipant(id, user);
    if (['COMPLETED', 'CANCELLED', 'DECLINED_REFER_OPD'].includes(consult.status))
      throw new BadRequestException('This consultation has already ended.');
    return {
      provider: 'webrtc',
      roomName: consult.livekitRoomName,
      recordingEnabled: false,
      iceServers: await this.callServers(),
    };
  }

  private async callServers() {
    const servers: Array<{ urls: string | string[]; username?: string; credential?: string }> = [
      { urls: 'stun:stun.l.google.com:19302' },
    ];
    const urls = (process.env.TURN_URLS || '')
      .split(',')
      .map((url) => url.trim())
      .filter((url) => /^turns?:/.test(url));
    const secret = process.env.TURN_SHARED_SECRET;
    if (urls.length && secret) {
      const username = Math.floor(Date.now() / 1000 + 7200) + ':' + this.crypto.randomToken(12);
      servers.push({
        urls,
        username,
        credential: createHmac('sha1', secret).update(username).digest('base64'),
      });
    } else if (urls.length && process.env.TURN_USERNAME && process.env.TURN_PASSWORD) {
      servers.push({
        urls,
        username: process.env.TURN_USERNAME,
        credential: process.env.TURN_PASSWORD,
      });
    }

    const host = process.env.METERED_TURN_DOMAIN;
    const key = process.env.METERED_TURN_API_KEY;
    if (host && key && /^[a-z0-9-]+\.metered\.live$/i.test(host)) {
      // Only the credential-scoped key is accepted here. Never forward it to the browser.
      try {
        const url = new URL('https://' + host + '/api/v1/turn/credentials');
        url.searchParams.set('apiKey', key);
        const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(4500) });
        if (response.ok) {
          const data: unknown = await response.json();
          if (Array.isArray(data))
            for (const row of data.slice(0, 16)) {
              const parsed = z
                .object({
                  urls: z.string().regex(/^turns?:[a-z0-9.-]+:\d+(?:\?transport=(?:udp|tcp))?$/i),
                  username: z.string().min(1),
                  credential: z.string().min(1),
                })
                .safeParse(row);
              if (parsed.success) servers.push(parsed.data);
            }
        }
      } catch {
        // A relay outage must not prevent direct WebRTC or a second configured relay.
      }
    }
    return servers;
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
      data: { status: 'DECLINED_REFER_OPD', declineReason: reason, rtcPeers: { deleteMany: {} } },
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
      data: { status: 'COMPLETED', rtcPeers: { deleteMany: {} } },
    });

    await this.audit.log({
      actorUserId: user.id,
      actorRoles: user.roles,
      action: 'PRESCRIPTION_ISSUED',
      resourceType: 'Prescription',
      resourceId: rx.id,
      metadata: { rxNumber },
    });
    try {
      const p = await this.prisma.patientProfile?.findUnique?.({
        where: { id: consult.patientId },
        select: { userId: true },
      });
      if (p?.userId) {
        await this.prisma.notification?.create?.({
          data: {
            userId: p.userId,
            channel: 'IN_APP',
            title: `Prescription Ready — ${rxNumber}`,
            body: 'Your doctor has prepared your e-prescription. View it safely inside My Orders & Rx.',
          },
        });
      }
    } catch {
      // Never abort prescription issuance on notification error.
    }

    return {
      id: rx.id,
      rxNumber: rx.rxNumber,
      qrToken: rx.qrToken,
      signatureHash: rx.signatureHash,
      doctorRegistrationNo: doctor.registrationNo,
      doctorQualification: doctor.qualification,
      issuedAt: rx.issuedAt,
      isTestPrescription: isTestPrescriptionMode(),
      watermark: isTestPrescriptionMode() ? TEST_PRESCRIPTION_WATERMARK : null,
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
        doctor: {
          select: {
            registrationNo: true,
            qualification: true,
            user: { select: { fullName: true } },
          },
        },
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
      isTestPrescription: isTestPrescriptionMode(),
      watermark: isTestPrescriptionMode() ? TEST_PRESCRIPTION_WATERMARK : null,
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
        doctor: {
          select: {
            registrationNo: true,
            qualification: true,
            user: { select: { fullName: true } },
          },
        },
        items: true,
      },
      orderBy: { issuedAt: 'desc' },
    });
  }

  /**
   * Matches prescribed medicines to verified pharmacy catalogue items for
   * authenticated owning patient. Never auto-substitutes; flags ambiguous or
   * out-of-stock matches for pharmacist review.
   */
  async getPrescriptionOrderPreview(rxId: string, user: AuthenticatedUser) {
    const patient = await this.prisma.patientProfile.findUnique({ where: { userId: user.id } });
    if (!patient) throw new ForbiddenException('Patient profile not found');

    const rx = await this.prisma.prescription.findUnique({
      where: { id: rxId },
      include: {
        doctor: {
          select: {
            registrationNo: true,
            qualification: true,
            user: { select: { fullName: true } },
          },
        },
        items: true,
      },
    });
    if (!rx || rx.patientId !== patient.id) {
      throw new ForbiddenException('Prescription not found or does not belong to you');
    }

    const now = new Date();
    const publishedProducts = await this.prisma.product.findMany({
      where: {
        isPublished: true,
        copyApprovedByPharmacist: true,
        deletedAt: null,
      },
      include: {
        category: { select: { slug: true, nameEn: true, nameHi: true } },
        batches: {
          where: { isRecalled: false, expiryDate: { gt: now }, availableQty: { gt: 0 } },
          select: { batchNumber: true, expiryDate: true, availableQty: true },
          orderBy: { expiryDate: 'asc' },
        },
      },
    });

    const matches = rx.items.map((item) => {
      const remainingQty = Math.max(0, item.prescribedQty - item.dispensedQty);
      if (remainingQty === 0) {
        return {
          prescriptionItemId: item.id,
          medicineName: item.medicineName,
          dosage: item.dosage,
          prescribedQty: item.prescribedQty,
          dispensedQty: item.dispensedQty,
          remainingQty: 0,
          status: 'ALREADY_DISPENSED' as const,
          product: null,
          availableStock: 0,
          note: 'Full prescribed quantity already dispensed.',
        };
      }

      let candidate = item.productId
        ? publishedProducts.find((p) => p.id === item.productId) || null
        : null;
      let ambiguous = false;

      if (!candidate) {
        const lower = item.medicineName.trim().toLowerCase();
        const exactMatches = publishedProducts.filter(
          (p) => p.nameEn.trim().toLowerCase() === lower || (p.nameHi && p.nameHi.trim().toLowerCase() === lower),
        );
        if (exactMatches.length === 1) {
          candidate = exactMatches[0];
        } else if (exactMatches.length > 1) {
          ambiguous = true;
        }
      }

      if (ambiguous) {
        return {
          prescriptionItemId: item.id,
          medicineName: item.medicineName,
          dosage: item.dosage,
          prescribedQty: item.prescribedQty,
          dispensedQty: item.dispensedQty,
          remainingQty,
          status: 'AMBIGUOUS' as const,
          product: null,
          availableStock: 0,
          note: 'Multiple catalogue matches found — pharmacist review required.',
        };
      }

      if (!candidate) {
        return {
          prescriptionItemId: item.id,
          medicineName: item.medicineName,
          dosage: item.dosage,
          prescribedQty: item.prescribedQty,
          dispensedQty: item.dispensedQty,
          remainingQty,
          status: 'UNAVAILABLE' as const,
          product: null,
          availableStock: 0,
          note: 'Not currently in pharmacy catalogue. No automatic substitution performed.',
        };
      }

      const availableStock = candidate.batches.reduce((s, b) => s + b.availableQty, 0);
      if (availableStock <= 0) {
        return {
          prescriptionItemId: item.id,
          medicineName: item.medicineName,
          dosage: item.dosage,
          prescribedQty: item.prescribedQty,
          dispensedQty: item.dispensedQty,
          remainingQty,
          status: 'OUT_OF_STOCK' as const,
          product: candidate,
          availableStock: 0,
          note: 'Currently out of unexpired stock.',
        };
      }

      const suggestedQty = Math.min(remainingQty, availableStock);
      return {
        prescriptionItemId: item.id,
        medicineName: item.medicineName,
        dosage: item.dosage,
        prescribedQty: item.prescribedQty,
        dispensedQty: item.dispensedQty,
        remainingQty,
        suggestedQty,
        status: 'MATCHED' as const,
        product: candidate,
        availableStock,
        note:
          suggestedQty < remainingQty
            ? `Only ${availableStock} pack(s) currently in stock.`
            : 'Exact match ready to add to cart.',
      };
    });

    await this.audit.log({
      actorUserId: user.id,
      actorRoles: user.roles,
      action: 'PRESCRIPTION_ORDER_PREVIEW_VIEWED',
      resourceType: 'Prescription',
      resourceId: rx.id,
    });

    return {
      prescriptionId: rx.id,
      rxNumber: rx.rxNumber,
      issuedAt: rx.issuedAt,
      doctor: rx.doctor,
      simulated: isTestPrescriptionMode(),
      watermark: isTestPrescriptionMode() ? TEST_PRESCRIPTION_WATERMARK : null,
      matches,
    };
  }

  async claimConsultation(id: string, user: AuthenticatedUser) {
    const doctor = await this.requireVerifiedDoctor(user.id);
    const consult = await this.prisma.consultation.findUnique({ where: { id } });
    if (!consult) throw new NotFoundException('Consultation not found');
    if (consult.doctorId && consult.doctorId !== doctor.id) {
      throw new ForbiddenException('This consultation is already assigned to another doctor');
    }
    if (consult.emergencyTriaged || !['WAITING', 'ACTIVE'].includes(consult.status))
      throw new BadRequestException('This consultation has already ended.');
    const claimed = await this.prisma.consultation.updateMany({
      where: {
        id,
        status: { in: ['WAITING', 'ACTIVE'] },
        emergencyTriaged: false,
        OR: [{ doctorId: null }, { doctorId: doctor.id }],
      },
      data: { doctorId: doctor.id, status: 'ACTIVE' },
    });
    if (!claimed.count) throw new ForbiddenException('Consultation no longer available.');
    const updated = {
      id,
      doctorId: doctor.id,
      status: 'ACTIVE',
      livekitRoomName: consult.livekitRoomName,
    };
    await this.audit.log({
      actorUserId: user.id,
      actorRoles: user.roles,
      action: 'CONSULTATION_CLAIMED',
      resourceType: 'Consultation',
      resourceId: id,
    });
    return updated;
  }

  // Each participant publishes one encrypted snapshot. Retries are idempotent and
  // different API replicas can serve consecutive polls without losing candidates.
  // Expiring invitation for a single diagnostic room. No patient or staff session is issued.
  async testCall(input: unknown) {
    const parsed = z
      .object({
        code: z.string().max(80),
        role: z.enum(['DOCTOR', 'PATIENT']),
        action: z.enum(['start', 'sync', 'end']),
        update: rtcUpdate.optional(),
      })
      .safeParse(input);
    const hash = process.env.CALL_TEST_CODE_HASH;
    const expires = Number(process.env.CALL_TEST_EXPIRES);
    if (
      !parsed.success ||
      !hash ||
      !(expires > Date.now()) ||
      !this.crypto.timingSafeEqualHex(hash, this.crypto.sha256(parsed.data.code))
    )
      throw new ForbiddenException('Invalid or expired test code.');
    const { role, action, update } = parsed.data;
    const store = this.prisma.callTestPeer;
    if (action === 'start') {
      const iceServers = await this.callServers();
      if (!iceServers.some((s) => s.credential))
        throw new BadRequestException('Relay unavailable. Please try again.');
      return { iceServers };
    }
    if (action === 'end') {
      if (update?.session) await store.deleteMany({ where: { role, session: update.session } });
      return { ended: true };
    }
    const { session, state, seen } = update || {};
    if (state && (!session || state.description.type !== (role === 'DOCTOR' ? 'offer' : 'answer')))
      throw new BadRequestException('Invalid call description');
    const current = session || this.crypto.randomToken(18);
    if (!session) {
      await store.upsert({
        where: { role },
        create: { role, session: current },
        update: { session: current, signalEnc: null },
      });
    } else {
      const updated = await store.updateMany({
        where: { role, session },
        data: {
          updatedAt: new Date(),
          ...(state ? { signalEnc: this.signalCrypto.encryptField(JSON.stringify(state)) } : {}),
        },
      });
      if (!updated.count) return { replaced: true };
    }
    const peer = await store.findUnique({
      where: { role: role === 'DOCTOR' ? 'PATIENT' : 'DOCTOR' },
    });
    if (!peer || Date.now() - peer.updatedAt.getTime() > 20000) return { session: current };
    const version = peer.signalEnc ? this.crypto.sha256(peer.signalEnc) : undefined;
    const remote =
      peer.signalEnc && version !== seen
        ? JSON.parse(this.signalCrypto.decryptField(peer.signalEnc))
        : null;
    return {
      session: current,
      peer: peer.session,
      version,
      state: remote?.target === current ? remote : null,
    };
  }

  async postRtcSignal(id: string, user: AuthenticatedUser, input: unknown) {
    const parsed = rtcUpdate.safeParse(input);
    if (!parsed.success) throw new BadRequestException('Invalid call update');
    const { session, state } = parsed.data;
    const consult = await this.authorizeVideoParticipant(id, user);
    if (!['WAITING', 'ACTIVE'].includes(consult.status)) return { ended: true };
    const role = consult.patient.userId === user.id ? 'PATIENT' : 'DOCTOR';
    if (state && (!session || state.description.type !== (role === 'DOCTOR' ? 'offer' : 'answer')))
      throw new BadRequestException('Invalid call description');
    const key = { consultationId: id, role };
    const current = session || this.crypto.randomToken(18);
    if (!session) {
      await this.prisma.rtcPeer.deleteMany({
        where: { updatedAt: { lt: new Date(Date.now() - 120000) } },
      });
      await this.prisma.rtcPeer.upsert({
        where: { consultationId_role: key },
        create: { ...key, session: current },
        update: { session: current, signalEnc: null },
      });
    } else {
      const own = consult.rtcPeers.find((p) => p.role === role);
      if (!own || own.session !== session) return { replaced: true };
      if (state || Date.now() - own.updatedAt.getTime() > 10000) {
        const written = await this.prisma.rtcPeer.updateMany({
          where: { ...key, session },
          data: {
            updatedAt: new Date(),
            ...(state ? { signalEnc: this.signalCrypto.encryptField(JSON.stringify(state)) } : {}),
          },
        });
        if (!written.count) return { replaced: true };
      }
    }
    const peer = consult.rtcPeers.find(
      (p) => p.role !== role && Date.now() - p.updatedAt.getTime() < 45000,
    );
    // Suppress unchanged SDP on slow connections, including heartbeat updates.
    const version = peer?.signalEnc ? this.crypto.sha256(peer.signalEnc) : undefined;
    const remote =
      peer?.signalEnc && version !== parsed.data.seen
        ? JSON.parse(this.signalCrypto.decryptField(peer.signalEnc))
        : null;
    return {
      session: current,
      peer: peer?.session,
      version,
      state: remote?.target === current ? remote : null,
    };
  }

  private async authorizeVideoParticipant(id: string, user: AuthenticatedUser) {
    const consult = await this.prisma.consultation.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        emergencyTriaged: true,
        doctorId: true,
        livekitRoomName: true,
        patient: { select: { userId: true } },
        doctor: { select: { userId: true, isVerifiedByAdmin: true } },
        rtcPeers: true,
      },
    });
    if (!consult) throw new NotFoundException('Consultation not found');
    const allowed =
      consult.patient.userId === user.id ||
      (user.roles.includes('DOCTOR') &&
        consult.doctor?.userId === user.id &&
        consult.doctor.isVerifiedByAdmin);
    if (!allowed) throw new ForbiddenException('Not authorized for this video room');
    if (consult.emergencyTriaged) {
      throw new BadRequestException('Emergency consultations cannot enter video room.');
    }
    return consult;
  }

  async endConsultation(id: string, user: AuthenticatedUser) {
    await this.authorizeVideoParticipant(id, user);
    const updated = await this.prisma.consultation.update({
      where: { id },
      data: { status: 'COMPLETED', rtcPeers: { deleteMany: {} } },
      select: { id: true, status: true, doctorId: true },
    });

    await this.audit.log({
      actorUserId: user.id,
      actorRoles: user.roles,
      action: 'CONSULTATION_CALL_ENDED',
      resourceType: 'Consultation',
      resourceId: id,
    });
    return updated;
  }

  async cancelWaitingConsultation(id: string, user: AuthenticatedUser) {
    const consult = await this.prisma.consultation.findUnique({
      where: { id },
      select: { id: true, status: true, patient: { select: { userId: true } } },
    });
    if (!consult) throw new NotFoundException('Consultation not found');
    if (consult.patient.userId !== user.id) {
      throw new ForbiddenException('You can only cancel your own consultation');
    }
    if (!['WAITING', 'ACTIVE'].includes(consult.status)) {
      throw new BadRequestException('Only waiting or active consultations can be cancelled');
    }
    const updated = await this.prisma.consultation.update({
      where: { id },
      data: { status: 'CANCELLED', rtcPeers: { deleteMany: {} } },
      select: { id: true, status: true },
    });
    await this.audit.log({
      actorUserId: user.id,
      actorRoles: user.roles,
      action: 'CONSULTATION_CANCELLED_BY_PATIENT',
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
