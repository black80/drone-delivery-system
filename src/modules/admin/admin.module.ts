import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { Drone } from '../../database/entities/drone.entity';
import { OrdersModule } from '../orders/orders.module';

@Module({
  imports: [TypeOrmModule.forFeature([Drone]), OrdersModule],
  controllers: [AdminController],
  providers: [AdminService]
})
export class AdminModule {}
