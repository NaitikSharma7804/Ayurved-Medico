import { z } from 'zod';
import {
  COMMITTEE_TYPES,
  CONSENT_PURPOSES,
  CONTENT_STATUSES,
  PROHIBITED_CURE_CLAIM_PATTERNS,
  ROLE_CODES,
} from '@pamch/shared-types';

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{9,14}$/, 'Enter a valid mobile number (e.g. +919876543210)');

const otpPhone = (testPhones = false, testPatientUntil = 0, testPatient?: string) => z.string().transform(value => value.replace(/[\s-]/g, ''))
  .transform(value => value.replace(/^(?:\+?91|0)?(\d{10})$/, '+91$1'))
  .refine(number => /^\+91[6-9]\d{9}$/.test(number) ||
    (number === testPatient && /^\+91555\d{7}$/.test(number) && Date.now() < testPatientUntil) ||
    (testPhones &&
      /^\+165055501\d{2}$/.test(number)), 'Enter a valid Indian mobile number');

export const otpRequestSchema = z.object({
  phone: otpPhone(),
});

export const createOtpVerifySchema = (testPhones = false, testPatientUntil = 0, testPatient?: string) => z.object({
  phone: otpPhone(testPhones, testPatientUntil, testPatient),
  code: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits').optional(),
  idToken: z.string().min(100).max(8192).optional(),
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().toLowerCase().optional().or(z.literal('')),
  ageYears: z.coerce.number().int().min(1).max(120).optional(),
  city: z.string().trim().min(2).max(100).optional(),
  state: z.string().trim().min(2).max(100).optional(),
  district: z.string().trim().min(2).max(100).optional(),
  clientType: z.enum(['web', 'mobile']).default('web'),
}).refine(data => Boolean(data.code) !== Boolean(data.idToken), 'Choose one verification method');

export const otpVerifySchema = createOtpVerifySchema();

export const emailLoginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
  totpCode: z.string().trim().regex(/^\d{6}$/).optional(),
  recoveryCode: z.string().trim().min(6).max(32).optional(),
  clientType: z.enum(['web', 'mobile']).default('web'),
});

export const passwordResetRequestSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export const setPasswordSchema = z.object({
  token: z.string().min(16),
  newPassword: z
    .string()
    .min(10, 'Password must be at least 10 characters')
    .max(128)
    .regex(/[A-Z]/, 'Include an uppercase letter')
    .regex(/[a-z]/, 'Include a lowercase letter')
    .regex(/\d/, 'Include a number')
    .regex(/[^A-Za-z0-9]/, 'Include a symbol'),
});

export const consentGrantSchema = z
  .object({
    purpose: z.enum(CONSENT_PURPOSES),
    policyVersion: z.string().min(1).max(32).default('1.0'),
    granted: z.boolean(),
    guardianName: z.string().trim().min(2).max(120).optional(),
    guardianRelation: z.string().trim().min(2).max(60).optional(),
  })
  .refine(
    (d) =>
      d.purpose !== 'GUARDIAN_CONSENT' ||
      !d.granted ||
      Boolean(d.guardianName && d.guardianRelation),
    { message: 'Guardian name and relation are required for guardian consent' },
  );

export const admissionEnquirySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: phoneSchema,
  email: z.string().trim().email().optional().or(z.literal('')),
  neetScore: z.coerce.number().int().min(0).max(720).optional(),
  state: z.string().trim().min(2).max(60).optional(),
  message: z.string().trim().max(1000).optional(),
});

export const grievanceSchema = z.object({
  committee: z.enum(COMMITTEE_TYPES),
  subject: z.string().trim().min(5).max(200),
  description: z.string().trim().min(15).max(4000),
  isAnonymous: z.boolean().default(false),
  contactEmail: z.string().trim().email().optional().or(z.literal('')),
  contactPhone: z.string().trim().max(20).optional().or(z.literal('')),
});

export const createAppointmentSchema = z.object({
  slotId: z.string().uuid(),
  familyMemberId: z.string().uuid().optional().nullable(),
  reason: z.string().trim().min(3).max(500).optional(),
  isTeleconsultation: z.boolean().default(false),
});

export const consultationIntakeSchema = z
  .object({
    appointmentId: z.string().uuid().optional().nullable(),
    familyMemberId: z.string().uuid().optional().nullable(),
    doctorId: z.string().uuid().optional().nullable(),
    symptoms: z.string().trim().min(5, 'Please describe your symptoms').max(2000),
    medicalHistory: z.string().trim().max(2000).optional().default(''),
    allergies: z.string().trim().max(1000).default('None reported'),
    currentMedicines: z.string().trim().max(1000).default('None reported'),
    isPregnantOrBreastfeeding: z.boolean().default(false),
    patientAgeYears: z.coerce.number().int().min(0).max(120),
    patientIdentityConfirmed: z.literal(true, {
      errorMap: () => ({ message: 'Patient identity confirmation is required' }),
    }),
    guardianName: z.string().trim().min(2).max(120).optional(),
    guardianRelation: z.string().trim().min(2).max(60).optional(),
    emergencyChestPain: z.boolean().default(false),
    emergencyBreathingDifficulty: z.boolean().default(false),
    emergencySevereBleeding: z.boolean().default(false),
    emergencyUnconsciousOrStroke: z.boolean().default(false),
    emergencySuicidalThoughts: z.boolean().default(false),
    consentId: z.string().uuid(),
  })
  .superRefine((val, ctx) => {
    if (val.patientAgeYears < 18 && !val.guardianName) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['guardianName'],
        message: 'Guardian name is mandatory for patients under 18 years old.',
      });
    }
  });

