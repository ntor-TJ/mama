# Mama Data Dictionary

PII policy: mobile/email stored as `*_encrypted` (AES-256-GCM) + `*_hash` (HMAC-SHA256).
Ledgers (`entitlements`, `consent_records`, `audit_logs`) are append-only.

## Core / transactional

| Table                | Purpose | Key columns |
|----------------------|---------|-------------|
| `riders`             | Master rider account | id, name, mobile_hash, mobile_encrypted, email_hash, email_encrypted, city, vehicle_type, status, mobile_verified_at, email_verified_at, created_at |
| `rider_devices`      | Device binding / install history | id, rider_id, install_id, device_hash, os_version, app_version, status, last_seen_at |
| `otp_challenges`     | SMS/email OTP lifecycle | id, rider_id, channel, target_hash, otp_hash, purpose, expires_at, attempts, max_attempts, status, created_at |
| `auth_sessions`      | Refresh token sessions | id, rider_id, device_id, refresh_token_hash, issued_at, expires_at, revoked_at |
| `app_lock_configs`   | App-lock secret (hash only) | id, rider_id, method, secret_hash, failed_attempts, locked_until, updated_at |
| `weekly_verifications`| Weekly reverify cycles | id, rider_id, week_start, due_at, completed_at, channel, status |
| `consent_versions`   | Published consent text | id, kind, version, language, text_hash, effective_at |
| `consent_records`    | Immutable consent ledger | id, rider_id, terms_version, privacy_version, data_categories, scopes, accepted_at, withdrawn_at, locale, device_id, ip_hash |
| `consent_permission_state` | Per-category consent state | id, rider_id, consent_version, category, status, accepted_at, withdrawn_at, source_screen |
| `entitlements`       | Append-only access ledger | id, rider_id, source, source_event_id, start_at, end_at, status, granted_by, reason, created_at |
| `share_challenges`   | 5-share challenge progress | id, rider_id, status, valid_share_count, required_share_count, started_at, completed_at, entitlement_id |
| `share_intent_events`| User-initiated share actions | id, rider_id, referral_code, channel, template_version, occurred_at, valid_flag, invalid_reason |
| `referrals`          | Referral graph | id, referrer_id, referee_id, code, status, verified_at, first_session_at, fraud_score |
| `referral_attributions`| Install/click/activation funnel | id, referral_code, referrer_id, referred_install_id, referred_rider_id, click_at, install_at, otp_verified_at, first_session_at, status |
| `ride_sessions`      | Ride sessions (core count) | id, rider_id, platform, start_at, end_at, start_region_id, end_region_id, location_source, status, idempotency_key |
| `ride_events`        | Manual ride events | id, rider_id, session_id, platform, event_type, occurred_at, region_id, idempotency_key |
| `earnings_entries`   | Manual platform earnings | id, session_id, rider_id, platform, service_date, amount, currency, source, confidence, region_id, created_at |
| `rider_events`       | Generic event stream | id (event_id), rider_id, event_type, event_time, session_id, device_id, app_version, platform_context, metadata_json, idempotency_key, ingested_at |
| `event_dead_letter`  | Rejected/invalid events | id, rider_id, raw_json, reason, created_at |
| `notification_events`| Optional parsed ride signals | id, rider_id, app_package, category, occurred_at, parsed_platform, parsed_amount, sanitized_hash, parser_version |
| `location_pings`     | Coarse region pings | id, rider_id, session_id, geohash, accuracy, captured_at, permission_state |
| `deletion_requests`  | Account deletion tickets | id, rider_id, status, requested_at, resolved_at, notes |

## Admin / governance

| Table              | Purpose | Key columns |
|--------------------|---------|-------------|
| `admin_users`      | Admin accounts | id, email, password_hash, role, mfa_enabled, mfa_secret, status, created_at |
| `admin_sessions`   | Admin refresh sessions | id, admin_id, refresh_token_hash, issued_at, expires_at, revoked_at |
| `audit_logs`       | Append-only admin audit | id, actor_id, actor_type, action, target_type, target_id, before_json, after_json, ip_hash, request_id, created_at |
| `export_jobs`      | Async export jobs | id, admin_id, report, filters_json, status, row_count, file_key, watermark_json, reason, created_at, completed_at |
| `fraud_signals`    | Fraud/data-quality queue | id, rider_id, signal_type, severity, evidence_hash, evidence_json, review_status, reviewed_by, created_at, reviewed_at |
| `data_quality_flags`| Per-record quality flags | id, rider_id, subject_type, subject_id, flag, details_json, created_at |
| `app_config`       | Versioned runtime config | id, key, value_json, version, updated_by, updated_at |
| `config_history`   | Config change audit | id, key, old_value_json, new_value_json, version, changed_by, changed_at |

## Analytics (rollups / materialized views)

| View/Table                  | Grain | Measures |
|-----------------------------|-------|----------|
| `fact_rider_activity_hourly`| rider×platform×region×hour | app opens, launches, sessions, rides |
| `fact_earnings_daily`       | rider×platform×region×day | earnings, ride count, avg/ride |
| `fact_referral_funnel`      | referrer×channel×region×day | shares, clicks, installs, verified, credits |
| `fact_access_credit_usage`  | rider×day | credits earned/consumed, access granted/blocked |
| `fact_data_quality`         | rider×week | missing earnings/region, improbable, mismatch |
| `dim_region`                | region cell | country, state, city, zone, pincode, geohash |
| `dim_platform`              | platform | uber, ola, rapido, custom |
| `dim_time`                  | time | hour, day, date, week, month |

## Retention (jobs defined pre-pilot)

| Data | Retention |
|------|-----------|
| Raw ride/earnings/referral events | 365 days raw; aggregates longer |
| OTP challenges | anonymize after 90 days |
| Notification signals | minimized, 90 days |
| Device/install data | active + 180 days |
| Audit logs | ≥ 2 years |
| Exports | policy-controlled, signed URLs |
