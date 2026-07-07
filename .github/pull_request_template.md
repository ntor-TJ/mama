## What & why

<!-- Link the FRD/TRD requirement IDs (e.g. RA-007, ENT-004, AD-011) this PR satisfies. -->

## Compliance checklist (block if any unchecked and relevant)

- [ ] No third-party app automation / Accessibility control introduced (ADR 0005)
- [ ] No hidden data collection; new data categories have consent copy + Data Safety entry
- [ ] Optional/risky capabilities gated behind a default-off feature flag
- [ ] Write endpoints that can be double-submitted use idempotency keys
- [ ] No PII/OTP/token/PIN/password in logs
- [ ] Sensitive admin actions write an audit log with actor/reason/target/before-after

## Engineering checklist

- [ ] Tests added for domain-rule changes (or documented N/A)
- [ ] Migration reviewed + reversible where practical + migration notes
- [ ] API contract & data dictionary updated
- [ ] Staging smoke test passes
