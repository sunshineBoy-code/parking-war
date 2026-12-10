import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UsersService } from './users.service';

class UpdateNicknameDto {
  @IsString()
  @MinLength(1, { message: '昵称不能为空' })
  @MaxLength(20, { message: '昵称最多 20 个字符' })
  nickname: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  avatar?: string;
}

@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('leaderboard')
  leaderboard() {
    return this.usersService.getLeaderboard();
  }

  @Get('logs')
  logs(@Req() req: { user: { userId: number } }) {
    return this.usersService.getRecentLogs(req.user.userId);
  }

  @Patch('nickname')
  updateNickname(
    @Req() req: { user: { userId: number } },
    @Body() dto: UpdateNicknameDto,
  ) {
    return this.usersService.updateNickname(req.user.userId, dto.nickname, dto.avatar);
  }
}
