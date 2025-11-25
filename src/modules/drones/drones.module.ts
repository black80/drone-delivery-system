import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Drone } from '../../database/entities/drone.entity';
import { DronesService } from './drones.service';
import { DronesController } from './drones.controller';
import { UsersModule } from '../users/users.module';
import { OrdersModule } from '../orders/orders.module';

@Module({
  imports: [TypeOrmModule.forFeature([Drone]), UsersModule, OrdersModule],
  controllers: [DronesController],
  providers: [DronesService]
})
export class DronesModule {}
