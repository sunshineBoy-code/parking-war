import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FriendshipStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

@Injectable()
export class FriendsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async getFriendIds(userId: number): Promise<Set<number>> {
    const rows = await this.prisma.friendship.findMany({
      where: {
        status: FriendshipStatus.ACCEPTED,
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
      select: { requesterId: true, addresseeId: true },
    });

    const ids = new Set<number>();
    for (const r of rows) {
      ids.add(r.requesterId === userId ? r.addresseeId : r.requesterId);
    }
    return ids;
  }

  async areFriends(userA: number, userB: number): Promise<boolean> {
    if (userA === userB) return false;
    const row = await this.prisma.friendship.findFirst({
      where: {
        status: FriendshipStatus.ACCEPTED,
        OR: [
          { requesterId: userA, addresseeId: userB },
          { requesterId: userB, addresseeId: userA },
        ],
      },
      select: { id: true },
    });
    return Boolean(row);
  }

  async listFriends(userId: number) {
    const friendIds = Array.from(await this.getFriendIds(userId));
    if (friendIds.length === 0) return [];

    const users = await this.prisma.user.findMany({
      where: { id: { in: friendIds } },
      select: {
        id: true,
        username: true,
        nickname: true,
        avatar: true,
        coins: true,
        isNpc: true,
        parkingSpots: {
          select: {
            id: true,
            currentUserCarId: true,
            currentCar: { select: { userId: true } },
          },
        },
      },
      orderBy: [{ isNpc: 'asc' }, { coins: 'desc' }],
    });

    return users.map((u) => ({
      id: u.id,
      username: u.username,
      nickname: u.nickname,
      avatar: u.avatar,
      coins: u.coins,
      isNpc: u.isNpc,
      totalSpots: u.parkingSpots.length,
      emptySpots: u.parkingSpots.filter((s) => s.currentUserCarId === null).length,
      myParkedCount: u.parkingSpots.filter((s) => s.currentCar?.userId === userId).length,
    }));
  }

  async listIncomingRequests(userId: number) {
    const rows = await this.prisma.friendship.findMany({
      where: {
        addresseeId: userId,
        status: FriendshipStatus.PENDING,
      },
      orderBy: { createdAt: 'desc' },
      include: {
        requester: {
          select: {
            id: true,
            username: true,
            nickname: true,
            avatar: true,
            coins: true,
          },
        },
      },
    });

    return rows.map((r) => ({
      id: r.id,
      createdAt: r.createdAt.toISOString(),
      requester: r.requester,
    }));
  }

