import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { DronesModule } from './modules/drones/drones.module';
import { OrdersModule } from './modules/orders/orders.module';
import { AdminModule } from './modules/admin/admin.module';
import { User } from './database/entities/user.entity';
import { Drone } from './database/entities/drone.entity';
import { Order } from './database/entities/order.entity';
import { DroneHandoff } from './database/entities/drone-handoff.entity';
import { InitialSchema1763805175219 } from './database/migrations/1763805175219-InitialSchema';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'postgres',
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '5432', 10),
        username: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD || 'postgres',
        database: process.env.DB_NAME || 'drone_delivery',
        entities: [User, Drone, Order, DroneHandoff],
        migrations:[InitialSchema1763805175219],
        synchronize: false,
        migrationsRun: true,
        logging: process.env.TYPEORM_LOGGING === 'true'
      })
    }),
    AuthModule,
    UsersModule,
    DronesModule,
    OrdersModule,
    AdminModule
  ]
})
export class AppModule {}
