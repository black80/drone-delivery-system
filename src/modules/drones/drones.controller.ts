import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards
} from '@nestjs/common';
import { DronesService } from './drones.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserType } from '../../common/constants/user-type.enum';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/user.decorator';
import { ReserveJobDto } from './dto/reserve-job.dto';
import { HeartbeatDto } from './dto/heartbeat.dto';

@Controller('drones')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserType.DRONE)
export class DronesController {
  constructor(private readonly dronesService: DronesService) {}

  @Post('reserve-job')
  reserveJob(@CurrentUser() user: AuthenticatedUser, @Body() dto: ReserveJobDto) {
    return this.dronesService.reserveJob(user.userId, dto);
  }

  @Post('grab-order/:id')
  grabOrder(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.dronesService.grabOrder(user.userId, id);
  }

  @Post('deliver/:id')
  deliver(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.dronesService.deliverOrder(user.userId, id);
  }

  @Post('fail/:id')
  fail(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.dronesService.failOrder(user.userId, id);
  }

  @Post('mark-broken')
  markBroken(@CurrentUser() user: AuthenticatedUser) {
    return this.dronesService.markBroken(user.userId);
  }

  @Post('heartbeat')
  heartbeat(@CurrentUser() user: AuthenticatedUser, @Body() dto: HeartbeatDto) {
    return this.dronesService.heartbeat(user.userId, dto);
  }

  @Get('current-order')
  currentOrder(@CurrentUser() user: AuthenticatedUser) {
    return this.dronesService.getCurrentOrder(user.userId);
  }
}
