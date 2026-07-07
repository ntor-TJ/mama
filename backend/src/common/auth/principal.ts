import { AdminRole } from '@prisma/client';

/** Authenticated rider extracted from a rider JWT. */
export interface RiderPrincipal {
  riderId: string;
  deviceId: string;
  /** true once both mobile+email are verified and tokens issued */
  fullyVerified: boolean;
}

/** Authenticated admin extracted from an admin JWT. */
export interface AdminPrincipal {
  adminId: string;
  email: string;
  role: AdminRole;
}

/** Role hierarchy — higher number satisfies lower-or-equal role requirements. */
export const ROLE_RANK: Record<AdminRole, number> = {
  support: 1,
  data_analyst: 2,
  growth_admin: 3,
  ops_admin: 4,
  super_admin: 5,
};
