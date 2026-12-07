import { Body, Controller, Get, Post, Query, HttpCode } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public, Roles } from '../login/auth.guard';
import { AnalyticsService } from './analytics.service';
import { PageViewDto, AnalyticsQueryDto } from './analytics.dto';
@Controller('analytics')
export class AnalyticsController {
  constructor(private service: AnalyticsService) {}
  @Public() @Get('status') status() {
    return { enabled: this.service.enabled() };
  }
  @Public()
  @Post('page-view')
  @HttpCode(202)
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  record(@Body() dto: PageViewDto) {
    return this.service.record(dto);
  }
  @Roles('admin') @Get() summary(@Query() dto: AnalyticsQueryDto) {
    return this.service.summary(dto.days, dto.demo === 'true');
  }
}
