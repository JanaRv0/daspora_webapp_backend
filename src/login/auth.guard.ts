import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { StaffUser, StaffRole } from '../entities/staff-user.entity';
export const Public = () => SetMetadata('public', true);
export const Roles = (...roles: StaffRole[]) => SetMetadata('roles', roles);
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private jwt: JwtService,
    private db: DataSource,
    private reflector: Reflector,
  ) {}
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    const isPublic = this.reflector.getAllAndOverride<boolean>('public', [
      context.getHandler(),
      context.getClass(),
    ]);
    const authorization = req.headers.authorization;
    if (authorization) {
      try {
        const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
        const payload = await this.jwt.verifyAsync(token, { algorithms: ['HS256'] });
        const user = await this.db
          .getRepository(StaffUser)
          .findOneBy({ id: payload.sub, active: true });
        if (!user || (user.isDemo && process.env.SHOW_DEMO_CONTENT !== 'true')) throw new Error();
        req.user = user;
      } catch {
        throw new UnauthorizedException('Session expired. Please sign in again.');
      }
    }
    if (!isPublic && !req.user) throw new UnauthorizedException();
    const roles = this.reflector.getAllAndOverride<StaffRole[]>('roles', [
      context.getHandler(),
      context.getClass(),
    ]);
    if (roles && (!req.user || !roles.includes(req.user.role))) throw new ForbiddenException();
    return true;
  }
}
