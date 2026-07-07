import { Module } from '@nestjs/common';
import { EntitlementModule } from '../entitlement/entitlement.module';
import { ReferralModule } from '../referral/referral.module';
import { FraudModule } from '../fraud/fraud.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OtpService } from './otp.service';
import { TokenService } from './token.service';
import { AppLockService } from './app-lock.service';
import { WeeklyService } from './weekly.service';

@Module({
  imports: [EntitlementModule, ReferralModule, FraudModule],
  controllers: [AuthController],
  providers: [AuthService, OtpService, TokenService, AppLockService, WeeklyService],
  exports: [OtpService, TokenService, AppLockService, WeeklyService],
})
export class AuthModule {}
