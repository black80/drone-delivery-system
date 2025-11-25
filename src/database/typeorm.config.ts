import 'dotenv/config';
import { DataSource } from 'typeorm';
import { User } from './entities/user.entity';
import { Drone } from './entities/drone.entity';
import { Order } from './entities/order.entity';
import { DroneHandoff } from './entities/drone-handoff.entity';

const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'drone_delivery',
  entities: [User, Drone, Order, DroneHandoff],
  migrations: ['src/database/migrations/*.ts'],
  synchronize: false,
  migrationsRun:true,
  logging: process.env.TYPEORM_LOGGING === 'true'
});

export default AppDataSource;
