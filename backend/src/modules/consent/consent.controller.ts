import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { CurrentRider } from '../../common/auth/decorators';
import { RiderPrincipal } from '../../common/auth/principal';
import { RiderJwtGuard } from '../../common/auth/rider-jwt.guard';
import { ConsentService } from './consent.service';
import { AcceptConsentDto } from './dto';

@UseGuards(RiderJwtGuard)
@Controller('consent')
export class ConsentController {
  constructor(private readonly consent: ConsentService) {}

  @Post('accept')
  accept(
    @CurrentRider() rider: RiderPrincipal,
    @Body() dto: AcceptConsentDto,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.consent.accept(rider.riderId, dto, {
      ip: req.ip,
      requestId: req.requestId,
    });
  }

  @Get('status')
  status(@CurrentRider() rider: RiderPrincipal) {
    return this.consent.status(rider.riderId);
  }
}
