-- CreateEnum
CREATE TYPE "RiderStatus" AS ENUM ('pending', 'active', 'suspended', 'deletion_requested', 'deleted');

-- CreateEnum
CREATE TYPE "OtpChannel" AS ENUM ('mobile', 'email');

-- CreateEnum
CREATE TYPE "OtpPurpose" AS ENUM ('onboarding', 'weekly_reverify', 'app_lock_reset', 'login');

-- CreateEnum
CREATE TYPE "OtpStatus" AS ENUM ('pending', 'verified', 'expired', 'failed');

-- CreateEnum
CREATE TYPE "AppLockMethod" AS ENUM ('pin', 'pattern', 'biometric');

-- CreateEnum
CREATE TYPE "ConsentKind" AS ENUM ('terms', 'privacy');

-- CreateEnum
CREATE TYPE "ConsentPermissionStatus" AS ENUM ('accepted', 'withdrawn');

-- CreateEnum
CREATE TYPE "EntitlementSource" AS ENUM ('signup_verified', 'share_challenge', 'social_post', 'verified_referral', 'admin_grant');

-- CreateEnum
CREATE TYPE "EntitlementStatus" AS ENUM ('active', 'expired', 'revoked', 'frozen');

-- CreateEnum
CREATE TYPE "ChallengeStatus" AS ENUM ('in_progress', 'completed');

-- CreateEnum
CREATE TYPE "ReferralStatus" AS ENUM ('pending', 'otp_verified', 'verified_active', 'fraud_blocked');

-- CreateEnum
CREATE TYPE "Platform" AS ENUM ('uber', 'ola', 'rapido', 'custom');

-- CreateEnum
CREATE TYPE "RideSessionStatus" AS ENUM ('active', 'completed', 'abandoned');

-- CreateEnum
CREATE TYPE "LocationSource" AS ENUM ('gps', 'coarse', 'manual', 'denied', 'unknown');

-- CreateEnum
CREATE TYPE "EarningsSource" AS ENUM ('manual', 'notification', 'import', 'admin_adjusted');

-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('super_admin', 'ops_admin', 'growth_admin', 'data_analyst', 'support');

-- CreateEnum
CREATE TYPE "ActorType" AS ENUM ('rider', 'admin', 'system');

-- CreateEnum
CREATE TYPE "ExportStatus" AS ENUM ('pending', 'processing', 'ready', 'failed');

-- CreateEnum
CREATE TYPE "FraudReviewStatus" AS ENUM ('open', 'false_positive', 'restrict_account', 'hold_credit', 'release_credit');

-- CreateEnum
CREATE TYPE "DeletionStatus" AS ENUM ('requested', 'in_progress', 'completed', 'rejected');

