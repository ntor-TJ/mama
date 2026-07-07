import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import configuration from './config/configuration';
import { RequestIdMiddleware } from './common/http/request-id.middleware';
import { AuthGuardsModule } from './common/auth/auth-guards.module';

// infra
import { PrismaModule } from './infra/prisma/prisma.module';
import { RedisModule } from './infra/redis/redis.module';
import { CryptoModule } from './infra/crypto/crypto.module';
import { MessagingModule } from './infra/messaging/messaging.module';
import { QueueModule } from './infra/queue/queue.module';

// cross-cutting
import { AuditModule } from './modules/audit/audit.module';

// domains
import { HealthModule } from './modules/health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { ConsentModule } from './modules/consent/consent.module';
import { RiderModule } from './modules/rider/rider.module';
import { EntitlementModule } from './modules/entitlement/entitlement.module';
import { ReferralModule } from './modules/referral/referral.module';
import { RideModule } from './modules/ride/ride.module';
import { EarningsModule } from './modules/earnings/earnings.module';
import { EventsModule } from './modules/events/events.module';
import { FraudModule } from './modules/fraud/fraud.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { AdminModule } from './modules/admin/admin.module';
import { ConfigStoreModule } from './modules/config-store/config-store.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    ScheduleModule.forRoot(),
    AuthGuardsModule,
    // infra
    PrismaModule,
    RedisModule,
    CryptoModule,
    MessagingModule,
    QueueModule,
    AuditModule,
    ConfigStoreModule,
    // domains
    HealthModule,
    AuthModule,
    ConsentModule,
    RiderModule,
    EntitlementModule,
    ReferralModule,
    RideModule,
    EarningsModule,
    EventsModule,
    FraudModule,
    AnalyticsModule,
    AdminModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
