import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersService } from './users.service';
import { User } from '../../database/entities/user.entity';
import { Drone } from '../../database/entities/drone.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Drone])],
  providers: [UsersService],
  exports: [UsersService]
})
export class UsersModule {}
