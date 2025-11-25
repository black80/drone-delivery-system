import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule, getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DronesService } from '../src/modules/drones/drones.service';
import { Drone } from '../src/database/entities/drone.entity';
import { User as UserEntity } from '../src/database/entities/user.entity';
import {Order } from '../src/database/entities/order.entity';
import { UsersService } from '../src/modules/users/users.service';
import { OrdersService } from '../src/modules/orders/orders.service';
import { DroneStatus } from '../src/common/constants/drone-status.enum';
import { ReserveJobDto } from '../src/modules/drones/dto/reserve-job.dto';
import { HeartbeatDto } from '../src/modules/drones/dto/heartbeat.dto';
import {
  startPostgresContainer,
  stopPostgresContainer,
  PostgresTestContext
} from './utils/postgres-test-container';

jest.setTimeout(30000);

const ordersServiceMock = {
  reserveNearestForDrone: jest.fn(),
  markPickedUp: jest.fn(),
  markDelivered: jest.fn(),
  markFailed: jest.fn(),
  releaseOrderFromBrokenDrone: jest.fn(),
  getByIdOrFail: jest.fn(),
  markDeliveringIfNeeded: jest.fn()
};

describe('DronesService', () => {
  let service: DronesService;
  let moduleRef: TestingModule;
  let dronesRepository: Repository<Drone>;
  let usersService: { getDroneForUser: jest.Mock };
  let dbContext: PostgresTestContext;

  beforeAll(async () => {
    dbContext = await startPostgresContainer();
  });

  beforeEach(async () => {
    usersService = { getDroneForUser: jest.fn() };

    Object.values(ordersServiceMock).forEach((mockFn) => mockFn.mockReset());

    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'postgres',
          host: dbContext.host,
          port: dbContext.port,
          username: dbContext.username,
          password: dbContext.password,
          database: dbContext.database,
          entities: [Drone, UserEntity, Order],
          synchronize: true,
          dropSchema: true
        }),
  TypeOrmModule.forFeature([Drone, UserEntity, Order])
      ],
      providers: [
        DronesService,
        { provide: UsersService, useValue: usersService },
        { provide: OrdersService, useValue: ordersServiceMock }
      ]
    }).compile();

    service = moduleRef.get(DronesService);
    dronesRepository = moduleRef.get(getRepositoryToken(Drone));

    jest.clearAllMocks();
  });

  afterEach(async () => {
    await moduleRef.close();
  });

  afterAll(async () => {
    await stopPostgresContainer(dbContext);
  });

  it('reserves job for available drone', async () => {
    const drone = await dronesRepository.save(
      dronesRepository.create({ status: DroneStatus.IDLE })
    );
    usersService.getDroneForUser.mockResolvedValue(drone);
    ordersServiceMock.reserveNearestForDrone.mockResolvedValue({ id: '8527c109-87f8-4cc5-933e-906372fd7f2f' });

    const dto: ReserveJobDto = { latitude: 1, longitude: 1 };
    const result = await service.reserveJob('user-1', dto);

    expect(result).toEqual({ id: '8527c109-87f8-4cc5-933e-906372fd7f2f' });
    expect(ordersServiceMock.reserveNearestForDrone).toHaveBeenCalled();
    const updated = await dronesRepository.findOne({ where: { id: drone.id } });
    expect(updated?.latitude).toBe(1);
  });

  it('marks drone broken and requeues order', async () => {
    const drone = await dronesRepository.save(
      dronesRepository.create({ status: DroneStatus.BUSY, currentOrderId: '584f735f-3f47-403b-bfc6-6991d54c5fad' })
    );
    usersService.getDroneForUser.mockResolvedValue(drone);
    ordersServiceMock.releaseOrderFromBrokenDrone.mockResolvedValue({ id: '584f735f-3f47-403b-bfc6-6991d54c5fad' });

    const result = await service.markBroken('user-2');
    expect(result.releasedOrder).toEqual({ id: '584f735f-3f47-403b-bfc6-6991d54c5fad' });
    const updated = await dronesRepository.findOne({ where: { id: drone.id } });
    expect(updated?.status).toBe(DroneStatus.BROKEN);
    expect(updated?.currentOrderId).toBeNull();
  });

  it('updates heartbeat data and transitions to delivering', async () => {
    const drone = await dronesRepository.save(
      dronesRepository.create({ status: DroneStatus.BUSY, currentOrderId: 'a4caab00-a291-49b6-99c4-68843c8e2dfb' })
    );
    usersService.getDroneForUser.mockResolvedValue(drone);
    ordersServiceMock.getByIdOrFail.mockResolvedValue({ id: 'a4caab00-a291-49b6-99c4-68843c8e2dfb' });
    ordersServiceMock.markDeliveringIfNeeded.mockResolvedValue({ id: 'a4caab00-a291-49b6-99c4-68843c8e2dfb', status: 'delivering' });

    const dto: HeartbeatDto = { latitude: 3, longitude: 4, status: DroneStatus.BUSY };
    const updatedDrone = await service.heartbeat('user-3', dto);

    expect(updatedDrone.latitude).toBe(3);
    expect(ordersServiceMock.markDeliveringIfNeeded).toHaveBeenCalled();
  });
});
