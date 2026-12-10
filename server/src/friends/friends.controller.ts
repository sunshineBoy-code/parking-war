import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FriendsService } from './friends.service';
import { RespondFriendRequestDto, SendFriendRequestDto } from './dto/friends.dto';

@UseGuards(JwtAuthGuard)
@Controller('friends')
export class FriendsController {
  constructor(private readonly friendsService: FriendsService) {}

  @Get()
  listFriends(@Req() req: { user: { userId: number } }) {
    return this.friendsService.listFriends(req.user.userId);
  }

  @Get('requests')
  listRequests(@Req() req: { user: { userId: number } }) {
    return this.friendsService.listIncomingRequests(req.user.userId);
  }

  @Get('search')
  search(@Req() req: { user: { userId: number } }, @Query('q') q = '') {
    return this.friendsService.searchUsers(req.user.userId, q);
  }

  @Post('request')
  sendRequest(
    @Req() req: { user: { userId: number } },
    @Body() dto: SendFriendRequestDto,
  ) {
    return this.friendsService.sendRequest(req.user.userId, dto.targetUserId);
  }

  @Post('requests/:id/respond')
  respondRequest(
    @Req() req: { user: { userId: number } },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RespondFriendRequestDto,
  ) {
    return this.friendsService.respondRequest(req.user.userId, id, dto.action);
  }

  @Delete(':friendId')
  removeFriend(
    @Req() req: { user: { userId: number } },
    @Param('friendId', ParseIntPipe) friendId: number,
  ) {
    return this.friendsService.removeFriend(req.user.userId, friendId);
  }
}
