# Mama Pilot Runbook & Support SOP

## Deploy (backend)

1. Merge to `main` after CI green (lint, typecheck, tests, secret scan, dep audit, migration check).
2. Build image, run `prisma migrate deploy` as a pre-deploy step against the target DB.
3. Rolling / blue-green deploy; watch `/v1/health` and error rate for 10 min.
4. Refresh materialized views job runs on schedule; verify freshness metadata on the admin overview.

## Rollback

- Backend: redeploy previous image tag. Migrations are written reversible where practical;
  each migration folder documents its down path in `migration-notes.md`. If a migration is
  not safely reversible, roll forward with a corrective migration.
- Android: halt staged rollout in Play Console; previous version stays serving.

## Backups & recovery

- Managed PostgreSQL: daily automated backups + point-in-time recovery enabled.
- Verify a restore into a scratch instance before pilot go-live.
- Redis is cache/ephemeral state only — no source-of-truth data; safe to flush/rebuild.

## Monitoring checklist (pilot go/no-go)

- [ ] Crash-free users, app start time (Crashlytics/Sentry)
- [ ] OTP request/success rate, vendor latency, rate-limit hits
- [ ] Event ingestion count, dead-letter rate, sync lag
- [ ] Dashboard query latency, materialized-view refresh status
- [ ] Admin login failures, export attempts, rider-level lookup spikes (alerting)
- [ ] Queue depth, DB connections, Redis hit/miss

## Support SOP (rider issues)

| Issue | Action | Role | Audited |
|-------|--------|------|---------|
| OTP not received | Confirm cooldown/rate-limit; advise email fallback; last resort support-reset | Support | ✅ |
| Locked out (app lock) | Rider self-serves reset via mobile/email OTP; support cannot read the PIN | Support | ✅ |
| Entitlement dispute | Inspect entitlement ledger; grant/extend with reason code | Ops | ✅ |
| Deletion request | Confirm identity, set ticket in progress, run anonymization workflow | Ops | ✅ |
| Suspected fraud | Review fraud queue; false-positive / restrict / hold-credit | Ops | ✅ |

Every rider-level view and admin mutation writes an `audit_logs` row (actor, action, target,
before/after, request_id, timestamp). Bulk exports require role permission and are watermarked.

## Incident contacts

- On-call backend: <fill in>
- On-call mobile: <fill in>
- Security/compliance owner: <fill in>
- Founder/product: <fill in>
