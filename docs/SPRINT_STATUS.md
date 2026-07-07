# Sprint Status

Traceability from the Sprint Plan to what's implemented in this repo. FRD/TRD IDs in parentheses.

| Sprint | Scope | Status | Where |
|--------|-------|--------|-------|
| 0 | Architecture, compliance, delivery setup | ✅ | `docs/`, `infra/`, `.github/`, root config |
| 1 | Backend skeleton (all modules), Prisma schema+migrations, Redis, response envelope, config; admin shell; android shell | ✅ | `backend/`, `admin/`, `android/` |
| 2 | Onboarding, consent (immutable), mobile+email OTP, profile, rate limits, admin verification read model (RA-001..004, AUTH-001..008, TR-004/006) | ✅ | `backend/src/modules/{auth,consent,rider}` |
| 3 | App lock, biometric, weekly Wednesday reverification (server due_at), lockout, audit (RA-005..007, AUTH-003..005) | ✅ | `backend/src/modules/auth` (app-lock, weekly) + android app-lock |
| 4 | Home, platform shortcuts, ride start/end idempotent, earnings, Room offline queue, WorkManager sync (RA-008..012/020, DC-001..003/006) | ✅ | `backend/src/modules/{ride,earnings,events}` + android |
| 5 | Entitlement ledger, share challenge, referral attribution, anti-abuse (RA-016..019, ENT-*, GR-*, AF-*) | ✅ | `backend/src/modules/{entitlement,referral}` |
| 6 | Admin auth/MFA, RBAC, rider search/detail, entitlement mgmt, support reset, audit (AD-001/002/007/008/011/012) | ✅ | `backend/src/modules/admin`, `admin/app/(dashboard)` |
| 7 | Analytics materialized views + dashboards (AD-003..006/009/010, TR-010) | ✅ | `backend/src/modules/analytics`, `backend/prisma/sql`, `admin/app` |
| 8 | Consent/privacy admin, deletion requests, exports+watermark, audit search, config (AD-013/015/016/017) | ✅ | `backend/src/modules/{admin,consent,events}` + admin |
| 9 | Fraud/data-quality queue; notification parser + screenshot pilot (flagged OFF) (AD-014, AF-*, TR-008/009) | ✅ | `backend/src/modules/fraud`, feature flags, android (gated) |
| 10 | E2E/security tests, monitoring, backups/rollback, pilot runbook | ✅ | `backend/test/`, `docs/RUNBOOK.md`, monitoring hooks |

Legend: ✅ implemented in code · MVP scope. Optional-signal features (notification parser,
screenshot upload) are implemented behind flags that default **off** and require compliance
sign-off before enabling (Sprint 9 exit criteria).
