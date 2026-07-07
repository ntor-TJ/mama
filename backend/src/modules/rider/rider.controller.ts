import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { Request } from 'express';
import { CurrentRider } from '../../common/auth/decorators';
import { RiderPrincipal } from '../../common/auth/principal';
import { RiderJwtGuard } from '../../common/auth/rider-jwt.guard';
import { RiderService } from './rider.service';

class UpdateProfileDto {
  @IsOptional() @IsString() @MaxLength(80) name?: string;
  @IsOptional() @IsString() @MaxLength(80) city?: string;
  @IsOptional() @IsString() @MaxLength(40) vehicleType?: string;
  @IsOptional() @IsString() @MaxLength(10) locale?: string;
}

@UseGuards(RiderJwtGuard)
@Controller()
export class RiderController {
  constructor(private readonly rider: RiderService) {}

  @Get('rider/me')
  me(@CurrentRider() rider: RiderPrincipal) {
    return this.rider.me(rider.riderId);
  }

  @Put('rider/me')
  update(@CurrentRider() rider: RiderPrincipal, @Body() dto: UpdateProfileDto) {
    return this.rider.update(rider.riderId, dto);
  }

  @Post('privacy/delete-request')
  deleteRequest(
    @CurrentRider() rider: RiderPrincipal,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.rider.requestDeletion(rider.riderId, { requestId: req.requestId });
  }
}
