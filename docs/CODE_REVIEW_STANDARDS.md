# Code Review Standards

Reviewers check **product compliance** as well as correctness.

## Block a PR if it introduces

- Hidden or undisclosed data collection, or a data category not covered by consent copy + Data Safety.
- Any automation/control/tapping of third-party apps, or Accessibility-API use for automation (ADR 0005).
- Unaudited admin access to rider-level data, or an admin mutation without actor/reason/target/before-after.
- A write endpoint that can be double-submitted from mobile without an idempotency key.
- Plaintext PII, OTPs, tokens, PINs, or passwords in logs.
- A new permission or optional-signal feature not gated behind a default-off feature flag.

## Require

- Tests for every domain-rule change (OTP expiry, weekly reverify, entitlement grant, referral
  validation, fraud scoring, idempotency, retention).
- Migration review for any schema change; reversible where practical + migration notes.
- Privacy/security review for new data categories, permissions, exports, or retention changes.
- Updated API contract (`docs/api-contract.md`) and data dictionary for contract/schema changes.

## Definition of Done

Code reviewed · tests added or documented N/A · API contract & schema updated ·
audit/security handled · user-facing copy reviewed · feature flag/default set ·
staging smoke passes · PRD/FRD/TRD acceptance criteria satisfied.