-- CreateTable
CREATE TABLE "riders" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "mobile_hash" TEXT,
    "mobile_encrypted" TEXT,
    "email_hash" TEXT,
    "email_encrypted" TEXT,
    "city" TEXT,
    "vehicle_type" TEXT,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "status" "RiderStatus" NOT NULL DEFAULT 'pending',
    "mobile_verified_at" TIMESTAMP(3),
    "email_verified_at" TIMESTAMP(3),
    "referral_code" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "riders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rider_devices" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT NOT NULL,
    "install_id" TEXT NOT NULL,
    "device_hash" TEXT NOT NULL,
    "os_version" TEXT,
    "app_version" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rider_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp_challenges" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT,
    "channel" "OtpChannel" NOT NULL,
    "target_hash" TEXT NOT NULL,
    "otp_hash" TEXT NOT NULL,
    "purpose" "OtpPurpose" NOT NULL DEFAULT 'onboarding',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "max_attempts" INTEGER NOT NULL DEFAULT 5,
    "status" "OtpStatus" NOT NULL DEFAULT 'pending',
    "device_hash" TEXT,
    "ip_hash" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verified_at" TIMESTAMP(3),

    CONSTRAINT "otp_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_sessions" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT NOT NULL,
    "device_id" TEXT NOT NULL,
    "refresh_token_hash" TEXT NOT NULL,
    "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_lock_configs" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT NOT NULL,
    "method" "AppLockMethod" NOT NULL,
    "secret_hash" TEXT NOT NULL,
    "biometric_opt_in" BOOLEAN NOT NULL DEFAULT false,
    "failed_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_lock_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "weekly_verifications" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT NOT NULL,
    "week_start" DATE NOT NULL,
    "due_at" TIMESTAMP(3) NOT NULL,
    "completed_at" TIMESTAMP(3),
    "channel" "OtpChannel",
    "status" "OtpStatus" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "weekly_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consent_versions" (
    "id" TEXT NOT NULL,
    "kind" "ConsentKind" NOT NULL,
    "version" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "text_hash" TEXT NOT NULL,
    "url" TEXT,
    "effective_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consent_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consent_records" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT NOT NULL,
    "terms_version" TEXT NOT NULL,
    "privacy_version" TEXT NOT NULL,
    "data_categories" TEXT[],
    "scopes" TEXT[],
    "locale" TEXT NOT NULL DEFAULT 'en',
    "device_id" TEXT,
    "ip_hash" TEXT,
    "accepted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawn_at" TIMESTAMP(3),

    CONSTRAINT "consent_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consent_permission_state" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT NOT NULL,
    "consent_version" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "status" "ConsentPermissionStatus" NOT NULL DEFAULT 'accepted',
    "source_screen" TEXT,
    "accepted_at" TIMESTAMP(3),
    "withdrawn_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consent_permission_state_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entitlements" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT NOT NULL,
    "source" "EntitlementSource" NOT NULL,
    "source_event_id" TEXT,
    "start_at" TIMESTAMP(3) NOT NULL,
    "end_at" TIMESTAMP(3) NOT NULL,
    "status" "EntitlementStatus" NOT NULL DEFAULT 'active',
    "granted_by" TEXT,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "share_challenges" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT NOT NULL,
    "status" "ChallengeStatus" NOT NULL DEFAULT 'in_progress',
    "valid_share_count" INTEGER NOT NULL DEFAULT 0,
    "required_share_count" INTEGER NOT NULL DEFAULT 5,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "entitlement_id" TEXT,

    CONSTRAINT "share_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "share_intent_events" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT NOT NULL,
    "referral_code" TEXT NOT NULL,
    "channel" TEXT,
    "template_version" TEXT,
    "idempotency_key" TEXT,
    "valid_flag" BOOLEAN NOT NULL DEFAULT true,
    "invalid_reason" TEXT,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "share_intent_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "referrals" (
    "id" TEXT NOT NULL,
    "referrer_id" TEXT NOT NULL,
    "referee_id" TEXT,
    "code" TEXT NOT NULL,
    "status" "ReferralStatus" NOT NULL DEFAULT 'pending',
    "verified_at" TIMESTAMP(3),
    "first_session_at" TIMESTAMP(3),
    "fraud_score" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "referrals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "referral_attributions" (
    "id" TEXT NOT NULL,
    "referral_code" TEXT NOT NULL,
    "referrer_id" TEXT,
    "referred_install_id" TEXT NOT NULL,
    "referred_rider_id" TEXT,
    "click_at" TIMESTAMP(3),
    "install_at" TIMESTAMP(3),
    "otp_verified_at" TIMESTAMP(3),
    "first_session_at" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'clicked',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "referral_attributions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ride_sessions" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT NOT NULL,
    "platform" "Platform" NOT NULL,
    "start_at" TIMESTAMP(3) NOT NULL,
    "end_at" TIMESTAMP(3),
    "start_region_id" TEXT,
    "end_region_id" TEXT,
    "location_source" "LocationSource" NOT NULL DEFAULT 'unknown',
    "status" "RideSessionStatus" NOT NULL DEFAULT 'active',
    "idempotency_key" TEXT,
    "end_idempotency_key" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ride_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ride_events" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT NOT NULL,
    "session_id" TEXT,
    "platform" "Platform" NOT NULL,
    "event_type" TEXT NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    "region_id" TEXT,
    "idempotency_key" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ride_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "earnings_entries" (
    "id" TEXT NOT NULL,
    "session_id" TEXT,
    "rider_id" TEXT NOT NULL,
    "platform" "Platform" NOT NULL,
    "service_date" DATE NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "source" "EarningsSource" NOT NULL DEFAULT 'manual',
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "region_id" TEXT,
    "idempotency_key" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "earnings_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rider_events" (
    "event_id" TEXT NOT NULL,
    "rider_id" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "event_time" TIMESTAMP(3) NOT NULL,
    "session_id" TEXT,
    "device_id" TEXT,
    "app_version" TEXT,
    "platform_context" TEXT,
    "metadata_json" JSONB,
    "idempotency_key" TEXT NOT NULL,
    "ingested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rider_events_pkey" PRIMARY KEY ("event_id")
);

-- CreateTable
CREATE TABLE "event_dead_letter" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT,
    "raw_json" JSONB NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_dead_letter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_events" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT NOT NULL,
    "app_package" TEXT NOT NULL,
    "category" TEXT,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    "parsed_platform" "Platform",
    "parsed_amount" DECIMAL(12,2),
    "sanitized_hash" TEXT NOT NULL,
    "parser_version" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "location_pings" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT NOT NULL,
    "session_id" TEXT,
    "geohash" TEXT,
    "accuracy" DOUBLE PRECISION,
    "permission_state" "LocationSource" NOT NULL DEFAULT 'unknown',
    "captured_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "location_pings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deletion_requests" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT NOT NULL,
    "status" "DeletionStatus" NOT NULL DEFAULT 'requested',
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),
    "notes" TEXT,

    CONSTRAINT "deletion_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regions" (
    "id" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'IN',
    "state" TEXT,
    "city" TEXT,
    "zone" TEXT,
    "pincode" TEXT,
    "geohash" TEXT,
    "geohash_precision" INTEGER,
    "active_flag" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "regions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "AdminRole" NOT NULL DEFAULT 'support',
    "mfa_enabled" BOOLEAN NOT NULL DEFAULT true,
    "mfa_secret" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_sessions" (
    "id" TEXT NOT NULL,
    "admin_id" TEXT NOT NULL,
    "refresh_token_hash" TEXT NOT NULL,
    "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "admin_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "actor_id" TEXT,
    "actor_type" "ActorType" NOT NULL,
    "action" TEXT NOT NULL,
    "target_type" TEXT,
    "target_id" TEXT,
    "before_json" JSONB,
    "after_json" JSONB,
    "reason" TEXT,
    "ip_hash" TEXT,
    "request_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "export_jobs" (
    "id" TEXT NOT NULL,
    "admin_id" TEXT NOT NULL,
    "report" TEXT NOT NULL,
    "filters_json" JSONB NOT NULL,
    "status" "ExportStatus" NOT NULL DEFAULT 'pending',
    "row_count" INTEGER,
    "file_key" TEXT,
    "watermark_json" JSONB,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "export_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fraud_signals" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT,
    "signal_type" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'medium',
    "evidence_hash" TEXT,
    "evidence_json" JSONB,
    "review_status" "FraudReviewStatus" NOT NULL DEFAULT 'open',
    "reviewed_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMP(3),

    CONSTRAINT "fraud_signals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_quality_flags" (
    "id" TEXT NOT NULL,
    "rider_id" TEXT,
    "subject_type" TEXT NOT NULL,
    "subject_id" TEXT,
    "flag" TEXT NOT NULL,
    "details_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_quality_flags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_config" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value_json" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "config_history" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "old_value_json" JSONB,
    "new_value_json" JSONB NOT NULL,
    "version" INTEGER NOT NULL,
    "changed_by" TEXT,
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "config_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "riders_mobile_hash_key" ON "riders"("mobile_hash");

-- CreateIndex
CREATE UNIQUE INDEX "riders_email_hash_key" ON "riders"("email_hash");

-- CreateIndex
CREATE UNIQUE INDEX "riders_referral_code_key" ON "riders"("referral_code");

-- CreateIndex
CREATE INDEX "rider_devices_device_hash_idx" ON "rider_devices"("device_hash");

-- CreateIndex
CREATE UNIQUE INDEX "rider_devices_rider_id_install_id_key" ON "rider_devices"("rider_id", "install_id");

-- CreateIndex
CREATE INDEX "otp_challenges_target_hash_channel_status_idx" ON "otp_challenges"("target_hash", "channel", "status");

-- CreateIndex
CREATE INDEX "otp_challenges_rider_id_idx" ON "otp_challenges"("rider_id");

-- CreateIndex
CREATE UNIQUE INDEX "auth_sessions_refresh_token_hash_key" ON "auth_sessions"("refresh_token_hash");

-- CreateIndex
CREATE INDEX "auth_sessions_rider_id_idx" ON "auth_sessions"("rider_id");

-- CreateIndex
CREATE UNIQUE INDEX "app_lock_configs_rider_id_key" ON "app_lock_configs"("rider_id");

-- CreateIndex
CREATE INDEX "weekly_verifications_rider_id_status_idx" ON "weekly_verifications"("rider_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "weekly_verifications_rider_id_week_start_key" ON "weekly_verifications"("rider_id", "week_start");

-- CreateIndex
CREATE UNIQUE INDEX "consent_versions_kind_version_language_key" ON "consent_versions"("kind", "version", "language");

-- CreateIndex
CREATE INDEX "consent_records_rider_id_idx" ON "consent_records"("rider_id");

-- CreateIndex
CREATE UNIQUE INDEX "consent_permission_state_rider_id_category_key" ON "consent_permission_state"("rider_id", "category");

-- CreateIndex
CREATE INDEX "entitlements_rider_id_status_idx" ON "entitlements"("rider_id", "status");

-- CreateIndex
CREATE INDEX "entitlements_end_at_idx" ON "entitlements"("end_at");

-- CreateIndex
CREATE INDEX "share_challenges_rider_id_status_idx" ON "share_challenges"("rider_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "share_intent_events_idempotency_key_key" ON "share_intent_events"("idempotency_key");

-- CreateIndex
CREATE INDEX "share_intent_events_rider_id_occurred_at_idx" ON "share_intent_events"("rider_id", "occurred_at");

-- CreateIndex
CREATE INDEX "referrals_referrer_id_idx" ON "referrals"("referrer_id");

-- CreateIndex
CREATE INDEX "referrals_code_idx" ON "referrals"("code");

-- CreateIndex
CREATE INDEX "referral_attributions_referral_code_idx" ON "referral_attributions"("referral_code");

-- CreateIndex
CREATE INDEX "referral_attributions_referred_install_id_idx" ON "referral_attributions"("referred_install_id");

-- CreateIndex
CREATE UNIQUE INDEX "ride_sessions_idempotency_key_key" ON "ride_sessions"("idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "ride_sessions_end_idempotency_key_key" ON "ride_sessions"("end_idempotency_key");

-- CreateIndex
CREATE INDEX "ride_sessions_rider_id_start_at_idx" ON "ride_sessions"("rider_id", "start_at");

-- CreateIndex
CREATE UNIQUE INDEX "ride_events_idempotency_key_key" ON "ride_events"("idempotency_key");

-- CreateIndex
CREATE INDEX "ride_events_rider_id_occurred_at_idx" ON "ride_events"("rider_id", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "earnings_entries_idempotency_key_key" ON "earnings_entries"("idempotency_key");

-- CreateIndex
CREATE INDEX "earnings_entries_rider_id_service_date_idx" ON "earnings_entries"("rider_id", "service_date");

-- CreateIndex
CREATE INDEX "earnings_entries_platform_service_date_idx" ON "earnings_entries"("platform", "service_date");

-- CreateIndex
CREATE UNIQUE INDEX "rider_events_idempotency_key_key" ON "rider_events"("idempotency_key");

-- CreateIndex
CREATE INDEX "rider_events_rider_id_event_time_idx" ON "rider_events"("rider_id", "event_time");

-- CreateIndex
CREATE INDEX "rider_events_event_type_event_time_idx" ON "rider_events"("event_type", "event_time");

-- CreateIndex
CREATE INDEX "notification_events_rider_id_occurred_at_idx" ON "notification_events"("rider_id", "occurred_at");

-- CreateIndex
CREATE INDEX "location_pings_rider_id_captured_at_idx" ON "location_pings"("rider_id", "captured_at");

-- CreateIndex
CREATE INDEX "deletion_requests_status_idx" ON "deletion_requests"("status");

-- CreateIndex
CREATE INDEX "regions_city_zone_idx" ON "regions"("city", "zone");

-- CreateIndex
CREATE UNIQUE INDEX "admin_users_email_key" ON "admin_users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "admin_sessions_refresh_token_hash_key" ON "admin_sessions"("refresh_token_hash");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_created_at_idx" ON "audit_logs"("actor_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_target_type_target_id_idx" ON "audit_logs"("target_type", "target_id");

-- CreateIndex
CREATE INDEX "audit_logs_action_created_at_idx" ON "audit_logs"("action", "created_at");

-- CreateIndex
CREATE INDEX "export_jobs_admin_id_created_at_idx" ON "export_jobs"("admin_id", "created_at");

-- CreateIndex
CREATE INDEX "fraud_signals_review_status_severity_idx" ON "fraud_signals"("review_status", "severity");

-- CreateIndex
CREATE INDEX "fraud_signals_rider_id_idx" ON "fraud_signals"("rider_id");

-- CreateIndex
CREATE INDEX "data_quality_flags_flag_created_at_idx" ON "data_quality_flags"("flag", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "app_config_key_key" ON "app_config"("key");

-- CreateIndex
CREATE INDEX "config_history_key_changed_at_idx" ON "config_history"("key", "changed_at");

-- AddForeignKey
ALTER TABLE "rider_devices" ADD CONSTRAINT "rider_devices_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "otp_challenges" ADD CONSTRAINT "otp_challenges_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_lock_configs" ADD CONSTRAINT "app_lock_configs_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_verifications" ADD CONSTRAINT "weekly_verifications_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consent_permission_state" ADD CONSTRAINT "consent_permission_state_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entitlements" ADD CONSTRAINT "entitlements_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "share_challenges" ADD CONSTRAINT "share_challenges_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "share_intent_events" ADD CONSTRAINT "share_intent_events_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referrer_id_fkey" FOREIGN KEY ("referrer_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referee_id_fkey" FOREIGN KEY ("referee_id") REFERENCES "riders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_sessions" ADD CONSTRAINT "ride_sessions_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_events" ADD CONSTRAINT "ride_events_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_events" ADD CONSTRAINT "ride_events_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "ride_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "earnings_entries" ADD CONSTRAINT "earnings_entries_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "earnings_entries" ADD CONSTRAINT "earnings_entries_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "ride_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rider_events" ADD CONSTRAINT "rider_events_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_events" ADD CONSTRAINT "notification_events_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "location_pings" ADD CONSTRAINT "location_pings_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deletion_requests" ADD CONSTRAINT "deletion_requests_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_sessions" ADD CONSTRAINT "admin_sessions_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admin_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fraud_signals" ADD CONSTRAINT "fraud_signals_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

