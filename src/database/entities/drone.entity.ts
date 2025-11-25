import { Column, Entity, JoinColumn, OneToMany, OneToOne } from 'typeorm';
import { DroneStatus } from '../../common/constants/drone-status.enum';
import { User } from './user.entity';
import { Order } from './order.entity';
import { BaseEntity } from './base.entity';

@Entity({ name: 'drones' })
export class Drone extends BaseEntity {
  @Column({ type: 'enum', enum: DroneStatus, default: DroneStatus.IDLE })
  status!: DroneStatus;

  @Column({ type: 'float', nullable: true })
  latitude?: number | null;

  @Column({ type: 'float', nullable: true })
  longitude?: number | null;

  @Column({ type: 'uuid', nullable: true })
  currentOrderId?: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  heartbeatAt?: Date | null;

  @OneToOne(() => User, (user: User) => user.drone, { eager: true })
  @JoinColumn()
  user!: User;

  @OneToMany(() => Order, (order: Order) => order.assignedDrone)
  orders?: Order[];
}
