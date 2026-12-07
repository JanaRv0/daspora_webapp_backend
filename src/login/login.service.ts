import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { compare } from 'bcryptjs';
import { StaffUser } from '../entities/staff-user.entity';
import { LoginDto } from '../common/dto';
@Injectable()
export class LoginService {
  constructor(
    private db: DataSource,
    private jwt: JwtService,
  ) {}
  async login(dto: LoginDto) {
    const user = await this.db
      .getRepository(StaffUser)
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.email = :email', { email: dto.email })
      .getOne();
    // Perform a hash comparison even when the account does not exist.
    const valid = await compare(
      dto.password,
      user?.passwordHash ?? '$2b$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW',
    );
    if (
      !user ||
      !user.active ||
      !valid ||
      (user.isDemo && process.env.SHOW_DEMO_CONTENT !== 'true')
    )
      throw new UnauthorizedException('Email or password is incorrect');
    return {
      accessToken: await this.jwt.signAsync({ sub: user.id }),
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    };
  }
}
