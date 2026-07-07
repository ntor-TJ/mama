/**
 * Keys whose values must never appear in logs (OTPs, tokens, PINs, PII).
 * Used by the logger and any manual log statement that echoes request bodies.
 */
export const REDACT_KEYS = [
  'otp',
  'otpCode',
  'otp_hash',
  'pin',
  'pattern',
  'secret',
  'secretHash',
  'password',
  'passwordHash',
  'token',
  'accessToken',
  'refreshToken',
  'refresh_token',
  'authorization',
  'mobile',
  'mobileNumber',
  'phone',
  'email',
  'mobile_encrypted',
  'email_encrypted',
  'mfaSecret',
];

const REDACTED = '[REDACTED]';

/** Deep-clone `input` replacing any REDACT_KEYS value with a placeholder. */
export function redact<T>(input: T, keys: string[] = REDACT_KEYS): T {
  const keyset = new Set(keys.map((k) => k.toLowerCase()));
  const walk = (val: unknown): unknown => {
    if (Array.isArray(val)) return val.map(walk);
    if (val && typeof val === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        out[k] = keyset.has(k.toLowerCase()) ? REDACTED : walk(v);
      }
      return out;
    }
    return val;
  };
  return walk(input) as T;
}
