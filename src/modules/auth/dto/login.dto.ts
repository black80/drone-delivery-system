import { IsEnum, IsString, MaxLength, MinLength } from 'class-validator';
import { UserType } from '../../../common/constants/user-type.enum';

export class LoginDto {
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  name!: string;

  @IsEnum(UserType)
  type!: UserType;
}
