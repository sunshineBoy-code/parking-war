import { IsString, MinLength, MaxLength, IsOptional } from 'class-validator';

export class RegisterDto {
  @IsString()
  @MinLength(3)
  @MaxLength(30)
  username: string;

  @IsString()
  @MinLength(4)
  @MaxLength(50)
  password: string;

  @IsString()
  @MinLength(1)
  @MaxLength(20)
  nickname: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  avatar?: string;
}

export class LoginDto {
  @IsString()
  username: string;

  @IsString()
  password: string;
}
