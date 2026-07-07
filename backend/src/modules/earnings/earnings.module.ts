import { Module } from '@nestjs/common';
import {
  Body,
  Controller,
  Injectable,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
} from 'class-validator';
import { EarningsSource, Platform, Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { QueueService, Topic } from '../../infra/queue/queue.service';
import { CurrentRider } from '../../common/auth/decorators';
import { RiderPrincipal } from '../../common/auth/principal';
import { RiderJwtGuard } from '../../common/auth/rider-jwt.guard';
import { EntitlementModule } from '../entitlement/entitlement.module';

class SubmitEarningsDto {
  @IsEnum(Platform)
  platform!: Platform;

  @IsNumber()
  @IsPositive()
  @Max(100000, { message: 'amount looks too large' })
  amount!: number;

  @IsOptional()
  @IsString()
  serviceDate?: string; // ISO date; defaults to today

  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsOptional()
  @IsString()
  regionId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  idempotencyKey?: string;
}

/**
 * Manual earnings entry (Sprint 4, FRD RA-012, DC-003). Always source=manual,
 * INR default. Rider never sees earnings analytics — only admin does (§15).
 * Range-validated; obvious outliers get a data-quality flag downstream.
 */
@Injectable()
export class EarningsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
  ) {}

  async submit(riderId: string, dto: SubmitEarningsDto) {
    if (dto.idempotencyKey) {
      const existing = await this.prisma.earningsEntry.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
      });
      if (existing) return { earningId: existing.id, duplicate: true };
    }

    const serviceDate = dto.serviceDate ? new Date(dto.serviceDate) : new Date();
    const entry = await this.prisma.earningsEntry.create({
      data: {
        riderId,
        sessionId: dto.sessionId ?? null,
        platform: dto.platform,
        serviceDate,
        amount: new Prisma.Decimal(dto.amount),
        currency: 'INR',
        source: EarningsSource.manual,
        regionId: dto.regionId ?? null,
        idempotencyKey: dto.idempotencyKey ?? null,
      },
    });

    this.queue.enqueue(Topic.EARNINGS_SUBMITTED, {
      riderId,
      earningId: entry.id,
      platform: dto.platform,
      amount: dto.amount,
    });

    // Rider response is intentionally minimal (no analytics leak).
    return { earningId: entry.id, recorded: true };
  }
}

@UseGuards(RiderJwtGuard)
@Controller('earnings')
export class EarningsController {
  constructor(private readonly earnings: EarningsService) {}

  @Post()
  submit(@CurrentRider() rider: RiderPrincipal, @Body() dto: SubmitEarningsDto) {
    return this.earnings.submit(rider.riderId, dto);
  }
}

@Module({
  imports: [EntitlementModule],
  providers: [EarningsService],
  controllers: [EarningsController],
  exports: [EarningsService],
})
export class EarningsModule {}
