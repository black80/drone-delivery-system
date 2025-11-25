import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '../../src/modules/users/users.module';
import { OrdersModule } from '../../src/modules/orders/orders.module';
import { DronesModule } from '../../src/modules/drones/drones.module';
import { AdminModule } from '../../src/modules/admin/admin.module';
import { User } from '../../src/database/entities/user.entity';
import { Drone } from '../../src/database/entities/drone.entity';
import { Order } from '../../src/database/entities/order.entity';
import { DroneHandoff } from '../../src/database/entities/drone-handoff.entity';
import { OrdersService } from '../../src/modules/orders/orders.service';
import { UsersService } from '../../src/modules/users/users.service';
import { DronesService } from '../../src/modules/drones/drones.service';
import { AdminService } from '../../src/modules/admin/admin.service';
import { UserType } from '../../src/common/constants/user-type.enum';
import { OrderStatus } from '../../src/common/constants/order-status.enum';
import {
  startPostgresContainer,
  stopPostgresContainer,
  PostgresTestContext
} from '../utils/postgres-test-container';

jest.setTimeout(30000);

describe('Integration Workflows', () => {
  let moduleRef: TestingModule;
  let ordersService: OrdersService;
  let usersService: UsersService;
  let dronesService: DronesService;
  let adminService: AdminService;
  let dbContext: PostgresTestContext;

  beforeAll(async () => {
    dbContext = await startPostgresContainer();
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
  });

  beforeEach(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        TypeOrmModule.forRoot({
          type: 'postgres',
          host: dbContext.host,
          port: dbContext.port,
          username: dbContext.username,
          password: dbContext.password,
          database: dbContext.database,
          entities: [User, Drone, Order, DroneHandoff],
          synchronize: true,
          dropSchema: true
        }),
        UsersModule,
        OrdersModule,
        DronesModule,
        AdminModule
      ]
    }).compile();

    ordersService = moduleRef.get(OrdersService);
    usersService = moduleRef.get(UsersService);
    dronesService = moduleRef.get(DronesService);
    adminService = moduleRef.get(AdminService);
  });

  afterEach(async () => {
    await moduleRef.close();
  });

  afterAll(async () => {
    await stopPostgresContainer(dbContext);
  });

  it('allows a drone to reserve the nearest order', async () => {
    const endUser = await usersService.findOrCreate('End User', UserType.ENDUSER);
    const droneUser = await usersService.findOrCreate('Drone Pilot', UserType.DRONE);
    await ordersService.create(endUser, {
      originLat: 0,
      originLng: 0,
      destLat: 1,
      destLng: 1
    });

    const reserved = await dronesService.reserveJob(droneUser.id, { latitude: 0, longitude: 0 });
    expect(reserved.assignedDroneId).toBeDefined();
  });

  it('handles broken drone handoff workflow', async () => {
    const endUser = await usersService.findOrCreate('Customer', UserType.ENDUSER);
    const droneUser = await usersService.findOrCreate('Drone Alpha', UserType.DRONE);
    const order = await ordersService.create(endUser, {
      originLat: 0,
      originLng: 0,
      destLat: 2,
      destLng: 2
    });
    await dronesService.reserveJob(droneUser.id, {});
    await dronesService.grabOrder(droneUser.id, order.id);

    const { releasedOrder } = await dronesService.markBroken(droneUser.id);
    expect(releasedOrder?.status).toBe(OrderStatus.SUBMITTED);
  });

  it('allows end user to submit and withdraw order', async () => {
    const endUser = await usersService.findOrCreate('Withdraw User', UserType.ENDUSER);
    const order = await ordersService.create(endUser, {
      originLat: 5,
      originLng: 5,
      destLat: 6,
      destLng: 6
    });
    const withdrawn = await ordersService.withdraw(order.id, endUser);
    expect(withdrawn.status).toBe(OrderStatus.WITHDRAWN);
  });

  it('rejects withdrawing an order that has already been picked up', async () => {
    const endUser = await usersService.findOrCreate('Late Withdraw User', UserType.ENDUSER);
    const droneUser = await usersService.findOrCreate('Late Withdraw Drone', UserType.DRONE);

    const order = await ordersService.create(endUser, {
      originLat: 7,
      originLng: 7,
      destLat: 8,
      destLng: 8
    });

    await dronesService.reserveJob(droneUser.id, { latitude: 7, longitude: 7 });
    await dronesService.grabOrder(droneUser.id, order.id);

    await expect(ordersService.withdraw(order.id, endUser)).rejects.toThrow(BadRequestException);
  });

  it('allows admin to modify an order destination', async () => {
    const endUser = await usersService.findOrCreate('Admin Customer', UserType.ENDUSER);
    const order = await ordersService.create(endUser, {
      originLat: 1,
      originLng: 1,
      destLat: 2,
      destLng: 2
    });

    const updated = await adminService.updateOrder(order.id, { destLat: 3, destLng: 3 });
    expect(updated.destLat).toBe(3);
    expect(updated.destLng).toBe(3);
  });
});
