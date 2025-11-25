import { Column, Entity, ManyToOne } from 'typeorm';
import { OrderStatus } from '../../common/constants/order-status.enum';
import { User } from './user.entity';
import { Drone } from './drone.entity';
import { BaseEntity } from './base.entity';

@Entity({ name: 'orders' })
export class Order extends BaseEntity {
  @ManyToOne(() => User, { eager: true })
  user!: User;

  @Column({ type: 'uuid' })
  userId!: string;

  @Column({ type: 'float' })
  originLat!: number;

  @Column({ type: 'float' })
  originLng!: number;

  @Column({ type: 'float' })
  destLat!: number;

  @Column({ type: 'float' })
  destLng!: number;

  @Column({ type: 'enum', enum: OrderStatus, default: OrderStatus.SUBMITTED })
  status!: OrderStatus;

  @ManyToOne(() => Drone, (drone: Drone) => drone.orders, { nullable: true, eager: true })
  assignedDrone?: Drone | null;

  @Column({ type: 'uuid', nullable: true })
  assignedDroneId?: string | null;
}
