import { Column, Entity } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity({ name: 'drone_handoffs' })
export class DroneHandoff extends BaseEntity {
  @Column({ type: 'uuid' })
  orderId!: string;

  @Column({ type: 'uuid' })
  fromDroneId!: string;

  @Column({ type: 'uuid', nullable: true })
  toDroneId?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  notes?: string | null;
}
