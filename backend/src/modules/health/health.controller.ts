import { Controller, Get, Res } from '@nestjs/common';
import { Response } from 'express';
import { Public } from '../../common/auth/decorators';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Public()
  @Get()
  async health() {
    const [db, cache] = await Promise.all([this.checkDb(), this.checkRedis()]);
    const ok = db && cache;
    return {
      status: ok ? 'ok' : 'degraded',
      checks: { database: db ? 'up' : 'down', redis: cache ? 'up' : 'down' },
      version: process.env.npm_package_version ?? '0.1.0',
      uptime_seconds: Math.round(process.uptime()),
    };
  }

  @Public()
  @Get('live')
  live() {
    return { status: 'ok' };
  }

  /**
   * Prometheus-format metrics (Sprint 10 monitoring). Bypasses the JSON envelope
   * with @Res so scrapers get text/plain. Exposes key operational gauges:
   * riders, active entitlements, pending fraud signals, dead-letter events,
   * deletion requests — plus process uptime/memory.
   */
  @Public()
  @Get('metrics')
  async metrics(@Res() res: Response) {
    const [riders, activeEntitlements, openFraud, deadLetters, pendingDeletions] =
      await Promise.all([
        this.prisma.rider.count().catch(() => 0),
        this.prisma.entitlement.count({ where: { status: 'active' } }).catch(() => 0),
        this.prisma.fraudSignal.count({ where: { reviewStatus: 'open' } }).catch(() => 0),
        this.prisma.eventDeadLetter.count().catch(() => 0),
        this.prisma.deletionRequest.count({ where: { status: 'requested' } }).catch(() => 0),
      ]);
    const mem = process.memoryUsage();
    const lines = [
      '# HELP mama_riders_total Total riders',
      '# TYPE mama_riders_total gauge',
      `mama_riders_total ${riders}`,
      '# HELP mama_entitlements_active Active entitlements',
      '# TYPE mama_entitlements_active gauge',
      `mama_entitlements_active ${activeEntitlements}`,
      '# HELP mama_fraud_signals_open Open fraud signals',
      '# TYPE mama_fraud_signals_open gauge',
      `mama_fraud_signals_open ${openFraud}`,
      '# HELP mama_event_dead_letter_total Dead-letter events',
      '# TYPE mama_event_dead_letter_total counter',
      `mama_event_dead_letter_total ${deadLetters}`,
      '# HELP mama_deletion_requests_pending Pending deletion requests',
      '# TYPE mama_deletion_requests_pending gauge',
      `mama_deletion_requests_pending ${pendingDeletions}`,
      '# HELP mama_process_uptime_seconds Process uptime',
      '# TYPE mama_process_uptime_seconds gauge',
      `mama_process_uptime_seconds ${Math.round(process.uptime())}`,
      '# HELP mama_process_resident_memory_bytes Resident memory',
      '# TYPE mama_process_resident_memory_bytes gauge',
      `mama_process_resident_memory_bytes ${mem.rss}`,
    ];
    res.setHeader('Content-Type', 'text/plain; version=0.0.4');
    res.send(lines.join('\n') + '\n');
  }

  private async checkDb(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }

  private async checkRedis(): Promise<boolean> {
    try {
      return (await this.redis.raw.ping()) === 'PONG';
    } catch {
      return false;
    }
  }
}