  async searchUsers(userId: number, query: string) {
    const keyword = (query || '').trim();
    const users = await this.prisma.user.findMany({
      where: {
        id: { not: userId },
        ...(keyword
          ? {
              OR: [
                { nickname: { contains: keyword } },
                { username: { contains: keyword } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        username: true,
        nickname: true,
        avatar: true,
        coins: true,
        isNpc: true,
      },
      take: 20,
      orderBy: [{ isNpc: 'asc' }, { coins: 'desc' }],
    });

    const relations = await this.prisma.friendship.findMany({
      where: {
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
      select: {
        id: true,
        requesterId: true,
        addresseeId: true,
        status: true,
      },
    });

    const relMap = new Map<
      number,
      { id: number; status: FriendshipStatus; direction: 'SENT' | 'RECEIVED' }
    >();
    for (const rel of relations) {
      const otherId = rel.requesterId === userId ? rel.addresseeId : rel.requesterId;
      relMap.set(otherId, {
        id: rel.id,
        status: rel.status,
        direction: rel.requesterId === userId ? 'SENT' : 'RECEIVED',
      });
    }

    return users.map((u) => {
      const rel = relMap.get(u.id);
      let relationStatus: 'NONE' | 'FRIEND' | 'PENDING_SENT' | 'PENDING_RECEIVED' = 'NONE';
      if (rel?.status === FriendshipStatus.ACCEPTED) {
        relationStatus = 'FRIEND';
      } else if (rel?.status === FriendshipStatus.PENDING) {
        relationStatus = rel.direction === 'SENT' ? 'PENDING_SENT' : 'PENDING_RECEIVED';
      }

      return {
        ...u,
        relationStatus,
        requestId: rel?.id ?? null,
      };
    });
  }

  async sendRequest(userId: number, targetUserId: number) {
    if (userId === targetUserId) {
      throw new BadRequestException('不能添加自己为好友');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, nickname: true, isNpc: true },
    });
    if (!target) {
      throw new NotFoundException('目标玩家不存在');
    }

    const existing = await this.prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: userId, addresseeId: targetUserId },
          { requesterId: targetUserId, addresseeId: userId },
        ],
      },
    });

    if (existing) {
      if (existing.status === FriendshipStatus.ACCEPTED) {
        throw new ConflictException(`你和 ${target.nickname} 已经是好友了`);
      }
      if (existing.status === FriendshipStatus.PENDING) {
        if (existing.requesterId === targetUserId) {
          // 对方之前已经申请加你，直接双向通过
          await this.prisma.friendship.update({
            where: { id: existing.id },
            data: { status: FriendshipStatus.ACCEPTED },
          });
          return {
            status: 'ACCEPTED',
            message: `你和 ${target.nickname} 已互相成为好友！停车收益 +20%！`,
          };
        }
        throw new ConflictException('你已经发送过好友申请，请等待对方确认');
      }
      // 曾经被拒绝过，允许重新发起
      await this.prisma.friendship.update({
        where: { id: existing.id },
        data: {
          requesterId: userId,
          addresseeId: targetUserId,
          status: target.isNpc ? FriendshipStatus.ACCEPTED : FriendshipStatus.PENDING,
        },
      });
      return {
        status: target.isNpc ? 'ACCEPTED' : 'PENDING',
        message: target.isNpc
          ? `已添加 ${target.nickname} 为好友！停车收益 +20%！`
          : `已向 ${target.nickname} 发送好友申请！`,
      };
    }

    const status = target.isNpc ? FriendshipStatus.ACCEPTED : FriendshipStatus.PENDING;
    await this.prisma.friendship.create({
      data: {
        requesterId: userId,
        addresseeId: targetUserId,
        status,
      },
    });

    if (!target.isNpc) {
      const actor = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { nickname: true },
      });
      this.realtime.notifyUser(targetUserId, {
        type: 'FRIEND_REQUEST',
        message: `🤝 ${actor?.nickname || '有玩家'} 向你发来了好友申请！`,
        sound: 'notify',
      });
    }

    return {
      status,
      message: target.isNpc
        ? `已添加 ${target.nickname} 为好友！停车收益 +20%！`
        : `已向 ${target.nickname} 发送好友申请！`,
    };
  }

  async respondRequest(userId: number, requestId: number, action: 'ACCEPT' | 'REJECT') {
    const reqRow = await this.prisma.friendship.findUnique({
      where: { id: requestId },
      include: { requester: { select: { nickname: true } } },
    });

    if (!reqRow) {
      throw new NotFoundException('好友申请不存在');
    }
    if (reqRow.addresseeId !== userId) {
      throw new ForbiddenException('无权处理该好友申请');
    }
    if (reqRow.status !== FriendshipStatus.PENDING) {
      throw new BadRequestException('该申请已被处理');
    }

    const nextStatus =
      action === 'ACCEPT' ? FriendshipStatus.ACCEPTED : FriendshipStatus.REJECTED;

    await this.prisma.friendship.update({
      where: { id: requestId },
      data: { status: nextStatus },
    });

    if (action === 'ACCEPT') {
      const accepter = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { nickname: true },
      });
      this.realtime.notifyUser(reqRow.requesterId, {
        type: 'FRIEND_ACCEPTED',
        message: `🎉 ${accepter?.nickname || '好友'} 同意了你的好友申请！去TA家停车享 +20% 收益！`,
        sound: 'coin',
      });
    }

    return {
      status: nextStatus,
      message:
        action === 'ACCEPT'
          ? `已同意 ${reqRow.requester.nickname} 的好友申请！去对方家停车享 +20% 收益！`
          : `已拒绝 ${reqRow.requester.nickname} 的好友申请`,
    };
  }

  async removeFriend(userId: number, friendId: number) {
    const deleted = await this.prisma.friendship.deleteMany({
      where: {
        status: FriendshipStatus.ACCEPTED,
        OR: [
          { requesterId: userId, addresseeId: friendId },
          { requesterId: friendId, addresseeId: userId },
        ],
      },
    });

    if (deleted.count === 0) {
      throw new NotFoundException('未找到该好友关系');
    }

    return { message: '已解除好友关系' };
  }
}
