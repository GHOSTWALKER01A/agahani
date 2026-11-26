import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ZodValidationPipe } from 'nestjs-zod';
import { validateEnv } from './config/env';
import { PrismaModule } from './prisma/prisma.module';
import { CommonModule } from './common/common.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { OriginGuard } from './common/guards/origin.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { DecimalInterceptor } from './common/interceptors/decimal.interceptor';
import { IdempotencyInterceptor } from './common/interceptors/idempotency.interceptor';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';
import { ZodExceptionFilter } from './common/filters/zod-exception.filter';
import { ActivityModule } from './modules/activity/activity.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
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
import { AiModule } from './modules/ai/ai.module';
import { GeographyModule } from './modules/geography/geography.module';
import { BroadcastsModule } from './modules/broadcasts/broadcasts.module';
import { QualityModule } from './modules/quality/quality.module';
import { InsightsModule } from './modules/insights/insights.module';
import { HealthController } from './modules/health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    ScheduleModule.forRoot(),
    PrismaModule,
    CommonModule,
    ActivityModule,
    NotificationsModule,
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