export const clinicalNoteSchema = z.object({
  subjective: z.string().trim().min(1).max(4000),
  objective: z.string().trim().max(4000).optional().default(''),
  assessment: z.string().trim().min(1).max(4000),
  plan: z.string().trim().min(1).max(4000),
});

export const prescriptionItemSchema = z.object({
  productId: z.string().uuid().optional().nullable(),
  medicineName: z.string().trim().min(2).max(200),
  dosage: z.string().trim().min(1).max(100),
  frequency: z.string().trim().min(1).max(100),
  durationDays: z.coerce.number().int().min(1).max(365),
  quantity: z.coerce.number().int().min(1).max(1000),
  instructions: z.string().trim().max(500).optional().default(''),
});

export const createPrescriptionSchema = z.object({
  diagnosis: z.string().trim().min(2).max(500),
  advice: z.string().trim().max(2000).optional().default(''),
  followUpDate: z.string().datetime().optional().nullable(),
  items: z.array(prescriptionItemSchema).min(1).max(30),
});

export function findProhibitedCureClaims(text: string): string[] {
  const matches: string[] = [];
  for (const pattern of PROHIBITED_CURE_CLAIM_PATTERNS) {
    const m = text.match(pattern);
    if (m) matches.push(m[0]);
  }
  return matches;
}

export const createProductSchema = z
  .object({
    categoryId: z.string().uuid(),
    sku: z.string().trim().min(2).max(60),
    slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
    nameEn: z.string().trim().min(2).max(200),
    nameHi: z.string().trim().max(200).optional(),
    ingredients: z.string().trim().min(2).max(2000),
    form: z.string().trim().min(2).max(60),
    packSize: z.string().trim().min(1).max(60),
    manufacturer: z.string().trim().min(2).max(200),
    manufacturingLicenceNo: z.string().trim().min(2).max(120),
    mrpPaise: z.coerce.number().int().min(0),
    sellingPricePaise: z.coerce.number().int().min(0),
    hsnCode: z.string().trim().max(20).optional(),
    gstBasisPoints: z.coerce.number().int().min(0).max(2800).optional(),
    directions: z.string().trim().min(2).max(1000),
    cautions: z.string().trim().max(1000).optional().default(''),
    contraindications: z.string().trim().max(1000).optional().default(''),
    isScheduleE1: z.boolean().default(false),
    requiresPrescription: z.boolean().default(true),
  })
  .superRefine((val, ctx) => {
    if (val.isScheduleE1 && !val.requiresPrescription) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['requiresPrescription'],
        message: 'Schedule E(1) products must always require a prescription.',
      });
    }
    const claims = findProhibitedCureClaims(
      `${val.nameEn} ${val.directions} ${val.cautions}`,
    );
    if (claims.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['directions'],
        message: `Prohibited cure/guarantee claim detected: ${claims.join(', ')}`,
      });
    }
  });

export const createOrderSchema = z.object({
  shippingAddress: z.string().trim().min(8).max(500),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit Indian pincode'),
  paymentMethod: z.enum(['RAZORPAY', 'COD']),
  prescriptionId: z.string().uuid().optional().nullable(),
  uploadedPrescriptionKey: z.string().trim().max(300).optional().nullable(),
  couponCode: z.string().trim().max(40).optional().nullable(),
});

export const adverseEventSchema = z.object({
  productId: z.string().uuid().optional().nullable(),
  productName: z.string().trim().min(2).max(200),
  batchNo: z.string().trim().max(60).optional(),
  reactionSummary: z.string().trim().min(10).max(2000),
  severity: z.enum(['MILD', 'MODERATE', 'SEVERE']).default('MILD'),
  reporterContact: z.string().trim().max(120).optional(),
});

export const cmsPageSchema = z.object({
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-/]+$/),
  titleEn: z.string().trim().min(2).max(200),
  titleHi: z.string().trim().max(200).optional(),
  summaryEn: z.string().trim().max(600).optional(),
  summaryHi: z.string().trim().max(600).optional(),
  bodyEn: z.string().min(1),
  bodyHi: z.string().optional(),
  status: z.enum(CONTENT_STATUSES).optional(),
});

export const assignRoleSchema = z.object({
  role: z.enum(ROLE_CODES),
});

export const markAttendanceSchema = z.object({
  courseId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  records: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        status: z.enum(['PRESENT', 'ABSENT', 'LEAVE']),
      }),
    )
    .min(1),
});
