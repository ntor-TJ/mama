import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentRider } from '../../common/auth/decorators';
import { RiderPrincipal } from '../../common/auth/principal';
import { RiderJwtGuard } from '../../common/auth/rider-jwt.guard';
import { EntitlementService } from './entitlement.service';

@UseGuards(RiderJwtGuard)
@Controller('entitlement')
export class EntitlementController {
  constructor(private readonly entitlement: EntitlementService) {}

  @Get('status')
  status(@CurrentRider() rider: RiderPrincipal) {
    return this.entitlement.status(rider.riderId);
  }
}
