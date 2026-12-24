import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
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
