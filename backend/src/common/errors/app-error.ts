import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Domain error codes returned in the standard envelope's `error.code`.
 * Keep these stable — clients (Android, admin) branch on them.
 */
export const ErrorCode = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL: 'INTERNAL',

  // Auth / OTP
  CONSENT_REQUIRED: 'CONSENT_REQUIRED',
  OTP_EXPIRED: 'OTP_EXPIRED',
  OTP_INVALID: 'OTP_INVALID',
  OTP_MAX_ATTEMPTS: 'OTP_MAX_ATTEMPTS',
  OTP_COOLDOWN: 'OTP_COOLDOWN',
  MOBILE_NOT_VERIFIED: 'MOBILE_NOT_VERIFIED',
  EMAIL_NOT_VERIFIED: 'EMAIL_NOT_VERIFIED',
  WEEKLY_REVERIFY_DUE: 'WEEKLY_REVERIFY_DUE',

  // App lock
  APP_LOCK_NOT_SET: 'APP_LOCK_NOT_SET',
  APP_LOCK_LOCKED: 'APP_LOCK_LOCKED',
  APP_LOCK_INVALID: 'APP_LOCK_INVALID',

  // Entitlement
  ENTITLEMENT_EXPIRED: 'ENTITLEMENT_EXPIRED',
  ENTITLEMENT_FROZEN: 'ENTITLEMENT_FROZEN',

  // Referral / share
  SHARE_COOLDOWN: 'SHARE_COOLDOWN',
  SELF_REFERRAL: 'SELF_REFERRAL',
  DUPLICATE_DEVICE: 'DUPLICATE_DEVICE',

  // Feature flags
  FEATURE_DISABLED: 'FEATURE_DISABLED',
} as const;

export type ErrorCodeType = (typeof ErrorCode)[keyof typeof ErrorCode];

/**
 * Application-level error carrying a stable domain code + optional details.
 * Rendered by AllExceptionsFilter into the standard envelope.
 */
export class AppError extends HttpException {
  constructor(
    public readonly code: ErrorCodeType,
    message: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
    public readonly details?: Record<string, unknown>,
  ) {
    super({ code, message, details }, status);
  }

  static unauthorized(message = 'Unauthorized', details?: Record<string, unknown>) {
    return new AppError(ErrorCode.UNAUTHORIZED, message, HttpStatus.UNAUTHORIZED, details);
  }
  static forbidden(message = 'Forbidden', details?: Record<string, unknown>) {
    return new AppError(ErrorCode.FORBIDDEN, message, HttpStatus.FORBIDDEN, details);
  }
  static notFound(message = 'Not found', details?: Record<string, unknown>) {
    return new AppError(ErrorCode.NOT_FOUND, message, HttpStatus.NOT_FOUND, details);
  }
  static conflict(message = 'Conflict', details?: Record<string, unknown>) {
    return new AppError(ErrorCode.CONFLICT, message, HttpStatus.CONFLICT, details);
  }
  static rateLimited(message = 'Too many requests', details?: Record<string, unknown>) {
    return new AppError(ErrorCode.RATE_LIMITED, message, HttpStatus.TOO_MANY_REQUESTS, details);
  }
}
