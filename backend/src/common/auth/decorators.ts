import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import { AdminRole } from '@prisma/client';
import { AdminPrincipal, RiderPrincipal } from './principal';

/** Marks a route as public (skips rider/admin JWT guard). */
export const IS_PUBLIC = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Minimum admin role required for a route (used with RolesGuard). */
export const ROLES_KEY = 'requiredRole';
export const MinRole = (role: AdminRole) => SetMetadata(ROLES_KEY, role);

/** Injects the authenticated rider principal. */
export const CurrentRider = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RiderPrincipal => {
    return ctx.switchToHttp().getRequest().rider;
  },
);

/** Injects the authenticated admin principal. */
export const CurrentAdmin = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AdminPrincipal => {
    return ctx.switchToHttp().getRequest().admin;
  },
);
