import { Body, Controller, Post, Get, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { LoginService } from './login.service';
import { LoginDto } from '../common/dto';
import { Public } from './auth.guard';
@Controller('auth')
export class LoginController {
  constructor(private service: LoginService) {}
  @Public() @Throttle({ default: { limit: 8, ttl: 60000 } }) @Post('login') login(
    @Body() dto: LoginDto,
  ) {
    return this.service.login(dto);
  }
  @Get('me') me(@Req() req: any) {
    return req.user;
  }
}
