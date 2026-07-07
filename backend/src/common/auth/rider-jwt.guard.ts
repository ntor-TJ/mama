import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { AppError } from '../errors/app-error';
import { IS_PUBLIC } from './decorators';
import { RiderPrincipal } from './principal';

/** Validates the rider access JWT and attaches `req.rider`. */
@Injectable()
export class RiderJwtGuard implements CanActivate {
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

    const req = context.switchToHttp().getRequest<Request & { rider?: RiderPrincipal }>();
    const token = extractBearer(req);
    if (!token) throw AppError.unauthorized('Missing access token');

    try {
      const payload = await this.jwt.verifyAsync<{
        sub: string;
        did: string;
        fv: boolean;
        typ: string;
      }>(token, { secret: this.config.get<string>('jwt.accessSecret') });
      if (payload.typ !== 'rider_access') throw new Error('wrong token type');
      req.rider = {
        riderId: payload.sub,
        deviceId: payload.did,
        fullyVerified: !!payload.fv,
      };
      return true;
    } catch {
      throw AppError.unauthorized('Invalid or expired access token');
    }
  }
}

export function extractBearer(req: Request): string | null {
  const h = req.header('authorization');
  if (!h) return null;
  const [scheme, value] = h.split(' ');
  return scheme?.toLowerCase() === 'bearer' && value ? value : null;
}
