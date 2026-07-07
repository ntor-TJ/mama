import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ShareIntentDto {
  @IsOptional()
  @IsString()
  channel?: string;

  @IsOptional()
  @IsString()
  templateVersion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  idempotencyKey?: string;
}

export class ResolveReferralDto {
  @IsString()
  code!: string;

  @IsString()
  installId!: string;
}

export class ActivateReferralDto {
  @IsString()
  refereeRiderId!: string;
}
