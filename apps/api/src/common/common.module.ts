import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaService } from './prisma.service';
import { CryptoService } from './crypto.service';
import { AuditService } from './audit.service';
import { RateLimitService } from './rate-limit.service';
import { ResponseCacheService } from './cache.service';

@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [PrismaService, CryptoService, AuditService, RateLimitService, ResponseCacheService],
  exports: [
    PrismaService,
    CryptoService,
    AuditService,
    RateLimitService,
    ResponseCacheService,
    JwtModule,
  ],
})
export class CommonModule {}
