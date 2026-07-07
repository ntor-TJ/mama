# ADR 0001: Technology Stack Selection

Status: Accepted · Date: 2026-07-07 · Owner: Full-stack Lead / Architect

## Context

Mama needs an Android-first rider app, an admin web dashboard, and a backend that
handles auth/OTP, consent, entitlement, referrals, ride/earnings/event ingestion,
and analytics. The TRD (§22) and FRD (§16) both recommend a Kotlin/NestJS/Next.js
stack with PostgreSQL + Redis. The team is lean and MVP delivery speed matters.

## Decision

| Layer         | Choice                                                                 |
|---------------|------------------------------------------------------------------------|
| Android       | Kotlin, Jetpack Compose, Room, DataStore, WorkManager, Keystore, BiometricPrompt |
| Backend       | NestJS + TypeScript (modular monolith)                                  |
| Admin Web     | Next.js (App Router) + React + TypeScript                               |
| ORM/Migrations| Prisma (typed schema, first-class migrations, fast DX)                  |
| Database      | PostgreSQL                                                              |
| Cache/State   | Redis (OTP challenge state, rate limits, idempotency locks, cache)      |
| Async         | Local in-process queue abstraction for MVP; swap for SQS/Rabbit at scale |
| Analytics     | PostgreSQL materialized views (MVP); ClickHouse/BigQuery only when volume justifies |
| Monitoring    | OpenTelemetry hooks, Sentry/Crashlytics, Prometheus-friendly metrics    |

## Rationale

- **Shared TypeScript** across backend and admin reduces context switching and lets
  us share DTO/contract types.
- **Prisma** over TypeORM: schema-first modeling of ~25 tables, reversible migrations,
  and generated types keep the domain honest.
- **PostgreSQL-first analytics** avoids premature warehouse cost (TRD Decision Log).
- **Modular monolith** keeps domain boundaries in code and tables without microservice ops overhead.

## Consequences

- We defer a real message broker; the `QueueService` abstraction must be broker-agnostic
  so the swap is a driver change, not a rewrite.
- Analytics rollups are async jobs writing to materialized views / rollup tables; rider APIs stay fast.
