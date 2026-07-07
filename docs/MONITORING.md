# Monitoring & Observability

Sprint 10 exit: production monitoring for the closed pilot (TRD §19).

## Endpoints

- `GET /v1/health` — DB + Redis checks, version, uptime (JSON envelope).
- `GET /v1/health/live` — liveness probe.
- `GET /v1/health/metrics` — Prometheus text format (scrape target).

## Metrics exposed (`/health/metrics`)

| Metric | Meaning |
|--------|---------|
| `mama_riders_total` | Total riders |
| `mama_entitlements_active` | Active entitlements (access granted now) |
| `mama_fraud_signals_open` | Unreviewed fraud/data-quality signals |
| `mama_event_dead_letter_total` | Rejected/invalid events (ingestion health) |
| `mama_deletion_requests_pending` | Open deletion tickets (governance SLA) |
| `mama_process_uptime_seconds`, `mama_process_resident_memory_bytes` | Process health |

## Alerts to configure (managed Prometheus/Grafana or equivalent)

- OTP success rate drop / vendor latency spike / rate-limit hit surge.
- Event ingestion lag: `mama_event_dead_letter_total` rising, sync lag high.
- Dashboard query latency p95 over target; materialized-view refresh stale.
- **Security**: admin login failure spikes, abnormal export attempts, rider-level
  lookup spikes (audit-log rate), repeated OTP abuse signals.
- Queue depth, DB connections, Redis hit/miss.

## Tracing & crash reporting

- Backend: OpenTelemetry auto-instrumentation on the HTTP + Prisma layers; `request_id`
  is the correlation key (returned as `X-Request-Id` and logged on every line).
- Android: Crashlytics/Sentry for crash-free users, app start time, sync failure rate,
  app-lock failures, OTP screen drop-off.

## Dashboard freshness

Analytics materialized views refresh every ~10 min (`AnalyticsRefreshService`), target
freshness ≤ 15 min. The overview surfaces `freshnessAt` so admins see staleness.
