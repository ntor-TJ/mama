import { Type } from 'class-transformer';
import {
  IsArray,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class BatchEventDto {
  @IsString()
  @MaxLength(120)
  eventId!: string;

  @IsString()
  @MaxLength(64)
  eventType!: string;

  @IsISO8601()
  occurredAt!: string;

  @IsString()
  @MaxLength(120)
  idempotencyKey!: string;

  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsOptional()
  @IsString()
  appVersion?: string;

  @IsOptional()
  @IsString()
  platformContext?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class EventsBatchDto {
  @IsString()
  deviceId!: string;

  @IsOptional()
  @IsString()
  schemaVersion?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BatchEventDto)
  events!: BatchEventDto[];
}
