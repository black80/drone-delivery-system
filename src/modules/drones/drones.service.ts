import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Drone } from '../../database/entities/drone.entity';
import { UsersService } from '../users/users.service';
import { OrdersService } from '../orders/orders.service';
import { ReserveJobDto } from './dto/reserve-job.dto';
import { HeartbeatDto } from './dto/heartbeat.dto';
import { DroneStatus } from '../../common/constants/drone-status.enum';

@Injectable()
export class DronesService {
  constructor(
    @InjectRepository(Drone)
    private readonly dronesRepository: Repository<Drone>,
    private readonly usersService: UsersService,
    private readonly ordersService: OrdersService
  ) {}

  async reserveJob(userId: string, dto: ReserveJobDto) {
    const drone = await this.usersService.getDroneForUser(userId);

    if (drone.currentOrderId) {
      throw new BadRequestException('Drone already has an assigned order');
    }

    const locationUpdated = this.applyLocationUpdate(drone, dto.latitude, dto.longitude);
    if (locationUpdated) {
      await this.dronesRepository.save(drone);
    }

    return this.ordersService.reserveNearestForDrone(drone);
  }

  async grabOrder(userId: string, orderId: string) {
    const drone = await this.usersService.getDroneForUser(userId);
    const order = await this.ordersService.markPickedUp(orderId, drone);
    return order;
  }

  async deliverOrder(userId: string, orderId: string) {
    const drone = await this.usersService.getDroneForUser(userId);
    return this.ordersService.markDelivered(orderId, drone);
  }

  async failOrder(userId: string, orderId: string) {
    const drone = await this.usersService.getDroneForUser(userId);
    return this.ordersService.markFailed(orderId, drone);
  }

  async markBroken(userId: string) {
    const drone = await this.usersService.getDroneForUser(userId);
    drone.status = DroneStatus.BROKEN;
    drone.heartbeatAt = new Date();

    const releasedOrder = await this.ordersService.releaseOrderFromBrokenDrone(drone);

    drone.currentOrderId = null;
    await this.dronesRepository.save(drone);

    return { drone, releasedOrder };
  }

  async heartbeat(userId: string, dto: HeartbeatDto) {
    const drone = await this.usersService.getDroneForUser(userId);
    const locationUpdated = this.applyLocationUpdate(drone, dto.latitude, dto.longitude);
    if (dto.status !== undefined && drone.status !== DroneStatus.BROKEN) {
      drone.status = dto.status;
    }
    drone.heartbeatAt = new Date();
    if (locationUpdated || dto.status !== undefined || true) {
      await this.dronesRepository.save(drone);
    }

    if (drone.currentOrderId) {
      const order = await this.ordersService.getByIdOrFail(drone.currentOrderId);
      await this.ordersService.markDeliveringIfNeeded(order);
    }

    return drone;
  }

  async getCurrentOrder(userId: string) {
    const drone = await this.usersService.getDroneForUser(userId);
    if (!drone.currentOrderId) {
      return null;
    }
    return this.ordersService.getByIdOrFail(drone.currentOrderId);
  }

  private applyLocationUpdate(drone: Drone, latitude?: number, longitude?: number): boolean {
    let updated = false;
    if (latitude !== undefined && drone.latitude !== latitude) {
      drone.latitude = latitude;
      updated = true;
    }
    if (longitude !== undefined && drone.longitude !== longitude) {
      drone.longitude = longitude;
      updated = true;
    }
    return updated;
  }
}
