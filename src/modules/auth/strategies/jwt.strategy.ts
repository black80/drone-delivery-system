import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthService } from '../auth.service';
import { UserType } from '../../../common/constants/user-type.enum';
import { User } from '../../../database/entities/user.entity';

interface JwtPayload {
  userId: string;
  name: string;
  type: UserType;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly authService: AuthService
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET', 'drone-delivery-secret')
    });
  }

  async validate(payload: JwtPayload): Promise<User> {
    return this.authService.validateUser(payload.userId, payload.type);
  }
}
