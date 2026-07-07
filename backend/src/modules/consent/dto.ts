import { ArrayNotEmpty, IsArray, IsOptional, IsString } from 'class-validator';

/** Canonical consent data categories (must match Play Data Safety + privacy notice). */
export const DATA_CATEGORIES = [
  'identity_mobile_email',
  'device_identifiers',
  'ride_activity',
  'earnings',
  'coarse_location',
  'referral_activity',
  'notifications_optional',
  'screenshots_optional',
] as const;
export type DataCategory = (typeof DATA_CATEGORIES)[number];

export class AcceptConsentDto {
  @IsString()
  termsVersion!: string;

  @IsString()
  privacyVersion!: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  dataCategories!: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  scopes?: string[];

  @IsOptional()
  @IsString()
  locale?: string;

  @IsOptional()
  @IsString()
  deviceId?: string;
}
