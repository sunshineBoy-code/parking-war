import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async updateNickname(userId: number, rawNickname: string, avatar?: string) {
    const nickname = rawNickname.trim();
    if (nickname.length < 1 || nickname.length > 20) {
      throw new BadRequestException('昵称长度需在 1 ~ 20 个字符之间');
    }

    const conflict = await this.prisma.user.findFirst({
      where: {
        nickname,
        id: { not: userId },
      },
      select: { id: true },
    });
    if (conflict) {
      throw new ConflictException('该昵称已被其他玩家占用，请换一个！');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        nickname,
        ...(avatar ? { avatar } : {}),
      },
      select: { id: true, nickname: true, avatar: true },
    });

    return {
      nickname: updated.nickname,
      avatar: updated.avatar,
      message: `个人资料已更新为「${updated.nickname}」！`,
    };
  }

  async getLeaderboard() {
    const users = await this.prisma.user.findMany({
      select: {
        id: true,
        nickname: true,
        avatar: true,
        coins: true,
        isNpc: true,
        cars: {
          select: {
            template: {
              select: { price: true },
            },
          },
        },
      },
    });

    return users
      .map((u) => {
        const fleetValue = u.cars.reduce((sum, c) => sum + c.template.price, 0);
        return {
          id: u.id,
          nickname: u.nickname,
          avatar: u.avatar,
          coins: u.coins,
          carCount: u.cars.length,
          fleetValue,
          netWorth: u.coins + fleetValue,
          isNpc: u.isNpc,
        };
      })
      .sort((a, b) => b.netWorth - a.netWorth)
      .slice(0, 20);
  }

  async getRecentLogs(userId: number) {
    return this.prisma.actionLog.findMany({
      where: {
        OR: [{ actorId: userId }, { targetUserId: userId }],
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: {
        actor: { select: { id: true, nickname: true, avatar: true } },
        targetUser: { select: { id: true, nickname: true, avatar: true } },
      },
    });
  }
}
