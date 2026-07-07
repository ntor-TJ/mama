import { Module } from '@nestjs/common';
import { EntitlementModule } from '../entitlement/entitlement.module';
import { ReferralModule } from '../referral/referral.module';
import { RideService } from './ride.service';
import { RideController } from './ride.controller';

@Module({
  imports: [EntitlementModule, ReferralModule],
  providers: [RideService],
  controllers: [RideController],
  exports: [RideService],
})
export class RideModule {}
