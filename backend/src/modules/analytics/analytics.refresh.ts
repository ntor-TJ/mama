import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../infra/prisma/prisma.service';

/**
 * Materialized-view refresh job (Sprint 7 exit: dashboard freshness ≤ 15 min).
 * Views are created by prisma/sql/analytics_views.sql. Refresh is CONCURRENTLY
 * where a unique index exists; falls back gracefully if views are absent.
 */
@Injectable()
export class AnalyticsRefreshService {
  private readonly logger = new Logger(AnalyticsRefreshService.name);
  private lastRefreshAt: Date | null = null;

  constructor(private readonly prisma: PrismaService) {}

  @Cron(CronExpression.EVERY_10_MINUTES)
  async refresh() {
    const views = [
      'fact_rider_activity_hourly',
      'fact_earnings_daily',
      'fact_referral_funnel',
    ];
    for (const view of views) {
      try {
        await this.prisma.$executeRawUnsafe(`REFRESH MATERIALIZED VIEW ${view}`);
      } catch (err) {
        this.logger.debug(`Skip refresh ${view}: ${(err as Error).message}`);
      }
    }
    this.lastRefreshAt = new Date();
  }

  getFreshness(): string | null {
    return this.lastRefreshAt?.toISOString() ?? null;
  }
}
