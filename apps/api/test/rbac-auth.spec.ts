import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthService } from '../src/modules/auth/auth.service';
import { CryptoService } from '../src/common/crypto.service';
import { RateLimitService } from '../src/common/rate-limit.service';
import { RolesGuard } from '../src/common/guards';

describe('Auth Refresh Reuse Detection & RBAC Guard', () => {
  const crypto = new CryptoService();
  const audit = { log: jest.fn().mockResolvedValue(undefined) };

  it('revokes entire session family when a rotated refresh token is reused', async () => {
    const updateSession = jest.fn().mockResolvedValue({});
    const updateManyTokens = jest.fn().mockResolvedValue({});
    const prisma = {
      refreshToken: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'rt-old',
          sessionId: 'sess-1',
          revokedAt: new Date(Date.now() - 1000),
          expiresAt: new Date(Date.now() + 60000),
          session: {
            id: 'sess-1',
            userId: 'u1',
            isRevoked: false,
            user: { id: 'u1', roles: [] },
          },
        }),
        updateMany: updateManyTokens,
      },
      session: { update: updateSession },
    };

    const svc = new AuthService(
      prisma as any,
      crypto,
      {} as any,
      audit as any,
      new RateLimitService(),
    );

    await expect(svc.rotateRefreshToken('stolen-old-token')).rejects.toThrow(
      UnauthorizedException,
    );
    expect(updateSession).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'sess-1' },
        data: { isRevoked: true, revokedReason: 'REFRESH_TOKEN_REUSE_DETECTED' },
      }),
    );
  });

  it('enforces deny-by-default role matrix checks across roles', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['PHARMACIST', 'SUPER_ADMIN']),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    const makeCtx = (roles: string[]) =>
      ({
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({
          getRequest: () => ({ user: { id: 'u1', roles } }),
        }),
      }) as any;

    expect(guard.canActivate(makeCtx(['PHARMACIST']))).toBe(true);
    expect(guard.canActivate(makeCtx(['SUPER_ADMIN']))).toBe(true);
    expect(() => guard.canActivate(makeCtx(['STUDENT']))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(makeCtx(['RECEPTIONIST']))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(makeCtx(['STORE_MANAGER']))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(makeCtx(['PATIENT']))).toThrow(ForbiddenException);
  });
});
