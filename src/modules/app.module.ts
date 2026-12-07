import { AnalyticsModule } from '../analytics/analytics.module';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import dataSource from '../database/data-source';
import { AuthGuard } from '../login/auth.guard';
import { LoginModule } from '../login/login.module';
import { ContentModule } from '../content/content.module';
import { StaffUserModule } from '../staff_user/staff-user.module';
import { MediaModule } from '../media_storage/media.module';
import { PortalModule } from '../portal/portal.module';
@Module({
  imports: [
    TypeOrmModule.forRoot(dataSource.options),
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET,
      signOptions: { expiresIn: '2h', algorithm: 'HS256' },
    }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    LoginModule,
    ContentModule,
    StaffUserModule,
    MediaModule,
    PortalModule,
    AnalyticsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}
