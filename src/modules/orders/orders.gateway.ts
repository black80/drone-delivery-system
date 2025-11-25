import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
  WsException
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Repository, In } from 'typeorm';
import { AuthService } from '../auth/auth.service';
import { UsersService } from '../users/users.service';
import { UserType } from '../../common/constants/user-type.enum';
import { Drone } from '../../database/entities/drone.entity';
import { Order } from '../../database/entities/order.entity';
import { DroneStatus } from '../../common/constants/drone-status.enum';

interface ConnectedDrone {
  socket: Socket;
  droneId: string;
}

@WebSocketGateway({ namespace: 'drones', cors: true })
export class OrdersGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly clients = new Map<string, ConnectedDrone>();
  private readonly notificationRadiusKm = 10;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
    @InjectRepository(Drone)
    private readonly dronesRepository: Repository<Drone>
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    try {
      const token = this.extractToken(client);
      const payload = await this.jwtService.verifyAsync(token, {
        secret: this.configService.get<string>('JWT_SECRET', 'drone-delivery-secret')
      });

      const user = await this.authService.validateUser(payload.userId, payload.type);
      if (user.type !== UserType.DRONE) {
        throw new WsException('Forbidden');
      }

      const drone = await this.usersService.getDroneForUser(user.id);
      this.clients.set(client.id, { socket: client, droneId: drone.id });
    } catch (error) {
      client.emit('ERROR', { message: 'Unauthorized' });
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket): void {
    this.clients.delete(client.id);
  }

  async broadcastNewOrder(order: Order): Promise<void> {
    const connectedDroneIds = new Set(
      Array.from(this.clients.values()).map((entry) => entry.droneId)
    );

    if (!connectedDroneIds.size) {
      return;
    }

    const candidateIds = Array.from(connectedDroneIds);
    const availableDrones = await this.dronesRepository.find({
      where: {
        id: In(candidateIds),
        status: DroneStatus.IDLE
      }
    });

    if (!availableDrones.length) {
      return;
    }

    const eligibleDroneIds = new Set(
      availableDrones
        .filter((drone) => this.isWithinNotificationRadius(order, drone))
        .map((drone) => drone.id)
    );

    for (const entry of this.clients.values()) {
      if (!eligibleDroneIds.has(entry.droneId)) {
        continue;
      }

      entry.socket.emit('NEW_ORDER', {
        event: 'NEW_ORDER',
        orderId: order.id,
        originLat: order.originLat,
        originLng: order.originLng,
        destLat: order.destLat,
        destLng: order.destLng
      });
    }
  }

  private extractToken(client: Socket): string {
    const authHeader = client.handshake.headers['authorization'] as string | undefined;
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.slice(7);
    }

    const token = client.handshake.query['token'];
    if (typeof token === 'string' && token.length > 0) {
      return token;
    }

    throw new WsException('Unauthorized');
  }

  private isWithinNotificationRadius(order: Order, drone: Drone): boolean {
    if (drone.latitude === null || drone.latitude === undefined) {
      return false;
    }
    if (drone.longitude === null || drone.longitude === undefined) {
      return false;
    }

    const distance = this.calculateDistanceKm(
      order.originLat,
      order.originLng,
      drone.latitude,
      drone.longitude
    );

    return distance <= this.notificationRadiusKm;
  }

  private calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const toRad = (value: number) => (value * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }
}
