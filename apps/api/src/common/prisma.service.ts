import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    const runtimeUrl = process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL;
    super(
      runtimeUrl
        ? {
            datasources: {
              db: { url: runtimeUrl },
            },
            log: process.env.NODE_ENV === 'production' ? ['error', 'warn'] : ['warn'],
          }
        : {
            log: process.env.NODE_ENV === 'production' ? ['error', 'warn'] : ['warn'],
          },
    );
  }

  /**
   * Bounded retry helper for transient serverless Postgres cold-start / pool drops.
   */
  async withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (err) {
        lastError = err;
        const code = (err as { code?: string; message?: string })?.code ?? '';
        const msg = String((err as Error)?.message ?? '');
        const transient =
          ['P1001', 'P1002', 'P1008', 'P1017'].includes(code) ||
          /ECONNRESET|ETIMEDOUT|Connection closed|Can't reach database/i.test(msg);
        if (!transient || attempt === maxRetries) throw err;
        await new Promise((r) => setTimeout(r, 200 * (attempt + 1)));
      }
    }
    throw lastError;
  }

  async onModuleInit() {
    if (process.env.NODE_ENV !== 'test') {
      try {
        await this.withRetry(() => this.$connect(), 2);
      } catch (err) {
        console.warn('[PrismaService] Database not reachable on startup:', (err as Error).message);
      }
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
