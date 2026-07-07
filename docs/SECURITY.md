# Security & Compliance Test Plan

Maps the dev-guideline security requirements to concrete checks (Sprint 10).

## Authentication & tokens

- [ ] Rider access token expires (`JWT_ACCESS_TTL`); expired token → 401 `UNAUTHORIZED`.
- [ ] Refresh rotation: using a rotated (old) refresh token → 401; new pair issued each refresh.
- [ ] Admin token carries role; wrong `typ` rejected.
- [ ] Logout revokes all rider sessions.

## RBAC (server-side, every admin route)

- [ ] `support` cannot hit ops/super routes (`/admin/config`, `/admin/audit-logs`) → 403 `FORBIDDEN`.
- [ ] `data_analyst` cannot export `earnings`/`audit` (export role gate) → 403.
- [ ] Route guards in the admin UI are backed by server checks (bypassing the UI still 403s).

## OTP abuse & cost control

- [ ] OTP request rate-limited per target/device/IP (`RL_OTP_PER_HOUR`) → 429 `RATE_LIMITED`.
- [ ] Resend cooldown enforced → 429 `OTP_COOLDOWN`.
- [ ] Attempt cap → `OTP_MAX_ATTEMPTS`; raises an `otp_abuse` fraud signal.
- [ ] Expired challenge → `OTP_EXPIRED`.

## PII & secrets

- [ ] Mobile/email stored encrypted (`*_encrypted`) + hashed (`*_hash`); no plaintext at rest.
- [ ] Logs contain no OTP/token/PIN/password/PII (redaction list `common/logging/redact.ts`).
- [ ] Secrets loaded from env/secrets manager; `.env` never committed.
- [ ] Parameterized queries only (Prisma) — no string-built SQL except reviewed `$queryRaw`.

## Idempotency & integrity

- [ ] Duplicate ride-end tap (same key) does not double-count.
- [ ] Duplicate event upload (same `idempotency_key`) deduped.
- [ ] Entitlement is ledger-derived; no single mutable access flag.

## Audit

- [ ] Every rider-level admin view + mutation writes an `audit_logs` row (actor, action, target, before/after, request_id).
- [ ] Exports watermarked (admin id, timestamp, filters, row count) and audited.

## Dependency & secret scanning (CI)

- [ ] `npm audit --audit-level=high` runs on every PR.
- [ ] gitleaks secret scan runs on every PR.
- [ ] Android manifest audit blocks Accessibility/ungated notification listener.

## Android

- [ ] No Accessibility service; no third-party app automation.
- [ ] Notification parser + screenshot upload OFF by default (BuildConfig flags).
- [ ] Tokens in EncryptedSharedPreferences; release builds log no HTTP bodies.
- [ ] Coarse location only; app functions in reduced mode when denied.

## Load (pre-pilot)

- [ ] Event ingestion ≥ 100 events/sec sustained (batch upload).
- [ ] Dashboard queries p95 within target under seeded volume.
- [ ] OTP flow under app-open campaign burst.
