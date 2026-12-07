import { Module } from '@nestjs/common';
import { StaffUserController } from './staff-user.controller';
@Module({ controllers: [StaffUserController] })
export class StaffUserModule {}
