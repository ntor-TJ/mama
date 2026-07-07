import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { CurrentRider, Public } from '../../common/auth/decorators';
import { RiderPrincipal } from '../../common/auth/principal';
import { RiderJwtGuard } from '../../common/auth/rider-jwt.guard';
import { ReferralService } from './referral.service';
import { ResolveReferralDto, ShareIntentDto } from './dto';

@UseGuards(RiderJwtGuard)
@Controller()
export class ReferralController {
  constructor(private readonly referral: ReferralService) {}

  @Get('share/challenge/status')
  challengeStatus(@CurrentRider() rider: RiderPrincipal) {
    return this.referral.challengeStatus(rider.riderId);
  }

  @Post('share/intent')
  shareIntent(
    @CurrentRider() rider: RiderPrincipal,
    @Body() dto: ShareIntentDto,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.referral.recordShareIntent(rider.riderId, dto, {
      requestId: req.requestId,
    });
  }

  @Get('referral/status')
  status(@CurrentRider() rider: RiderPrincipal) {
    return this.referral.status(rider.riderId);
  }

  @Public()
  @Post('referral/resolve')
  resolve(@Body() dto: ResolveReferralDto) {
    return this.referral.resolve(dto.code, dto.installId);
  }
}
