export const ROLE_CODES = [
  'GUEST',
  'PATIENT',
  'STUDENT',
  'FACULTY',
  'DOCTOR',
  'PHARMACIST',
  'RECEPTIONIST',
  'STORE_MANAGER',
  'CONTENT_EDITOR',
  'COLLEGE_ADMIN',
  'SUPER_ADMIN',
] as const;

export type RoleCode = (typeof ROLE_CODES)[number];

export const STAFF_ROLES: readonly RoleCode[] = [
  'FACULTY',
  'DOCTOR',
  'PHARMACIST',
  'RECEPTIONIST',
  'STORE_MANAGER',
  'CONTENT_EDITOR',
  'COLLEGE_ADMIN',
  'SUPER_ADMIN',
];

export const SUPPORTED_LOCALES = ['en', 'hi', 'pa'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const CONTENT_STATUSES = ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const APPOINTMENT_STATUSES = [
  'BOOKED',
  'CHECKED_IN',
  'IN_CONSULTATION',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const CONSULTATION_STATUSES = [
  'INTAKE_SUBMITTED',
  'EMERGENCY_STOPPED',
  'WAITING',
  'ACTIVE',
  'COMPLETED',
  'DECLINED_REFER_OPD',
  'CANCELLED',
] as const;
export type ConsultationStatus = (typeof CONSULTATION_STATUSES)[number];

export const ORDER_STATUSES = [
  'PENDING_RX_REVIEW',
  'RX_APPROVED',
  'RX_REJECTED',
  'AWAITING_PAYMENT',
  'PAID',
  'BATCH_ALLOCATED',
  'PACKED',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const CONSENT_PURPOSES = [
  'TELECONSULTATION',
  'MEDICAL_DATA_PROCESSING',
  'PHARMACY_ORDER',
  'MARKETING_UPDATES',
  'GUARDIAN_CONSENT',
] as const;
export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];

export const COMMITTEE_TYPES = [
  'ANTI_RAGGING',
  'INTERNAL_COMPLAINTS',
  'GRIEVANCE_REDRESSAL',
  'SC_ST_CELL',
] as const;
export type CommitteeType = (typeof COMMITTEE_TYPES)[number];

export const FEATURE_FLAGS = {
  PHARMACY_STORE_LIVE: 'PHARMACY_STORE_LIVE',
  COD_ENABLED: 'COD_ENABLED',
  FREE_CONSULTATION_ENABLED: 'FREE_CONSULTATION_ENABLED',
  APPOINTMENTS_ENABLED: 'APPOINTMENTS_ENABLED',
} as const;

export const EMERGENCY_NUMBERS = {
  ambulance: '108',
  nationalEmergency: '112',
} as const;

export const INSTITUTION_FACTS = {
  name: 'Punjab Ayurved Medical College and Hospital',
  shortName: 'PAMCH',
  address:
    'Hanumangarh Road, Morjandkhari, Tehsil Sadulshahar, District Sri Ganganagar, Rajasthan 335037',
  established: 2008,
  course: 'BAMS',
  intakePlaceholder: '[TO BE PROVIDED — listings show 59 to 60]',
  domainPlaceholder: 'www.pamch.in [confirm ownership]',
  affiliatingUniversity: '[TO BE PROVIDED]',
  ncismCode: '[TO BE PROVIDED]',
  permissionStatus: '[TO BE PROVIDED]',
} as const;

export const PROHIBITED_CURE_CLAIM_PATTERNS = [
  /\b100%\s*cure\b/i,
  /\bguaranteed\s*cure\b/i,
  /\bmiracle\s*cure\b/i,
  /\bpermanently\s*cures?\b/i,
  /\binstant\s*cure\b/i,
  /\bcures?\s*cancer\b/i,
  /\bcures?\s*diabetes\b/i,
  /\bcures?\s*hiv\b/i,
  /\bcures?\s*aids\b/i,
  /\bno\s*side\s*effects\s*guaranteed\b/i,
] as const;

export interface AuthenticatedUser {
  id: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  roles: RoleCode[];
  mfaEnabled: boolean;
  isVerifiedDoctor?: boolean;
}

export interface ApiErrorBody {
  statusCode: number;
  code: string;
  message: string;
  details?: Record<string, unknown>;
  requestId?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
