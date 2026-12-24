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
          }
        : undefined,
    );
  }

  async onModuleInit() {
    if (process.env.NODE_ENV !== 'test') {
      try {
        await this.$connect();
      } catch (err) {
        console.warn('[PrismaService] Database not reachable on startup:', (err as Error).message);
      }
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
