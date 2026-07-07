import { Module } from '@nestjs/common';
import { EntitlementModule } from '../entitlement/entitlement.module';
import { RiderService } from './rider.service';
import { RiderController } from './rider.controller';

@Module({
  imports: [EntitlementModule],
  providers: [RiderService],
  controllers: [RiderController],
  exports: [RiderService],
})
export class RiderModule {}
