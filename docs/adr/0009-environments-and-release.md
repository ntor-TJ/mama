# ADR 0009: Environments and Release Management

Status: Accepted · Date: 2026-07-07

## Environments

| Env        | Purpose                          | Data                         |
|------------|----------------------------------|------------------------------|
| local      | Developer machine                | docker-compose PG+Redis, seed |
| dev        | Shared integration               | synthetic                    |
| staging    | Production-like, pilot rehearsal | anonymized/synthetic         |
| production | Closed pilot                     | real, monitored              |

## Release rules

- All production code via PR; branch protection on `main`.
- CI gates before merge: **lint, typecheck, unit tests, secret scan, dependency audit, migration check**.
- Android: internal testing → closed testing → staged % production rollout.
- Backend: rolling / blue-green with DB migration check + health checks.
- Every release ships **migration notes, rollback plan, monitoring checklist, app-version compatibility**.

## Config & secrets

- `.env.example` documents every variable; real secrets only in a secrets manager.
- Feature flags (`notification_parser_enabled`, `screenshot_upload_enabled`, etc.) default OFF.
