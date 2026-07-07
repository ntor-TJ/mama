import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AdminRole, FraudReviewStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { Request } from 'express';
import { AdminJwtGuard } from '../../common/auth/admin-jwt.guard';
import { CurrentAdmin, MinRole } from '../../common/auth/decorators';
import { AdminPrincipal } from '../../common/auth/principal';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { FraudService } from './fraud.service';

class ReviewDto {
  @IsEnum(FraudReviewStatus)
  outcome!: FraudReviewStatus;
}

class ListFraudQuery extends PaginationDto {
  @IsOptional()
  @IsEnum(FraudReviewStatus)
  status?: FraudReviewStatus;

  @IsOptional()
  @IsString()
  severity?: string;
}

@UseGuards(AdminJwtGuard)
@Controller('admin/fraud-signals')
export class FraudController {
  constructor(private readonly fraud: FraudService) {}

  @MinRole(AdminRole.ops_admin)
  @Get()
  async list(@Query() q: ListFraudQuery) {
    const { items, total } = await this.fraud.list({
      status: q.status,
      severity: q.severity,
      skip: q.skip,
      take: q.take,
    });
    return paginate(items, total, q.page, q.pageSize);
  }

  @MinRole(AdminRole.ops_admin)
  @Patch(':id')
  review(
    @Param('id') id: string,
    @Body() dto: ReviewDto,
    @CurrentAdmin() admin: AdminPrincipal,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.fraud.review(id, dto.outcome, {
      adminId: admin.adminId,
      requestId: req.requestId,
    });
  }
}
