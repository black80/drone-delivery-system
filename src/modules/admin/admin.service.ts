import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Drone } from '../../database/entities/drone.entity';
import { OrdersService } from '../orders/orders.service';
import { UpdateOrderDto } from '../orders/dto/update-order.dto';
import { DroneStatus } from '../../common/constants/drone-status.enum';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(Drone)
    private readonly dronesRepository: Repository<Drone>,
    private readonly ordersService: OrdersService
  ) {}

  listOrders() {
    return this.ordersService.listAll();
  }

  async updateOrder(id: string, dto: UpdateOrderDto) {
    return this.ordersService.updateOrderDetails(id, dto);
  }

  listDrones() {
    return this.dronesRepository.find({ relations: ['user'] });
  }

  async markDroneBroken(id: string) {
    const drone = await this.dronesRepository.findOne({ where: { id }, relations: ['user'] });
    if (!drone) {
      throw new NotFoundException('Drone not found');
    }
    drone.status = DroneStatus.BROKEN;
    drone.heartbeatAt = new Date();
    await this.dronesRepository.save(drone);
    const releasedOrder = await this.ordersService.releaseOrderFromBrokenDrone(drone);
    drone.currentOrderId = null;
    await this.dronesRepository.save(drone);
    return { drone, releasedOrder };
  }

  async markDroneFixed(id: string) {
    const drone = await this.dronesRepository.findOne({ where: { id }, relations: ['user'] });
    if (!drone) {
      throw new NotFoundException('Drone not found');
    }
    drone.status = DroneStatus.IDLE;
    await this.dronesRepository.save(drone);
    return drone;
  }
}
