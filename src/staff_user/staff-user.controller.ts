import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Param,
  ParseUUIDPipe,
  Req,
  BadRequestException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { hash } from 'bcryptjs';
import { Roles } from '../login/auth.guard';
import { StaffUser } from '../entities/staff-user.entity';
import { CreateStaffDto, StaffActiveDto } from '../common/dto';
@Controller('staff-users')
@Roles('admin')
export class StaffUserController {
  constructor(private db: DataSource) {}
  @Get() list() {
    return this.db.getRepository(StaffUser).find({ order: { createdAt: 'DESC' } });
  }
  @Post() async create(@Body() dto: CreateStaffDto) {
    const { password, ...data } = dto;
    const r = this.db.getRepository(StaffUser);
    const user = await r.save(r.create({ ...data, passwordHash: await hash(password, 12) }));
    const { passwordHash, ...safe } = user;
    return safe;
  }
  @Patch(':id') async active(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: StaffActiveDto,
    @Req() req: any,
  ) {
    if (id === req.user.id) throw new BadRequestException('You cannot deactivate your own account');
    await this.db.getRepository(StaffUser).update(id, { active: dto.active });
    return { ok: true };
  }
}
