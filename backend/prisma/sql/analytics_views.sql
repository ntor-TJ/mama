-- Mama analytics materialized views (Sprint 7, TRD §9.2).
-- MVP-scale rollups over transactional tables. Run after migrations:
--   psql "$DATABASE_URL" -f prisma/sql/analytics_views.sql
-- Refreshed every ~10 min by AnalyticsRefreshService (dashboard freshness ≤ 15 min).

-- Rider activity by rider × platform × region × hour.
CREATE MATERIALIZED VIEW IF NOT EXISTS fact_rider_activity_hourly AS
SELECT
  rs.rider_id,
  rs.platform,
  rs.start_region_id                                   AS region_id,
  date_trunc('hour', rs.start_at)                      AS hour_bucket,
  EXTRACT(DOW FROM rs.start_at)::int                   AS day_of_week,
  COUNT(*) FILTER (WHERE rs.status = 'completed')      AS rides_completed,
  COUNT(*)                                             AS sessions
FROM ride_sessions rs
GROUP BY rs.rider_id, rs.platform, rs.start_region_id,
         date_trunc('hour', rs.start_at), EXTRACT(DOW FROM rs.start_at);

CREATE UNIQUE INDEX IF NOT EXISTS fact_rider_activity_hourly_uq
  ON fact_rider_activity_hourly (rider_id, platform, region_id, hour_bucket);

-- Earnings by rider × platform × region × day.
CREATE MATERIALIZED VIEW IF NOT EXISTS fact_earnings_daily AS
SELECT
  e.rider_id,
  e.platform,
  e.region_id,
  e.service_date,
  SUM(e.amount)                                        AS earnings,
  COUNT(*)                                             AS entries,
  CASE WHEN COUNT(*) > 0 THEN SUM(e.amount) / COUNT(*) ELSE 0 END AS avg_per_entry
FROM earnings_entries e
GROUP BY e.rider_id, e.platform, e.region_id, e.service_date;

CREATE UNIQUE INDEX IF NOT EXISTS fact_earnings_daily_uq
  ON fact_earnings_daily (rider_id, platform, region_id, service_date);

-- Referral funnel by referrer × channel × day.
CREATE MATERIALIZED VIEW IF NOT EXISTS fact_referral_funnel AS
SELECT
  si.rider_id                                          AS referrer_id,
  si.channel,
  date_trunc('day', si.occurred_at)                    AS day_bucket,
  COUNT(*)                                             AS share_attempts,
  COUNT(*) FILTER (WHERE si.valid_flag)                AS valid_shares
FROM share_intent_events si
GROUP BY si.rider_id, si.channel, date_trunc('day', si.occurred_at);

CREATE UNIQUE INDEX IF NOT EXISTS fact_referral_funnel_uq
  ON fact_referral_funnel (referrer_id, channel, day_bucket);
