import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { RiderJwtGuard } from './rider-jwt.guard';
import { AdminJwtGuard } from './admin-jwt.guard';

/**
 * Makes the JWT guards (and JwtService) available application-wide so any
 * controller can `@UseGuards(RiderJwtGuard)` / `@UseGuards(AdminJwtGuard)`.
 * Secrets are passed per-operation in the guard/service, so JwtModule is
 * registered without a global default secret.
 */
@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [RiderJwtGuard, AdminJwtGuard],
  exports: [RiderJwtGuard, AdminJwtGuard, JwtModule],
})
export class AuthGuardsModule {}
