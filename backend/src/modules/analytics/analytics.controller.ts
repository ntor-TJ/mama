import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AdminRole, Platform } from '@prisma/client';
import { IsEnum, IsISO8601, IsOptional, IsString } from 'class-validator';
import { AdminJwtGuard } from '../../common/auth/admin-jwt.guard';
import { MinRole } from '../../common/auth/decorators';
import { AnalyticsService, AnalyticsFilter } from './analytics.service';

class AnalyticsQuery {
  @IsOptional() @IsISO8601() from?: string;
  @IsOptional() @IsISO8601() to?: string;
  @IsOptional() @IsEnum(Platform) platform?: Platform;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() riderId?: string;
}

function toFilter(q: AnalyticsQuery): AnalyticsFilter {
  return {
    from: q.from ? new Date(q.from) : undefined,
    to: q.to ? new Date(q.to) : undefined,
    platform: q.platform,
    city: q.city,
    riderId: q.riderId,
  };
}

@UseGuards(AdminJwtGuard)
@Controller('admin')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @MinRole(AdminRole.data_analyst)
  @Get('dashboard/overview')
  overview(@Query() q: AnalyticsQuery) {
    return this.analytics.overview(toFilter(q));
  }

  @MinRole(AdminRole.data_analyst)
  @Get('analytics/platform')
  platform(@Query() q: AnalyticsQuery) {
    return this.analytics.platform(toFilter(q));
  }

  @MinRole(AdminRole.data_analyst)
  @Get('analytics/region')
  region(@Query() q: AnalyticsQuery) {
    return this.analytics.region(toFilter(q));
  }

  @MinRole(AdminRole.ops_admin)
  @Get('analytics/earnings')
  earnings(@Query() q: AnalyticsQuery) {
    return this.analytics.earnings(toFilter(q));
  }

  @MinRole(AdminRole.growth_admin)
  @Get('analytics/referral')
  referral(@Query() q: AnalyticsQuery) {
    return this.analytics.referralFunnel(toFilter(q));
  }

  @MinRole(AdminRole.data_analyst)
  @Get('analytics/data-quality')
  dataQuality() {
    return this.analytics.dataQuality();
  }
}
