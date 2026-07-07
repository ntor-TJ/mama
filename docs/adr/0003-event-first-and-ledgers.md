# ADR 0003: Event-First Data Model and Append-Only Ledgers

Status: Accepted · Date: 2026-07-07

## Context

The business needs auditability, replay, fraud investigation, and analytics that can
be regenerated. Access state and consent are compliance-sensitive.

## Decision

1. **Every meaningful action is a durable event** in `rider_events` (raw) with a
   client-generated `event_id` + `idempotency_key`. Analytics facts are derived from events.
2. **Entitlement is a ledger, not a mutable flag.** `entitlements` rows are append-only
   with `start_at`, `end_at`, `source`, `source_event_id`, `status`, `granted_by`, `reason`.
   Current access = evaluate ledger, never a single boolean column.
3. **Consent is append-only.** `consent_records` are immutable; withdrawal is a new row,
   never an update/delete.
4. **Audit is append-only.** Every sensitive admin action writes `audit_logs`.

## Consequences

- Writes that can be double-submitted from mobile carry idempotency keys (ride start/end,
  earnings, share events, event batch, entitlement grant).
- We never hard-delete ledger/consent/audit rows; deletion requests are handled via a
  documented anonymization workflow.
