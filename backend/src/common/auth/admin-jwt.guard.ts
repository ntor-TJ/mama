import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { AdminRole } from '@prisma/client';
import { Request } from 'express';
import { AppError } from '../errors/app-error';
import { IS_PUBLIC, ROLES_KEY } from './decorators';
import { AdminPrincipal, ROLE_RANK } from './principal';
import { extractBearer } from './rider-jwt.guard';

/**
 * Validates the admin access JWT, attaches `req.admin`, and enforces the
 * @MinRole() requirement. Server-side authorization for every admin route —
 * route guards in the admin UI are not sufficient (dev guideline).
 */
@Injectable()
export class AdminJwtGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<Request & { admin?: AdminPrincipal }>();
    const token = extractBearer(req);
    if (!token) throw AppError.unauthorized('Missing admin token');

    let principal: AdminPrincipal;
    try {
      const payload = await this.jwt.verifyAsync<{
        sub: string;
        email: string;
        role: AdminRole;
        typ: string;
      }>(token, { secret: this.config.get<string>('jwt.adminSecret') });
      if (payload.typ !== 'admin_access') throw new Error('wrong token type');
      principal = { adminId: payload.sub, email: payload.email, role: payload.role };
      req.admin = principal;
    } catch {
      throw AppError.unauthorized('Invalid or expired admin token');
    }

    const required = this.reflector.getAllAndOverride<AdminRole>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (required && ROLE_RANK[principal.role] < ROLE_RANK[required]) {
      throw AppError.forbidden('Insufficient role', {
        required,
        actual: principal.role,
      });
    }
    return true;
  }
}
