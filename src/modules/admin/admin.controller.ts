import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserType } from '../../common/constants/user-type.enum';
import { UpdateOrderDto } from '../orders/dto/update-order.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserType.ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('orders')
  listOrders() {
    return this.adminService.listOrders();
  }

  @Patch('orders/:id')
  updateOrder(@Param('id') id: string, @Body() dto: UpdateOrderDto) {
    return this.adminService.updateOrder(id, dto);
  }

  @Get('drones')
  listDrones() {
    return this.adminService.listDrones();
  }

  @Post('drones/:id/broken')
  markBroken(@Param('id') id: string) {
    return this.adminService.markDroneBroken(id);
  }

  @Post('drones/:id/fixed')
  markFixed(@Param('id') id: string) {
    return this.adminService.markDroneFixed(id);
  }
}
