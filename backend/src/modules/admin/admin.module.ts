import { Module } from '@nestjs/common';
import { EntitlementModule } from '../entitlement/entitlement.module';
import { AuthModule } from '../auth/auth.module';
import { AdminAuthService } from './admin-auth.service';
import { AdminRiderService } from './admin-rider.service';
import { AdminGovernanceService } from './admin-governance.service';
import { AdminAuthController, AdminController } from './admin.controller';

@Module({
  imports: [EntitlementModule, AuthModule],
  providers: [AdminAuthService, AdminRiderService, AdminGovernanceService],
  controllers: [AdminAuthController, AdminController],
})
export class AdminModule {}
