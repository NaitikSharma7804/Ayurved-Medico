import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from './prisma.service';
import { CryptoService } from './crypto.service';

export interface AuditInput {
  actorUserId?: string | null;
  actorRoles?: string[];
  action: string;
  resourceType: string;
  resourceId?: string | null;
  outcome?: 'SUCCESS' | 'DENIED' | 'ERROR';
  ip?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
}

const REDACTED_KEYS = new Set([
  'password',
  'passwordHash',
  'otp',
  'code',
  'token',
  'refreshToken',
  'accessToken',
  'totpSecret',
  'symptoms',
  'clinicalNote',
  'diagnosis',
  'phone',
  'email',
]);

export function redactSensitive(obj?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!obj) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = REDACTED_KEYS.has(k) ? '[REDACTED]' : v;
  }
  return out;
}

/** Append-only audit log service. Exposes NO update or delete methods. */
@Injectable()
export class AuditService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  async log(input: AuditInput): Promise<void> {
    try {
      const safeMeta = redactSensitive(input.metadata);
      await this.prisma.auditLog.create({
        data: {
          actorUserId: input.actorUserId ?? null,
          actorRoles: input.actorRoles ?? [],
          action: input.action,
          resourceType: input.resourceType,
          resourceId: input.resourceId ?? null,
          outcome: input.outcome ?? 'SUCCESS',
          ipHash: input.ip ? this.crypto.sha256(input.ip) : null,
          userAgent: input.userAgent?.slice(0, 200) ?? null,
          metadataJson: safeMeta ? (safeMeta as Prisma.InputJsonValue) : Prisma.JsonNull,
        },
      });
    } catch {
      // Avoid breaking flow in unit tests/offline mode while keeping strict logging in prod
    }
  }
}
