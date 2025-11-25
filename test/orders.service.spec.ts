import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TypeOrmModule, getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { OrdersService } from '../src/modules/orders/orders.service';
import { Order } from '../src/database/entities/order.entity';
import { Drone } from '../src/database/entities/drone.entity';
import { DroneHandoff } from '../src/database/entities/drone-handoff.entity';
import { User } from '../src/database/entities/user.entity';
import { UserType } from '../src/common/constants/user-type.enum';
import { DroneStatus } from '../src/common/constants/drone-status.enum';
import { OrderStatus } from '../src/common/constants/order-status.enum';
import { OrdersGateway } from '../src/modules/orders/orders.gateway';
import { startPostgresContainer, stopPostgresContainer, PostgresTestContext } from './utils/postgres-test-container';

jest.setTimeout(30000);

describe('OrdersService', () => {
  let ordersService: OrdersService;
  let ordersRepository: Repository<Order>;
  let dronesRepository: Repository<Drone>;
  let usersRepository: Repository<User>;
  let moduleRef: TestingModule;
  let dbContext: PostgresTestContext;
  const ordersGatewayMock = {
    broadcastNewOrder: jest.fn().mockResolvedValue(undefined)
  };

  beforeAll(async () => {
    dbContext = await startPostgresContainer();
  });

  beforeEach(async () => {
    ordersGatewayMock.broadcastNewOrder.mockClear();

    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'postgres',
          host: dbContext.host,
          port: dbContext.port,
          username: dbContext.username,
          password: dbContext.password,
          database: dbContext.database,
          entities: [Order, Drone, DroneHandoff, User],
          synchronize: true,
          dropSchema: true
        }),
        TypeOrmModule.forFeature([Order, Drone, DroneHandoff])
      ],
      providers: [OrdersService, { provide: OrdersGateway, useValue: ordersGatewayMock }]
    }).compile();

    ordersService = moduleRef.get(OrdersService);
    ordersRepository = moduleRef.get(getRepositoryToken(Order));
    dronesRepository = moduleRef.get(getRepositoryToken(Drone));
    const dataSource = moduleRef.get(DataSource);
    usersRepository = dataSource.getRepository(User);
  });

  afterEach(async () => {
    await moduleRef.close();
  });

  afterAll(async () => {
    await stopPostgresContainer(dbContext);
  });

  it('assigns nearest order to drone during reservation', async () => {
    const endUser = await usersRepository.save(
      usersRepository.create({ name: 'Alice', type: UserType.ENDUSER })
    );
    const droneUser = await usersRepository.save(
      usersRepository.create({ name: 'Drone Pilot', type: UserType.DRONE })
    );

    const drone = await dronesRepository.save(
      dronesRepository.create({
        status: DroneStatus.IDLE,
        latitude: 0,
        longitude: 0,
        user: droneUser
      })
    );

    await ordersRepository.save(
      ordersRepository.create({
        user: endUser,
        userId: endUser.id,
        originLat: 0.5,
        originLng: 0.5,
        destLat: 1,
        destLng: 1,
        status: OrderStatus.SUBMITTED
      })
    );

    const reserved = await ordersService.reserveNearestForDrone(drone);
    expect(reserved.assignedDroneId).toEqual(drone.id);
    const updatedDrone = await dronesRepository.findOne({ where: { id: drone.id } });
    expect(updatedDrone?.currentOrderId).toEqual(reserved.id);
  });

  it('creates handoff record when broken drone releases order', async () => {
    const endUser = await usersRepository.save(
      usersRepository.create({ name: 'Bob', type: UserType.ENDUSER })
    );
    const droneUser = await usersRepository.save(
      usersRepository.create({ name: 'Drone X', type: UserType.DRONE })
    );
    const drone = await dronesRepository.save(
      dronesRepository.create({ status: DroneStatus.BROKEN, user: droneUser })
    );
    const order = await ordersRepository.save(
      ordersRepository.create({
        user: endUser,
        userId: endUser.id,
        originLat: 1,
        originLng: 1,
        destLat: 2,
        destLng: 2,
        status: OrderStatus.RESERVED,
        assignedDroneId: drone.id
      })
    );
    drone.currentOrderId = order.id;
    await dronesRepository.save(drone);

    const result = await ordersService.releaseOrderFromBrokenDrone(drone);
    expect(result?.status).toEqual(OrderStatus.SUBMITTED);
    const refreshedOrder = await ordersRepository.findOne({ where: { id: order.id } });
    expect(refreshedOrder?.assignedDroneId).toBeNull();
    expect(ordersGatewayMock.broadcastNewOrder).toHaveBeenCalled();
  });

  it('rejects reservation attempts from broken drones', async () => {
    const droneUser = await usersRepository.save(
      usersRepository.create({ name: 'Broken Drone', type: UserType.DRONE })
    );

    const brokenDrone = await dronesRepository.save(
      dronesRepository.create({
        status: DroneStatus.BROKEN,
        user: droneUser
      })
    );

    await expect(ordersService.reserveNearestForDrone(brokenDrone)).rejects.toThrow(
      BadRequestException
    );
  });

  it('throws when no available orders can be reserved', async () => {
    const endUser = await usersRepository.save(
      usersRepository.create({ name: 'No Orders User', type: UserType.ENDUSER })
    );
    const droneUser = await usersRepository.save(
      usersRepository.create({ name: 'Idle Drone', type: UserType.DRONE })
    );

    const idleDrone = await dronesRepository.save(
      dronesRepository.create({
        status: DroneStatus.IDLE,
        latitude: 10,
        longitude: 10,
        user: droneUser
      })
    );

    // Create an order that is already reserved so it should not be considered available
    await ordersRepository.save(
      ordersRepository.create({
        user: endUser,
        userId: endUser.id,
        originLat: 20,
        originLng: 20,
        destLat: 30,
        destLng: 30,
        status: OrderStatus.RESERVED
      })
    );

    await expect(ordersService.reserveNearestForDrone(idleDrone)).rejects.toThrow(
      NotFoundException
    );
  });

  it('prevents users from withdrawing someone else\'s order', async () => {
    const owner = await usersRepository.save(
      usersRepository.create({ name: 'Owner', type: UserType.ENDUSER })
    );
    const intruder = await usersRepository.save(
      usersRepository.create({ name: 'Intruder', type: UserType.ENDUSER })
    );

    const order = await ordersRepository.save(
      ordersRepository.create({
        user: owner,
        userId: owner.id,
        originLat: 0,
        originLng: 0,
        destLat: 1,
        destLng: 1,
        status: OrderStatus.SUBMITTED
      })
    );

    await expect(ordersService.withdraw(order.id, intruder)).rejects.toThrow(BadRequestException);
  });

  it('refuses to withdraw orders that progressed past reservation', async () => {
    const owner = await usersRepository.save(
      usersRepository.create({ name: 'Progressed Owner', type: UserType.ENDUSER })
    );

    const order = await ordersRepository.save(
      ordersRepository.create({
        user: owner,
        userId: owner.id,
        originLat: 3,
        originLng: 3,
        destLat: 4,
        destLng: 4,
        status: OrderStatus.PICKED_UP
      })
    );

    await expect(ordersService.withdraw(order.id, owner)).rejects.toThrow(BadRequestException);
  });
});
