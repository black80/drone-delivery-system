import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { UserType } from '../../common/constants/user-type.enum';
import { User } from '../../database/entities/user.entity';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService
  ) {}

  async login(dto: LoginDto): Promise<{ accessToken: string; user: User }> {
    const user = await this.usersService.findOrCreate(dto.name, dto.type);
    const payload = { userId: user.id, name: user.name, type: user.type };
    const accessToken = await this.jwtService.signAsync(payload);
    return { accessToken, user };
  }

  async validateUser(userId: string, type: UserType): Promise<User> {
    const user = await this.usersService.getById(userId);
    if (user.type !== type) {
      throw new UnauthorizedException('Invalid token payload');
    }
    return user;
  }
}
