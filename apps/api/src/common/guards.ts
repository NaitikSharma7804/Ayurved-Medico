import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { AuthenticatedUser, RoleCode } from '@pamch/shared-types';
import { IS_PUBLIC_KEY, ROLES_KEY, SKIP_CSRF_KEY } from './decorators';
import { CryptoService } from './crypto.service';

export interface RequestWithUser extends Request {
  user?: AuthenticatedUser;
}

/**
 * Global deny-by-default authentication guard.
 * Reads access token from HttpOnly cookie (`pamch_access`) or Bearer header.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const req = context.switchToHttp().getRequest<RequestWithUser>();
    const authHeader = req.headers.authorization;
    const cookieToken = req.cookies?.pamch_access as string | undefined;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : cookieToken;

    if (isPublic) {
      // Opportunistically attach req.user for public endpoints that link logged-in submissions
      // (e.g. /support ticket creation), without ever rejecting anonymous callers.
      if (token) {
        try {
          const secret = process.env.JWT_ACCESS_SECRET || 'dev-only-access-secret-minimum-32-chars';
          const payload = await this.jwt.verifyAsync<{
            sub: string;
            email: string | null;
            phone: string | null;
            fullName: string;
            roles: RoleCode[];
            mfaEnabled: boolean;
            isVerifiedDoctor?: boolean;
          }>(token, { secret });
          req.user = {
            id: payload.sub,
            email: payload.email,
            phone: payload.phone,
            fullName: payload.fullName,
            roles: payload.roles,
            mfaEnabled: payload.mfaEnabled,
            isVerifiedDoctor: payload.isVerifiedDoctor,
          };
        } catch {
          // Ignore invalid/expired token on public routes.
        }
      }
      return true;
    }

    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }

    try {
      const secret = process.env.JWT_ACCESS_SECRET || 'dev-only-access-secret-minimum-32-chars';
      const payload = await this.jwt.verifyAsync<{
        sub: string;
        email: string | null;
        phone: string | null;
        fullName: string;
        roles: RoleCode[];
        mfaEnabled: boolean;
        isVerifiedDoctor?: boolean;
      }>(token, { secret });

      req.user = {
        id: payload.sub,
        email: payload.email,
        phone: payload.phone,
        fullName: payload.fullName,
        roles: payload.roles,
        mfaEnabled: payload.mfaEnabled,
        isVerifiedDoctor: payload.isVerifiedDoctor,
      };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired session');
    }
  }
}

/**
 * Role-based authorization guard. Requires at least one matching role
 * (SUPER_ADMIN passes explicit admin checks; clinical ownership checks still run in services).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<RoleCode[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const req = context.switchToHttp().getRequest<RequestWithUser>();
    if (!req.user) {
      throw new UnauthorizedException('Authentication required');
    }

    const hasRole = req.user.roles.some((r) => required.includes(r));
    if (!hasRole) {
      throw new ForbiddenException('Insufficient permissions for this resource');
    }
    return true;
  }
}

/**
 * Double-submit CSRF guard for cookie-authenticated state-changing requests.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly crypto: CryptoService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_CSRF_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skip) return true;

    const req = context.switchToHttp().getRequest<RequestWithUser>();
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) return true;
    // Bearer-token clients (Expo mobile) are not vulnerable to browser cookie CSRF
    if (req.headers.authorization?.startsWith('Bearer ')) return true;
    if (!req.cookies?.pamch_access) return true;

    const cookieCsrf = req.cookies?.pamch_csrf as string | undefined;
    const headerCsrf = req.headers['x-csrf-token'] as string | undefined;
    if (!cookieCsrf || !headerCsrf || !this.crypto.timingSafeEqualHex(cookieCsrf, headerCsrf)) {
      throw new ForbiddenException('Invalid or missing CSRF token');
    }
    return true;
  }
}
