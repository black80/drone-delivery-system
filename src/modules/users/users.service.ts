import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../database/entities/user.entity';
import { UserType } from '../../common/constants/user-type.enum';
import { Drone } from '../../database/entities/drone.entity';
import { DroneStatus } from '../../common/constants/drone-status.enum';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Drone)
    private readonly dronesRepository: Repository<Drone>
  ) {}

  async findOrCreate(name: string, type: UserType): Promise<User> {
    let user = await this.usersRepository.findOne({ where: { name } });

    if (user) {
      if (user.type !== type) {
        throw new NotFoundException('User type mismatch');
      }
      return user;
    }

    user = this.usersRepository.create({ name, type });
    await this.usersRepository.save(user);

    if (type === UserType.DRONE) {
      const drone = this.dronesRepository.create({
        status: DroneStatus.IDLE,
        user
      });
      await this.dronesRepository.save(drone);
    }

    return user;
  }

  async getById(id: string): Promise<User> {
    const user = await this.usersRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async getDroneForUser(userId: string): Promise<Drone> {
    const drone = await this.dronesRepository.findOne({
      where: { user: { id: userId } },
      relations: ['user']
    });

    if (!drone) {
      throw new NotFoundException('Drone not found for user');
    }

    return drone;
  }
}
