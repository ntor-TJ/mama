import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { AdminRole, DeletionStatus } from '@prisma/client';
import { Request } from 'express';
import { AdminJwtGuard } from '../../common/auth/admin-jwt.guard';
import { CurrentAdmin, MinRole, Public } from '../../common/auth/decorators';
import { AdminPrincipal } from '../../common/auth/principal';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { AdminAuthService } from './admin-auth.service';
import { AdminRiderService } from './admin-rider.service';
import { AdminGovernanceService } from './admin-governance.service';

type Ctx = Request & { requestId?: string };

// ── DTOs ──
class LoginDto {
  @IsString() email!: string;
  @IsString() password!: string;
}
class VerifyOtpDto {
  @IsString() challengeToken!: string;
  @IsString() code!: string;
}
class RiderSearchQuery extends PaginationDto {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() status?: string;
}
class EntitlementActionDto {
  @IsIn(['grant', 'extend', 'revoke', 'freeze']) action!: 'grant' | 'extend' | 'revoke' | 'freeze';
  @IsOptional() @IsInt() @Min(1) hours?: number;
  @IsString() reason!: string;
}
class SupportResetDto {
  @IsIn(['app_lock', 'otp_state']) target!: 'app_lock' | 'otp_state';
}
class ExportDto {
  @IsString() report!: string;
  @IsObject() filters!: Record<string, unknown>;
  @IsString() reason!: string;
}
class ConfigUpdateDto {
  @IsString() key!: string;
  @IsObject() value!: Record<string, unknown>;
}
class DeletionResolveDto {
  @IsEnum(DeletionStatus) status!: DeletionStatus;
}
class AuditQuery extends PaginationDto {
  @IsOptional() @IsString() actorId?: string;
  @IsOptional() @IsString() action?: string;
  @IsOptional() @IsString() targetId?: string;
  @IsOptional() @IsString() from?: string;
  @IsOptional() @IsString() to?: string;
}

// ── Auth (public) ──
@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly auth: AdminAuthService) {}

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto, @Req() req: Ctx) {
    return this.auth.login(dto.email, dto.password, { ip: req.ip, requestId: req.requestId });
  }

  @Public()
  @Post('verify-otp')
  verifyOtp(@Body() dto: VerifyOtpDto, @Req() req: Ctx) {
    return this.auth.verifyOtp(dto.challengeToken, dto.code, { ip: req.ip, requestId: req.requestId });
  }
}

// ── Rider ops + governance (admin-guarded, RBAC per route) ──
@UseGuards(AdminJwtGuard)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly riders: AdminRiderService,
    private readonly gov: AdminGovernanceService,
  ) {}

  @MinRole(AdminRole.support)
  @Get('riders')
  search(@Query() q: RiderSearchQuery, @CurrentAdmin() admin: AdminPrincipal, @Req() req: Ctx) {
    return this.riders.search(
      { q: q.q, city: q.city, status: q.status, skip: q.skip, take: q.take, page: q.page, pageSize: q.pageSize },
      admin,
      req.requestId,
    );
  }

  @MinRole(AdminRole.support)
  @Get('riders/:id')
  detail(@Param('id') id: string, @CurrentAdmin() admin: AdminPrincipal, @Req() req: Ctx) {
    return this.riders.detail(id, admin, req.requestId);
  }

  @MinRole(AdminRole.ops_admin)
  @Post('riders/:id/entitlement')
  entitlement(
    @Param('id') id: string,
    @Body() dto: EntitlementActionDto,
    @CurrentAdmin() admin: AdminPrincipal,
    @Req() req: Ctx,
  ) {
    return this.riders.manageEntitlement(id, dto.action, dto.hours ?? 24, dto.reason, admin, req.requestId);
  }

  @MinRole(AdminRole.support)
  @Post('riders/:id/support-reset')
  supportReset(
    @Param('id') id: string,
    @Body() dto: SupportResetDto,
    @CurrentAdmin() admin: AdminPrincipal,
    @Req() req: Ctx,
  ) {
    return this.riders.supportReset(id, dto.target, admin, req.requestId);
  }

  // Governance
  @MinRole(AdminRole.ops_admin)
  @Get('consent')
  consent() {
    return this.gov.consentDashboard();
  }

  @MinRole(AdminRole.ops_admin)
  @Get('deletion-requests')
  deletionRequests(@Query() q: PaginationDto & { status?: DeletionStatus }) {
    return this.gov.deletionRequests(q.status, q.skip, q.take, q.page, q.pageSize);
  }

  @MinRole(AdminRole.ops_admin)
  @Patch('deletion-requests/:id')
  resolveDeletion(
    @Param('id') id: string,
    @Body() dto: DeletionResolveDto,
    @CurrentAdmin() admin: AdminPrincipal,
    @Req() req: Ctx,
  ) {
    return this.gov.resolveDeletion(id, dto.status, admin, req.requestId);
  }

  @MinRole(AdminRole.data_analyst)
  @Post('exports')
  createExport(@Body() dto: ExportDto, @CurrentAdmin() admin: AdminPrincipal, @Req() req: Ctx) {
    return this.gov.createExport(dto.report, dto.filters, dto.reason, admin, req.requestId);
  }

  @MinRole(AdminRole.data_analyst)
  @Get('exports/:id')
  getExport(@Param('id') id: string) {
    return this.gov.getExport(id);
  }

  @MinRole(AdminRole.super_admin)
  @Get('audit-logs')
  audit(@Query() q: AuditQuery) {
    return this.gov.searchAudit(
      {
        actorId: q.actorId,
        action: q.action,
        targetId: q.targetId,
        from: q.from ? new Date(q.from) : undefined,
        to: q.to ? new Date(q.to) : undefined,
      },
      q.skip,
      q.take,
      q.page,
      q.pageSize,
    );
  }

  @MinRole(AdminRole.super_admin)
  @Get('config')
  getConfig() {
    return this.gov.getConfig();
  }

  @MinRole(AdminRole.super_admin)
  @Put('config')
  updateConfig(@Body() dto: ConfigUpdateDto, @CurrentAdmin() admin: AdminPrincipal, @Req() req: Ctx) {
    return this.gov.updateConfig(dto.key, dto.value, admin, req.requestId);
  }
}
