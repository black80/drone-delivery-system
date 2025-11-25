import { IsEnum, IsNumber, IsOptional, Max, Min } from 'class-validator';
import { DroneStatus } from '../../../common/constants/drone-status.enum';

export class HeartbeatDto {
  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsOptional()
  @IsEnum(DroneStatus)
  status?: DroneStatus;
}
