# ADR 0004: Consent, Privacy, and PII Handling

Status: Accepted · Date: 2026-07-07

## Context

DPDP Act 2023 / DPDP Rules 2025 and Google Play User Data policy require notice-first,
purpose-limited, consented collection with a deletion path and Data-Safety alignment.

## Decision

- **PII (mobile, email) is stored encrypted AND hashed.** `*_encrypted` (AES-256-GCM via
  a KMS-provided key, envelope-encrypted) for the value we must recover; `*_hash`
  (HMAC-SHA256 with a server pepper) for lookup/dedup. Plaintext PII is never logged.
- **Consent gates ingestion.** Restricted event types (location, notification, earnings,
  referral analytics) are rejected/minimized if the required consent scope is missing or withdrawn.
- **Region is coarse by default** (city/zone/geohash), not precise path, unless precise
  location is explicitly required and separately consented.
- **Log redaction** strips OTPs, tokens, PINs, passwords, and PII from all structured logs.
- **Retention jobs** are defined before pilot data collection (raw events 365d, OTP 90d,
  notification signals 90d, audit logs 2y+).

## Consequences

- A `CryptoService` centralizes encrypt/decrypt/hash; keys come from env/secrets manager.
- Consent scope checks live in the events ingestion path and any restricted collector.
