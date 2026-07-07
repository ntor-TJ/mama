import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { OtpChannel } from '@prisma/client';
import { CurrentRider, Public } from '../../common/auth/decorators';
import { RiderPrincipal } from '../../common/auth/principal';
import { RiderJwtGuard } from '../../common/auth/rider-jwt.guard';
import { AuthService } from './auth.service';
import { AppLockService } from './app-lock.service';
import { WeeklyService } from './weekly.service';
import {
  RefreshDto,
  RequestEmailOtpDto,
  RequestMobileOtpDto,
  SetupAppLockDto,
  VerifyAppLockDto,
  VerifyEmailOtpDto,
  VerifyMobileOtpDto,
  WeeklyVerifyDto,
} from './dto';

type Ctx = Request & { requestId?: string };

@UseGuards(RiderJwtGuard)
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly appLock: AppLockService,
    private readonly weekly: WeeklyService,
  ) {}

  // ── Onboarding (public until tokens issued) ──

  @Public()
  @HttpCode(200)
  @Post('request-mobile-otp')
  requestMobileOtp(@Body() dto: RequestMobileOtpDto, @Req() req: Ctx) {
    return this.auth.requestMobileOtp(dto, { ip: req.ip, requestId: req.requestId });
  }

  @Public()
  @HttpCode(200)
  @Post('verify-mobile-otp')
  verifyMobileOtp(@Body() dto: VerifyMobileOtpDto, @Req() req: Ctx) {
    return this.auth.verifyMobileOtp(dto, { ip: req.ip, requestId: req.requestId });
  }

  // Email OTP happens after mobile — partial rider identified via mobile verify
  // response; the client passes riderId through a short-lived partial token.
  // For MVP the rider is looked up from the verified mobile; here we accept the
  // rider principal once a partial/rider token exists, else fall back to lookup.
  @Public()
  @HttpCode(200)
  @Post('request-email-otp')
  requestEmailOtp(@Body() dto: RequestEmailOtpDto & { riderId: string }, @Req() req: Ctx) {
    return this.auth.requestEmailOtp(dto.riderId, dto, { ip: req.ip, requestId: req.requestId });
  }

  @Public()
  @HttpCode(200)
  @Post('verify-email-otp')
  verifyEmailOtp(@Body() dto: VerifyEmailOtpDto & { riderId: string }, @Req() req: Ctx) {
    return this.auth.verifyEmailOtp(dto.riderId, dto, { ip: req.ip, requestId: req.requestId });
  }

  @Public()
  @HttpCode(200)
  @Post('refresh')
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @HttpCode(200)
  @Post('logout')
  logout(@CurrentRider() rider: RiderPrincipal) {
    return this.auth.logout(rider.riderId);
  }

  // ── App lock (Sprint 3) ──

  @Post('app-lock/setup')
  setupAppLock(
    @CurrentRider() rider: RiderPrincipal,
    @Body() dto: SetupAppLockDto,
    @Req() req: Ctx,
  ) {
    return this.appLock.setup(rider.riderId, dto, { requestId: req.requestId });
  }

  @HttpCode(200)
  @Post('app-lock/verify')
  verifyAppLock(
    @CurrentRider() rider: RiderPrincipal,
    @Body() dto: VerifyAppLockDto,
    @Req() req: Ctx,
  ) {
    return this.appLock.verify(rider.riderId, dto.secret, { requestId: req.requestId });
  }

  // ── Weekly reverification (Sprint 3) ──

  @Get('weekly-status')
  weeklyStatus(@CurrentRider() rider: RiderPrincipal) {
    return this.weekly.status(rider.riderId);
  }

  @HttpCode(200)
  @Post('weekly-request-otp')
  weeklyRequestOtp(
    @CurrentRider() rider: RiderPrincipal,
    @Body() body: { channel: OtpChannel },
    @Req() req: Ctx,
  ) {
    return this.weekly.requestOtp(rider.riderId, body.channel, { requestId: req.requestId });
  }

  @HttpCode(200)
  @Post('weekly-verify')
  weeklyVerify(
    @CurrentRider() rider: RiderPrincipal,
    @Body() dto: WeeklyVerifyDto,
    @Req() req: Ctx,
  ) {
    return this.weekly.verify(rider.riderId, dto.channel, dto.code, { requestId: req.requestId });
  }
}
