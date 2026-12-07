import { Controller, Get, Post, Put, Param, Query, Body, Req, ParseUUIDPipe } from '@nestjs/common';
import { Public } from '../login/auth.guard';
import { ContentService } from './content.service';
import { ContentDto, ContentQueryDto, ReviewDto } from '../common/dto';
@Controller()
export class ContentController {
  constructor(private service: ContentService) {}
  @Public() @Get('content') list(@Query() q: ContentQueryDto) {
    return this.service.list(q);
  }
  @Public() @Get('content/:kind/:slug') publicItem(
    @Param('kind') kind: string,
    @Param('slug') slug: string,
  ) {
    return this.service.getPublic(kind, slug);
  }
  @Get('manage/content') manage(@Query() q: ContentQueryDto, @Req() req: any) {
    return this.service.list(q, req.user);
  }
  @Get('manage/content/:id') get(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.service.get(id, req.user);
  }
  @Post('manage/content') create(@Body() dto: ContentDto, @Req() req: any) {
    return this.service.create(dto, req.user);
  }
  @Put('manage/content/:id') update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ContentDto,
    @Req() req: any,
  ) {
    return this.service.update(id, dto, req.user);
  }
  @Post('manage/content/:id/:action') action(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('action') action: string,
    @Body() dto: ReviewDto,
    @Req() req: any,
  ) {
    return this.service.action(id, action, dto, req.user);
  }
}
