import { Column, Entity, OneToOne } from 'typeorm';
import { Drone } from './drone.entity';
import { UserType } from '../../common/constants/user-type.enum';
import { BaseEntity } from './base.entity';

@Entity({ name: 'users' })
export class User extends BaseEntity {
  @Column({ unique: true })
  name!: string;

  @Column({ type: 'enum', enum: UserType })
  type!: UserType;

  @OneToOne(() => Drone, (drone: Drone) => drone.user, { nullable: true })
  drone?: Drone | null;
}
