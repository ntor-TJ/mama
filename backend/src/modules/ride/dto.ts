import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
} from 'class-validator';
import { LocationSource, Platform, EarningsSource } from '@prisma/client';

export class StartRideDto {
  @IsEnum(Platform)
  platform!: Platform;

  @IsString()
  @MaxLength(80)
  idempotencyKey!: string;

  @IsOptional()
  @IsEnum(LocationSource)
  locationSource?: LocationSource;

  @IsOptional()
  @IsString()
  regionId?: string;

  @IsOptional()
  @IsString()
  geohash?: string;
}

export class EndRideDto {
  @IsString()
  @MaxLength(80)
  idempotencyKey!: string;

  @IsOptional()
  @IsString()
  regionId?: string;

  // Optional earnings captured at ride end (per admin config earnings required/optional).
  @IsOptional()
  @IsNumber()
  @IsPositive()
  @Max(100000)
  earningsAmount?: number;

  @IsOptional()
  @IsEnum(EarningsSource)
  earningsSource?: EarningsSource;
}
