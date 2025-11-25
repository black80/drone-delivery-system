import { Test } from '@nestjs/testing';
import { JwtModule } from '@nestjs/jwt';
import { AuthService } from '../src/modules/auth/auth.service';
import { UsersService } from '../src/modules/users/users.service';
import { UserType } from '../src/common/constants/user-type.enum';

const mockUser = {
  id: 'user-1',
  name: 'drone-one',
  type: UserType.DRONE
};

describe('AuthService', () => {
  let authService: AuthService;
  let usersService: { findOrCreate: jest.Mock; getById: jest.Mock };

  beforeEach(async () => {
    usersService = {
      findOrCreate: jest.fn().mockResolvedValue(mockUser),
      getById: jest.fn().mockResolvedValue(mockUser)
    };

    const moduleRef = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'test-secret' })],
      providers: [AuthService, { provide: UsersService, useValue: usersService }]
    }).compile();

    authService = moduleRef.get(AuthService);
  });

  it('returns signed JWT on login', async () => {
    const result = await authService.login({ name: 'drone-one', type: UserType.DRONE });
    expect(result.accessToken).toBeDefined();
    expect(usersService.findOrCreate).toHaveBeenCalledWith('drone-one', UserType.DRONE);
    expect(result.user).toEqual(mockUser);
  });

  it('validates user based on token payload', async () => {
    const result = await authService.validateUser('user-1', UserType.DRONE);
    expect(result).toEqual(mockUser);
    expect(usersService.getById).toHaveBeenCalledWith('user-1');
  });
});
