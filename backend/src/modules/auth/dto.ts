import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Matches,
  MinLength,
} from 'class-validator';
import { AppLockMethod, OtpChannel } from '@prisma/client';

export class DeviceInfoDto {
  @IsString()
  installId!: string;

  @IsOptional()
  @IsString()
  osVersion?: string;

  @IsOptional()
  @IsString()
  appVersion?: string;
}

export class RequestMobileOtpDto {
  // E.164-ish; keep permissive but bounded.
  @Matches(/^\+?[0-9]{8,15}$/, { message: 'mobile must be 8-15 digits' })
  mobile!: string;

  @IsString()
  installId!: string;

  @IsOptional()
  @IsString()
  referralCode?: string;
}

export class VerifyMobileOtpDto {
  @Matches(/^\+?[0-9]{8,15}$/)
  mobile!: string;

  @IsString()
  @Length(4, 8)
  code!: string;

  @IsString()
  installId!: string;

  @IsOptional()
  @IsString()
  osVersion?: string;

  @IsOptional()
  @IsString()
  appVersion?: string;
}

export class RequestEmailOtpDto {
  @IsEmail()
  email!: string;
}

export class VerifyEmailOtpDto {
  @IsEmail()
  email!: string;

  @IsString()
  @Length(4, 8)
  code!: string;
}

export class RefreshDto {
  @IsString()
  refreshToken!: string;
}

export class WeeklyVerifyDto {
  @IsEnum(OtpChannel)
  channel!: OtpChannel;

  @IsString()
  @Length(4, 8)
  code!: string;
}

export class SetupAppLockDto {
  @IsEnum(AppLockMethod)
  method!: AppLockMethod;

  // The raw PIN/pattern secret; hashed server-side, never stored raw.
  @IsString()
  @MinLength(4)
  secret!: string;

  @IsOptional()
  biometricOptIn?: boolean;
}

export class VerifyAppLockDto {
  @IsString()
  secret!: string;
}
