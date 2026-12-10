import { IsIn, IsInt } from 'class-validator';

export class SendFriendRequestDto {
  @IsInt()
  targetUserId: number;
}

export class RespondFriendRequestDto {
  @IsIn(['ACCEPT', 'REJECT'])
  action: 'ACCEPT' | 'REJECT';
}
