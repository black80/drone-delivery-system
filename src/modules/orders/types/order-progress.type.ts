import { Order } from '../../../database/entities/order.entity';
import { Drone } from '../../../database/entities/drone.entity';

export interface OrdersProgress {
  order: Order;
  drone: Drone | null;
  etaMinutes: number | null;
}
