import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Order } from '../../database/entities/order.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { UserType } from '../../common/constants/user-type.enum';
import { OrdersProgress } from './types/order-progress.type';
import { OrderStatus } from '../../common/constants/order-status.enum';
import { Drone } from '../../database/entities/drone.entity';
import { DroneStatus } from '../../common/constants/drone-status.enum';
import { DroneHandoff } from '../../database/entities/drone-handoff.entity';
import { User } from '../../database/entities/user.entity';
import { UpdateOrderDto } from './dto/update-order.dto';
import { OrdersGateway } from './orders.gateway';
import { toRadians } from '../../common/utils';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
    @InjectRepository(Drone)
    private readonly dronesRepository: Repository<Drone>,
    @InjectRepository(DroneHandoff)
    private readonly handoffRepository: Repository<DroneHandoff>,
    private readonly ordersGateway: OrdersGateway
  ) { }

  async create(user: User, dto: CreateOrderDto): Promise<Order> {
    if (user.type !== UserType.ENDUSER) {
      throw new BadRequestException('Only end users can create orders');
    }

    const order = this.ordersRepository.create({
      user,
      userId: user.id,
      originLat: dto.originLat,
      originLng: dto.originLng,
      destLat: dto.destLat,
      destLng: dto.destLng,
      status: OrderStatus.SUBMITTED
    });

    const savedOrder = await this.ordersRepository.save(order);
    await this.ordersGateway.broadcastNewOrder(savedOrder);
    return savedOrder;
  }

  async getByIdOrFail(id: string): Promise<Order> {
    const order = await this.ordersRepository.findOne({ where: { id } });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    return order;
  }

  async withdraw(orderId: string, user: User): Promise<Order> {
    const order = await this.getByIdOrFail(orderId);

    if (order.userId !== user.id) {
      throw new BadRequestException('Cannot withdraw orders created by another user');
    }

    if (![OrderStatus.SUBMITTED, OrderStatus.RESERVED].includes(order.status)) {
      throw new BadRequestException('Order cannot be withdrawn at this stage');
    }

    return this.ordersRepository.manager.transaction(async (entityManager) => {
      if (order.assignedDroneId) {
        const droneRepository = entityManager.getRepository(Drone);
        const assignedDrone = await droneRepository.findOne({ where: { id: order.assignedDroneId } });
        if (assignedDrone) {
          assignedDrone.status = DroneStatus.IDLE;
          assignedDrone.currentOrderId = null;
          await droneRepository.save(assignedDrone);
        }
      }

      order.status = OrderStatus.WITHDRAWN;
      order.assignedDrone = null;
      order.assignedDroneId = null;

      return entityManager.getRepository(Order).save(order);
    });
  }

  async listAll(): Promise<Order[]> {
    return this.ordersRepository.find({ order: { updatedAt: 'DESC' } });
  }

  async updateOrderDetails(orderId: string, dto: UpdateOrderDto): Promise<Order> {
    const order = await this.getByIdOrFail(orderId);

    if ([OrderStatus.DELIVERED, OrderStatus.FAILED, OrderStatus.WITHDRAWN].includes(order.status)) {
      throw new BadRequestException('Completed orders cannot be modified');
    }

    if (dto.originLat !== undefined) order.originLat = dto.originLat;
    if (dto.originLng !== undefined) order.originLng = dto.originLng;
    if (dto.destLat !== undefined) order.destLat = dto.destLat;
    if (dto.destLng !== undefined) order.destLng = dto.destLng;

    return this.ordersRepository.save(order);
  }

  async reserveNearestForDrone(drone: Drone): Promise<Order> {
    if (drone.status === DroneStatus.BROKEN) {
      throw new BadRequestException('Broken drone cannot reserve orders');
    }

    const query = this.ordersRepository
      .createQueryBuilder('order')
      .where('order.status = :status', { status: OrderStatus.SUBMITTED })
      .andWhere('order.assignedDroneId IS NULL')
      .orderBy(
        "(POWER(order.originLat - :lat, 2) + POWER(order.originLng - :lng, 2))",
        'ASC'
      )
      .setParameters({ lat: drone.latitude ?? 0, lng: drone.longitude ?? 0 })
      .limit(1);

    const order = await query.getOne();

    if (!order) {
      throw new NotFoundException('No available orders to reserve');
    }

    return this.ordersRepository.manager.transaction(async (entityManager) => {
      order.status = OrderStatus.RESERVED;
      order.assignedDrone = drone;
      order.assignedDroneId = drone.id;

      drone.status = DroneStatus.BUSY;
      drone.currentOrderId = order.id;

      await entityManager.getRepository(Order).save(order);
      await entityManager.getRepository(Drone).save(drone);

      return order;
    });
  }

  async markPickedUp(orderId: string, drone: Drone): Promise<Order> {
    const order = await this.getAssignedOrder(orderId, drone.id);
    if (order.status !== OrderStatus.RESERVED) {
      throw new BadRequestException('Order is not in reserved status');
    }
    order.status = OrderStatus.PICKED_UP;
    return this.ordersRepository.save(order);
  }

  async markDeliveringIfNeeded(order: Order): Promise<Order> {
    if (order.status === OrderStatus.PICKED_UP) {
      order.status = OrderStatus.DELIVERING;
      return this.ordersRepository.save(order);
    }
    return order;
  }

  async markDelivered(orderId: string, drone: Drone): Promise<Order> {
    const order = await this.getAssignedOrder(orderId, drone.id);
    if (![OrderStatus.DELIVERING, OrderStatus.PICKED_UP].includes(order.status)) {
      throw new BadRequestException('Order is not ready to be delivered');
    }
    return this.ordersRepository.manager.transaction(async (entityManager) => {
      order.status = OrderStatus.DELIVERED;
      order.assignedDrone = drone;
      await entityManager.getRepository(Order).save(order);

      drone.status = DroneStatus.IDLE;
      drone.currentOrderId = null;
      await entityManager.getRepository(Drone).save(drone);

      return order;
    });
  }

  async markFailed(orderId: string, drone: Drone): Promise<Order> {
    const order = await this.getAssignedOrder(orderId, drone.id);
    return this.ordersRepository.manager.transaction(async (entityManager) => {
      order.status = OrderStatus.FAILED;
      await entityManager.getRepository(Order).save(order);

      drone.status = DroneStatus.IDLE;
      drone.currentOrderId = null;
      await entityManager.getRepository(Drone).save(drone);

      return order;
    });
  }

  async releaseOrderFromBrokenDrone(drone: Drone): Promise<Order | null> {
    const currentOrderId = drone.currentOrderId;
    if (!currentOrderId) {
      return null;
    }

    return this.ordersRepository.manager.transaction(async (entityManager) => {
      const orderRepository = entityManager.getRepository(Order);
      const droneRepository = entityManager.getRepository(Drone);
      const handoffRepository = entityManager.getRepository(DroneHandoff);

      const order = await orderRepository.findOne({ where: { id: currentOrderId } });
      if (!order) {
        return null;
      }

      const handoff = handoffRepository.create({
        orderId: order.id,
        fromDroneId: drone.id,
        toDroneId: null,
        notes: 'Drone marked as broken'
      });
      await handoffRepository.save(handoff);

      order.status = OrderStatus.SUBMITTED;
      order.assignedDrone = null;
      order.assignedDroneId = null;
      drone.currentOrderId = null;

      await orderRepository.save(order);
      await droneRepository.save(drone);

      await this.ordersGateway.broadcastNewOrder(order);

      return order;
    });
  }

  private async recordDroneHandoff(fromDroneId: string, orderId: string): Promise<void> {
    const handoff = this.handoffRepository.create({
      orderId,
      fromDroneId,
      toDroneId: null,
      notes: 'Drone marked as broken'
    });
    await this.handoffRepository.save(handoff);
  }

  async getAssignedOrder(orderId: string, droneId: string): Promise<Order> {
    const order = await this.ordersRepository.findOne({ where: { id: orderId } });
    if (!order || order.assignedDroneId !== droneId) {
      throw new NotFoundException('Order is not assigned to this drone');
    }
    return order;
  }

  async getOrderDetails(orderId: string): Promise<OrdersProgress> {
    const order = await this.getByIdOrFail(orderId);
    const drone = order.assignedDroneId
      ? await this.dronesRepository.findOne({
        where: { id: order.assignedDroneId },
        relations: ['user']
      })
      : null;

    return {
      order,
      drone,
      etaMinutes: this.calculateEta(order)
    };
  }

  calculateEta(order: Order): number | null {
    if (![OrderStatus.RESERVED, OrderStatus.PICKED_UP, OrderStatus.DELIVERING].includes(order.status)) {
      return null;
    }

    const distanceKm = this.calculateDistance(
      order.originLat,
      order.originLng,
      order.destLat,
      order.destLng
    );
    const travelHours = distanceKm / 40;
    const etaMinutes = Math.round(travelHours * 60);
    return etaMinutes;
  }

  private calculateDistance(
    originLat: number,
    originLng: number,
    destLat: number,
    destLng: number,
  ): number {
    const earthRadius = 6371;

    const dLat = toRadians(destLat - originLat);
    const dLng = toRadians(destLng - originLng);

    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRadians(originLat)) *
      Math.cos(toRadians(destLat)) *
      Math.sin(dLng / 2) ** 2;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    const distanceKm = earthRadius * c;
    return distanceKm;
  }
}
