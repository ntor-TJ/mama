# Mama

Android-first productivity and analytics platform for multi-platform ride/delivery workers (Uber, Ola, Rapido, custom apps).

Two product surfaces backed by a modular-monolith backend:

1. **Rider Android App** (`android/`) — Kotlin + Jetpack Compose. Onboarding, OTP, app lock, weekly re-verification, ride logging, manual earnings, referral/share unlock, offline sync.
2. **Admin Command Page** (`admin/`) — Next.js + TypeScript. Operational analytics, rider search, entitlement management, consent/privacy, exports, fraud queue, configuration.
3. **Backend API** (`backend/`) — NestJS + TypeScript, PostgreSQL (Prisma), Redis. Auth/OTP, consent ledger, entitlement ledger, referral, ride/earnings/event ingestion, analytics, audit, fraud.

> Source of truth: `Mama_PRD_v2.docx`, `Mama_FRD_v2.docx`, `Mama_TRD_Architecture_v1.docx`, and `Mama_Sprint_Plan_and_Development_Guidelines.md`.

## Compliance guardrails (hard requirements)

- **No** auto-accept / auto-reject / auto-cancel / hidden tapping / automation inside third-party apps. No Accessibility-API control.
- **No** hidden data collection. Explicit, versioned, immutable consent.
- **No** scraping of contacts, private messages, or social posts.
- Notification parsing and screenshot upload are **optional, feature-gated, off by default, consented, and minimized**.
- Google Play Data Safety, privacy policy, consent screens, and actual behavior must match.
- **No** payment/pricing module in MVP — access is controlled by free-day referral/share entitlement.

## Repository layout

```
mama/
├── backend/            NestJS modular monolith (auth, consent, rider, entitlement,
│                       referral, ride, earnings, events, admin, analytics, audit, fraud)
├── admin/              Next.js admin command page
├── android/            Kotlin / Jetpack Compose rider app
├── docs/               ADRs, API contract, data dictionary, runbook
├── infra/              docker-compose (Postgres + Redis) for local dev
└── .github/workflows/  CI (lint, typecheck, test, secret scan, dep audit)
```

## Quick start (backend + admin)

Prerequisites: Node 20+, Docker (for Postgres + Redis), npm.

```bash
# 1. Install deps for all workspaces
npm install

# 2. Start Postgres + Redis
npm run infra:up

# 3. Backend
cd backend
cp .env.example .env
npx prisma migrate deploy       # apply migrations
npm run seed                    # seed admin users, config, fixtures
npm run start:dev               # http://localhost:3000/v1/health

# 4. Admin (new terminal)
cd admin
cp .env.example .env.local
npm run dev                     # http://localhost:3001
```

Android app: open `android/` in Android Studio (Giraffe+), sync Gradle, run on API 26+.

## Sprint status

Implemented in this codebase, sprint-by-sprint — see [`docs/SPRINT_STATUS.md`](docs/SPRINT_STATUS.md).

## Environments

`local` → `dev` → `staging` → `production`. See [`docs/adr/0009-environments-and-release.md`](docs/adr/0009-environments-and-release.md) and [`docs/RUNBOOK.md`](docs/RUNBOOK.md).
