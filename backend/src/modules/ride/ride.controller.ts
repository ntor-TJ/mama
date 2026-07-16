import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentRider } from '../../common/auth/decorators';
import { RiderPrincipal } from '../../common/auth/principal';
import { RiderJwtGuard } from '../../common/auth/rider-jwt.guard';
import { RideService } from './ride.service';
import { EndRideDto, StartRideDto } from './dto';

@UseGuards(RiderJwtGuard)
@Controller('ride')
export class RideController {
  constructor(private readonly ride: RideService) {}

  @Post('start')
  start(@CurrentRider() rider: RiderPrincipal, @Body() dto: StartRideDto) {
    return this.ride.start(rider.riderId, dto);
  }

  @Post(':id/end')
  end(
    @CurrentRider() rider: RiderPrincipal,
    @Param('id') id: string,
    @Body() dto: EndRideDto,
  ) {
    return this.ride.end(rider.riderId, id, dto);
  }
}

