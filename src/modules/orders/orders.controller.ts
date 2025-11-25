import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  UseGuards
} from '@nestjs/common';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserType } from '../../common/constants/user-type.enum';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/user.decorator';
import { UsersService } from '../users/users.service';

@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly usersService: UsersService
  ) {}

  @Post()
  @Roles(UserType.ENDUSER)
  async createOrder(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateOrderDto) {
    const entity = await this.usersService.getById(user.userId);
    return this.ordersService.create(entity, dto);
  }

  @Post('withdraw/:id')
  @Roles(UserType.ENDUSER)
  async withdraw(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    const entity = await this.usersService.getById(user.userId);
    return this.ordersService.withdraw(id, entity);
  }

  @Get(':id')
  @Roles(UserType.ENDUSER, UserType.ADMIN, UserType.DRONE)
  async getDetails(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    const details = await this.ordersService.getOrderDetails(id);

    if (user.type === UserType.ADMIN) {
      return details;
    }

    if (user.type === UserType.ENDUSER && details.order.userId !== user.userId) {
      throw new ForbiddenException();
    }

    if (user.type === UserType.DRONE) {
      if (!details.drone || details.drone.user.id !== user.userId) {
        throw new ForbiddenException();
      }
    }

    return details;
  }
}
