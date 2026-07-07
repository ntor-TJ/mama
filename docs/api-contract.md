# Mama API Contract (v1)

Base path: `/v1`. JSON only. TLS enforced in staging/production.

## Standard response envelope

Every endpoint returns:

```json
{
  "request_id": "req_01J...",
  "success": true,
  "data": { },
  "error": null,
  "server_time": "2026-07-07T09:30:00+05:30"
}
```

On error `success:false`, `data:null`, and:

```json
{ "error": { "code": "OTP_EXPIRED", "message": "OTP has expired", "details": {} } }
```

`request_id` is generated per request (also returned as `X-Request-Id` header and logged).
`server_time` is authoritative for client clock reconciliation (used by auth/entitlement).

## Idempotency

Write endpoints that can be double-submitted accept an `Idempotency-Key` header **or** a
body `idempotency_key`: `ride/start`, `ride/end`, `earnings`, `share/intent`,
`events/batch` (per-event `idempotency_key`), `access-credit/grant`. Repeat with the same
key returns the original result, never a duplicate side effect.

## Auth

- Rider access token: short-lived JWT (`ACCESS_TTL`, default 15m), bound to `rider_id`+`device_id`.
- Rider refresh token: rotated on every `/auth/refresh`; old token revoked.
- Admin access token: short-lived JWT after password + OTP/MFA; carries `role`.

## Rider endpoints

| Method | Path                        | Auth        | Purpose |
|--------|-----------------------------|-------------|---------|
| POST   | /auth/request-mobile-otp    | public+fp   | Send mobile OTP (rate-limited) |
| POST   | /auth/verify-mobile-otp     | challenge   | Verify mobile OTP |
| POST   | /auth/request-email-otp     | rider/partial | Send email OTP |
| POST   | /auth/verify-email-otp      | challenge   | Verify email OTP → issue tokens when both verified |
| POST   | /auth/refresh               | refresh     | Rotate tokens |
| POST   | /auth/logout                | rider       | Revoke session |
| GET    | /auth/weekly-status         | rider       | Weekly reverification due? (server due_at) |
| POST   | /auth/weekly-verify         | rider       | Complete weekly reverify with mobile OR email OTP |
| POST   | /consent/accept             | rider/partial | Record immutable consent |
| GET    | /consent/status             | rider       | Current consent scopes |
| GET    | /rider/me                   | rider       | Profile + access status |
| PUT    | /rider/me                   | rider       | Update profile basics |
| POST   | /app-lock/setup             | rider       | Store app-lock config (hash only) |
| POST   | /app-lock/verify            | rider       | Verify app-lock (server risk counter) |
| GET    | /entitlement/status         | rider       | Active/expired/pending entitlement |
| GET    | /share/challenge/status     | rider       | 0/5..5/5 progress + credit state |
| POST   | /share/intent               | rider (idem)| Record user-initiated share |
| POST   | /referral/resolve           | public      | Resolve referral code on install |
| POST   | /referral/activate          | system      | Mark referred rider verified+active |
| GET    | /referral/status            | rider       | Simple referral result |
| POST   | /ride/start                 | rider (idem)| Start ride session |
| POST   | /ride/:id/end               | rider (idem)| End session, increment count |
| POST   | /earnings                   | rider (idem)| Record earning (source=manual) |
| POST   | /events/batch               | rider (idem)| Sync offline telemetry batch |
| POST   | /privacy/delete-request     | rider       | Create account deletion ticket |

## Admin endpoints (Admin JWT + RBAC + audit)

| Method | Path                                  | Min role |
|--------|---------------------------------------|----------|
| POST   | /admin/auth/login                     | public   |
| POST   | /admin/auth/verify-otp                | challenge|
| GET    | /admin/dashboard/overview             | analyst  |
| GET    | /admin/analytics/region               | analyst  |
| GET    | /admin/analytics/platform             | analyst  |
| GET    | /admin/analytics/earnings             | ops      |
| GET    | /admin/analytics/referral             | growth   |
| GET    | /admin/analytics/data-quality         | analyst  |
| GET    | /admin/riders                         | support  |
| GET    | /admin/riders/:id                     | support  |
| POST   | /admin/riders/:id/entitlement         | ops      |
| POST   | /admin/riders/:id/support-reset       | support  |
| GET    | /admin/consent                        | ops      |
| GET    | /admin/deletion-requests              | ops      |
| POST   | /admin/exports                        | role-gated |
| GET    | /admin/exports/:id                    | role-gated |
| GET    | /admin/audit-logs                     | super    |
| GET    | /admin/fraud-signals                  | ops      |
| PATCH  | /admin/fraud-signals/:id              | ops      |
| GET    | /admin/config                         | super    |
| PUT    | /admin/config                         | super    |

Versioning: breaking changes bump the path prefix (`/v2`). Additive changes stay in `/v1`.
