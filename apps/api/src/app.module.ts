import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ZodValidationPipe } from 'nestjs-zod';
import { validateEnv } from './core/config/env';
import { CoreModule } from './core/core.module';
import { JwtAuthGuard } from './core/security/guards/jwt-auth.guard';
import { OriginGuard } from './core/security/guards/origin.guard';
import { RolesGuard } from './core/security/guards/roles.guard';
import { DecimalInterceptor } from './core/http/interceptors/decimal.interceptor';
import { IdempotencyInterceptor } from './core/http/interceptors/idempotency.interceptor';
import { PrismaExceptionFilter } from './core/http/filters/prisma-exception.filter';
import { ZodExceptionFilter } from './core/http/filters/zod-exception.filter';
import { AiModule } from './integrations/anthropic/ai.module';
import { NotificationsModule } from './integrations/messaging/notifications.module';
import { AgmarknetModule } from './integrations/agmarknet/agmarknet.module';
import { AgoraModule } from './integrations/agora/agora.module';
import { RoutesDistanceModule } from './integrations/google-routes/routes-distance.module';
import { SpreadsheetsModule } from './integrations/spreadsheets/spreadsheets.module';
import { ActivityModule } from './modules/activity/activity.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { FarmersModule } from './modules/farmers/farmers.module';
import { FposModule } from './modules/fpos/fpos.module';
import { RequestsModule } from './modules/requests/requests.module';
import { AssistanceModule } from './modules/assistance/assistance.module';
import { ResourcesModule } from './modules/resources/resources.module';
import { StoresModule } from './modules/stores/stores.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { PublicModule } from './modules/public/public.module';
import { ProcurementModule } from './modules/procurement/procurement.module';
import { GeographyModule } from './modules/geography/geography.module';
import { BroadcastsModule } from './modules/broadcasts/broadcasts.module';
import { ContactModule } from './modules/contact/contact.module';
import { QualityModule } from './modules/quality/quality.module';
import { InsightsModule } from './modules/insights/insights.module';
import { HealthController } from './modules/health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv }),
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 120 }],
      errorMessage: 'Too many requests. Wait a minute and try again.',
    }),
    ScheduleModule.forRoot(),
    CoreModule,
    ActivityModule,
    NotificationsModule,
    AgoraModule,
    AgmarknetModule,
    RoutesDistanceModule,
    SpreadsheetsModule,
    AuthModule,
    UsersModule,
    FarmersModule,
    FposModule,
    RequestsModule,
    AssistanceModule,
    ResourcesModule,
    StoresModule,
    DashboardModule,
    PublicModule,
    ProcurementModule,
    AiModule,
    GeographyModule,
    BroadcastsModule,
    ContactModule,
    QualityModule,
    InsightsModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
    { provide: APP_INTERCEPTOR, useClass: DecimalInterceptor },
    { provide: APP_FILTER, useClass: PrismaExceptionFilter },
    { provide: APP_FILTER, useClass: ZodExceptionFilter },
  ],
})
export class AppModule {}
