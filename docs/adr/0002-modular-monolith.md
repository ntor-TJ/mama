# ADR 0002: Modular Monolith Backend

Status: Accepted · Date: 2026-07-07

## Context

MVP must ship fast with a small team, but must not paint us into a corner for scale.

## Decision

Single deployable NestJS application. Each domain is an isolated Nest module with its
own service boundary, DTOs, and (logically) its own tables:

`auth` · `consent` · `rider` · `entitlement` · `referral` · `ride` · `earnings`
· `events` · `admin` · `analytics` · `audit` · `fraud`

Cross-module calls go through injected services, never direct table access into another
module's tables. Shared infra (Prisma, Redis, config, queue, audit) lives in `common/`
and `infra/` providers.

## Consequences

- Extraction to a service later = lift a module + its tables behind an internal API.
- We forbid cross-module DB joins in application code that would couple table schemas;
  analytics is the one place allowed to read across domains (read-only, via views).
