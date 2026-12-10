import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ActionType, CarStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FriendsService } from '../friends/friends.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { calculateParkingEarnings } from '../common/earnings.util';

const FRIEND_BONUS_MULTIPLIER = 1.2;

function getEffectiveIncomePerMin(baseIncome: number, engineLevel: number): number {
  return Math.round(baseIncome * (1 + Math.max(0, engineLevel - 1) * 0.15));
}

@Injectable()
export class ParkingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ParkingService.name);
  private npcTimer: NodeJS.Timeout | null = null;
  private npcBootTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly friendsService: FriendsService,
    private readonly realtime: RealtimeGateway,
  ) {}

  onModuleInit() {
    // 启动 20 秒后尝试一次 NPC 巡逻偷停，之后每 90 秒触发一次，让单人玩家也能畅玩贴条
    this.npcBootTimer = setTimeout(() => {
      this.runNpcAutoPark().catch(() => {});
    }, 20_000);
    this.npcTimer = setInterval(() => {
      this.runNpcAutoPark().catch(() => {});
    }, 90_000);
  }

  onModuleDestroy() {
    if (this.npcBootTimer) clearTimeout(this.npcBootTimer);
    if (this.npcTimer) clearInterval(this.npcTimer);
  }

  private async runNpcAutoPark() {
    const idleNpcCars = await this.prisma.userCar.findMany({
      where: {
        status: CarStatus.IDLE,
        owner: { isNpc: true },
      },
      include: {
        owner: { select: { id: true, nickname: true } },
        template: { select: { name: true } },
      },
    });
    if (idleNpcCars.length === 0) return;

    // 优先找真实玩家的空闲私家车位，让玩家有车可贴条
    const emptyPlayerSpots = await this.prisma.parkingSpot.findMany({
      where: {
        currentUserCarId: null,
        isFreeSpot: false,
        owner: { isNpc: false },
      },
      include: {
        owner: { select: { id: true, nickname: true } },
      },
    });
    if (emptyPlayerSpots.length === 0) return;

    const car = idleNpcCars[Math.floor(Math.random() * idleNpcCars.length)];
    const spot = emptyPlayerSpots[Math.floor(Math.random() * emptyPlayerSpots.length)];
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      const carLocked = await tx.userCar.updateMany({
        where: { id: car.id, status: CarStatus.IDLE },
        data: { status: CarStatus.PARKED },
      });
      if (carLocked.count === 0) return;

      const spotLocked = await tx.parkingSpot.updateMany({
        where: { id: spot.id, currentUserCarId: null },
        data: { currentUserCarId: car.id, parkedAt: now },
      });
      if (spotLocked.count === 0) {
        await tx.userCar.update({ where: { id: car.id }, data: { status: CarStatus.IDLE } });
        return;
      }

      await tx.actionLog.create({
        data: {
          actorId: car.owner.id,
          targetUserId: spot.ownerId,
          type: ActionType.PARK,
          coinsDelta: 0,
          message: `偷偷把 ${car.template.name}（${car.plateNumber}）停进了 ${spot.owner.nickname} 的 P-${spot.spotIndex} 私家车位！`,
        },
      });
    });

    this.realtime.notifyUser(spot.ownerId, {
      type: 'PARKED_ON_YOU',
      message: `🚨 ${car.owner.nickname} 偷偷把 ${car.template.name} 停进了你的 P-${spot.spotIndex} 私家车位，快回「我家」贴条赚罚款！`,
      sound: 'park',
    });
    this.logger.log(`NPC ${car.owner.nickname} auto-parked at ${spot.owner.nickname} P-${spot.spotIndex}`);
  }

  async listLots(currentUserId: number) {
    const [users, friendIds] = await Promise.all([
      this.prisma.user.findMany({
        select: {
          id: true,
          nickname: true,
          avatar: true,
          coins: true,
          lotLevel: true,
          lotTheme: true,
          isNpc: true,
          parkingSpots: {
            select: {
              id: true,
              isFreeSpot: true,
              currentUserCarId: true,
              currentCar: {
                select: {
                  userId: true,
                },
              },
            },
          },
        },
        orderBy: [{ isNpc: 'asc' }, { coins: 'desc' }],
      }),
      this.friendsService.getFriendIds(currentUserId),
    ]);

    return users.map((u) => {
      const totalSpots = u.parkingSpots.length;
      const emptySpots = u.parkingSpots.filter((s) => s.currentUserCarId === null).length;
      const myParkedCount = u.parkingSpots.filter(
        (s) => s.currentCar?.userId === currentUserId,
      ).length;

      return {
        ownerId: u.id,
        nickname: u.nickname,
        avatar: u.avatar,
        coins: u.coins,
        lotLevel: u.lotLevel,
        isNpc: u.isNpc,
        isSelf: u.id === currentUserId,
        isFriend: friendIds.has(u.id),
        totalSpots,
        emptySpots,
        myParkedCount,
      };
    });
  }

  async getLotDetail(ownerId: number, viewerId: number) {
    const [owner, ownerFriendIds] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: ownerId },
        select: {
          id: true,
          nickname: true,
          avatar: true,
          coins: true,
          lotLevel: true,
          lotTheme: true,
          isNpc: true,
          parkingSpots: {
            orderBy: { spotIndex: 'asc' },
            include: {
              currentCar: {
                include: {
                  template: true,
                  owner: {
                    select: {
                      id: true,
                      nickname: true,
                      avatar: true,
                    },
                  },
                },
              },
            },
          },
        },
      }),
      this.friendsService.getFriendIds(ownerId),
    ]);

    if (!owner) {
      throw new NotFoundException('该玩家的停车场不存在');
    }

    const now = new Date();
    return {
      owner: {
        id: owner.id,
        nickname: owner.nickname,
        avatar: owner.avatar,
        coins: owner.coins,
        lotLevel: owner.lotLevel,
        lotTheme: owner.lotTheme,
        isNpc: owner.isNpc,
        isFriend: ownerFriendIds.has(viewerId),
      },
      serverTime: now.toISOString(),
      spots: owner.parkingSpots.map((spot) => {
        if (!spot.currentCar || !spot.parkedAt) {
          return {
            id: spot.id,
            spotIndex: spot.spotIndex,
            isFreeSpot: spot.isFreeSpot,
            occupied: false,
            parkedAt: null,
            car: null,
            earningsInfo: null,
          };
        }

        const multiplier = ownerFriendIds.has(spot.currentCar.owner.id)
          ? FRIEND_BONUS_MULTIPLIER
          : 1;
        const effectiveIncomePerMin = getEffectiveIncomePerMin(
          spot.currentCar.template.incomePerMin,
          spot.currentCar.engineLevel,
        );
        const earningsInfo = calculateParkingEarnings(
          spot.parkedAt,
          effectiveIncomePerMin,
          spot.currentCar.template.maxHours,
          now,
          multiplier,
        );

        return {
          id: spot.id,
          spotIndex: spot.spotIndex,
          isFreeSpot: spot.isFreeSpot,
          occupied: true,
          parkedAt: spot.parkedAt.toISOString(),
          car: {
            id: spot.currentCar.id,
            plateNumber: spot.currentCar.plateNumber,
            isLuckyPlate: spot.currentCar.isLuckyPlate,
            engineLevel: spot.currentCar.engineLevel,
            customColor: spot.currentCar.customColor,
            effectiveIncomePerMin,
            owner: spot.currentCar.owner,
            template: spot.currentCar.template,
          },
          earningsInfo,
        };
      }),
    };
  }

  async getMyCars(userId: number) {
    const [cars, friendIds] = await Promise.all([
      this.prisma.userCar.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        include: {
          template: true,
          parkedSpot: {
            include: {
              owner: {
                select: {
                  id: true,
                  nickname: true,
                  avatar: true,
                },
              },
            },
          },
        },
      }),
      this.friendsService.getFriendIds(userId),
    ]);

    const now = new Date();
    return cars.map((car) => {
      const multiplier =
        car.parkedSpot && friendIds.has(car.parkedSpot.ownerId)
          ? FRIEND_BONUS_MULTIPLIER
          : 1;
      const effectiveIncomePerMin = getEffectiveIncomePerMin(
        car.template.incomePerMin,
        car.engineLevel,
      );
      const earningsInfo =
        car.parkedSpot && car.parkedSpot.parkedAt
          ? calculateParkingEarnings(
              car.parkedSpot.parkedAt,
              effectiveIncomePerMin,
              car.template.maxHours,
              now,
              multiplier,
            )
          : null;

      return {
        id: car.id,
        plateNumber: car.plateNumber,
        isLuckyPlate: car.isLuckyPlate,
        engineLevel: car.engineLevel,
        customColor: car.customColor,
        effectiveIncomePerMin,
        status: car.status,
        template: car.template,
        parkedSpot: car.parkedSpot
          ? {
              id: car.parkedSpot.id,
              spotIndex: car.parkedSpot.spotIndex,
              isFreeSpot: car.parkedSpot.isFreeSpot,
              parkedAt: car.parkedSpot.parkedAt?.toISOString() ?? null,
              lotOwner: car.parkedSpot.owner,
              isFriendLot: friendIds.has(car.parkedSpot.ownerId),
            }
          : null,
        earningsInfo,
      };
    });
  }

  async parkCar(userId: number, carId: number, spotId: number) {
    const spot = await this.prisma.parkingSpot.findUnique({
      where: { id: spotId },
      include: { owner: { select: { id: true, nickname: true } } },
    });
    if (!spot) {
      throw new NotFoundException('车位不存在');
    }
    if (spot.ownerId === userId) {
      throw new BadRequestException('不能把车停在自家停车场，去邻居家抢车位才能赚金币哦！');
    }

    const car = await this.prisma.userCar.findFirst({
      where: { id: carId, userId },
      include: { template: true },
    });
    if (!car) {
      throw new NotFoundException('未找到你的该辆汽车');
    }

    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      // 1. 原子锁定车辆状态为 PARKED
      const carUpdated = await tx.userCar.updateMany({
        where: { id: carId, userId, status: CarStatus.IDLE },
        data: { status: CarStatus.PARKED },
      });
      if (carUpdated.count === 0) {
        throw new ConflictException('这辆车已经在外面停着了，先开走才能换车位');
      }

      // 2. 原子抢占空车位（乐观锁防并发）
      const spotUpdated = await tx.parkingSpot.updateMany({
        where: { id: spotId, currentUserCarId: null },
        data: { currentUserCarId: carId, parkedAt: now },
      });
      if (spotUpdated.count === 0) {
        throw new ConflictException('手慢了一步！该车位刚刚被别人抢走了');
      }

      await tx.actionLog.create({
        data: {
          actorId: userId,
          targetUserId: spot.ownerId,
          type: ActionType.PARK,
          coinsDelta: 0,
          message: `把 ${car.template.name}（${car.plateNumber}）停进了 ${spot.owner.nickname} 的 ${spot.spotIndex} 号${spot.isFreeSpot ? '免费' : '私家'}车位`,
        },
      });
    });

    const actor = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { nickname: true },
    });
    this.realtime.notifyUser(spot.ownerId, {
      type: 'PARKED_ON_YOU',
      message: `🚗 ${actor?.nickname || '有玩家'} 把 ${car.template.name} 停进了你的 P-${spot.spotIndex} 车位！${spot.isFreeSpot ? '' : '快去贴条吧！'}`,
      sound: 'park',
    });

    return {
      message: `成功抢占 ${spot.owner.nickname} 的 ${spot.spotIndex} 号车位！`,
      parkedAt: now.toISOString(),
    };
  }

  async pullOutCar(userId: number, carId: number) {
    const car = await this.prisma.userCar.findFirst({
      where: { id: carId, userId },
      include: {
        template: true,
        parkedSpot: {
          include: {
            owner: { select: { id: true, nickname: true } },
          },
        },
      },
    });

    if (!car || !car.parkedSpot || !car.parkedSpot.parkedAt) {
      throw new BadRequestException('该车辆当前未停放在任何车位上');
    }

    const spot = car.parkedSpot;
    const parkedAt = car.parkedSpot.parkedAt;
    const isFriendLot = await this.friendsService.areFriends(userId, spot.ownerId);
    const multiplier = isFriendLot ? FRIEND_BONUS_MULTIPLIER : 1;
    const effectiveIncomePerMin = getEffectiveIncomePerMin(
      car.template.incomePerMin,
      car.engineLevel,
    );
    const { earnings, elapsedSeconds } = calculateParkingEarnings(
      parkedAt,
      effectiveIncomePerMin,
      car.template.maxHours,
      new Date(),
      multiplier,
    );

    const updatedUser = await this.prisma.$transaction(async (tx) => {
      const spotCleared = await tx.parkingSpot.updateMany({
        where: { id: spot.id, currentUserCarId: car.id },
        data: { currentUserCarId: null, parkedAt: null },
      });
      if (spotCleared.count === 0) {
        throw new ConflictException('车辆状态已变更，请刷新后重试');
      }

      await tx.userCar.update({
        where: { id: car.id },
        data: { status: CarStatus.IDLE },
      });

      const user = await tx.user.update({
        where: { id: userId },
        data: { coins: { increment: earnings } },
        select: { coins: true },
      });

      await tx.actionLog.create({
        data: {
          actorId: userId,
          targetUserId: spot.ownerId,
          type: ActionType.PULL_OUT,
          coinsDelta: earnings,
          message: `从 ${spot.owner.nickname} 的车位开走了 ${car.template.name}，共赚取 ${earnings} 金币`,
        },
      });

      return user;
    });

    return {
      earnings,
      elapsedSeconds,
      coins: updatedUser.coins,
      message: isFriendLot
        ? `顺利开走爱车，入账 ${earnings} 金币（含好友 +20% 加成）！`
        : `顺利开走爱车，入账 ${earnings} 金币！`,
    };
  }

  async pullOutAllCars(userId: number) {
    const parkedCars = await this.prisma.userCar.findMany({
      where: { userId, status: CarStatus.PARKED },
      include: {
        template: true,
        parkedSpot: {
          include: {
            owner: { select: { id: true, nickname: true } },
          },
        },
      },
    });

    const validCars = parkedCars.filter((c) => c.parkedSpot && c.parkedSpot.parkedAt);
    if (validCars.length === 0) {
      throw new BadRequestException('目前没有正在停放的车辆可以开走');
    }

    const friendIds = await this.friendsService.getFriendIds(userId);
    const now = new Date();
    let totalEarnings = 0;

    const updatedUser = await this.prisma.$transaction(async (tx) => {
      for (const car of validCars) {
        const spot = car.parkedSpot!;
        const isFriendLot = friendIds.has(spot.ownerId);
        const effectiveIncomePerMin = getEffectiveIncomePerMin(
          car.template.incomePerMin,
          car.engineLevel,
        );
        const { earnings } = calculateParkingEarnings(
          spot.parkedAt!,
          effectiveIncomePerMin,
          car.template.maxHours,
          now,
          isFriendLot ? FRIEND_BONUS_MULTIPLIER : 1,
        );

        const cleared = await tx.parkingSpot.updateMany({
          where: { id: spot.id, currentUserCarId: car.id },
          data: { currentUserCarId: null, parkedAt: null },
        });
        if (cleared.count === 0) continue;

        await tx.userCar.update({
          where: { id: car.id },
          data: { status: CarStatus.IDLE },
        });

        totalEarnings += earnings;

        await tx.actionLog.create({
          data: {
            actorId: userId,
            targetUserId: spot.ownerId,
            type: ActionType.PULL_OUT,
            coinsDelta: earnings,
            message: `一键开走了停在 ${spot.owner.nickname} 处的 ${car.template.name}，赚取 ${earnings} 金币`,
          },
        });
      }

      return tx.user.update({
        where: { id: userId },
        data: { coins: { increment: totalEarnings } },
        select: { coins: true },
      });
    });

    return {
      count: validCars.length,
      totalEarnings,
      coins: updatedUser.coins,
      message: `一键开走 ${validCars.length} 辆爱车，共入账 +${totalEarnings} 金币！`,
    };
  }

  async ticketSpot(ownerId: number, spotId: number) {
    const spot = await this.prisma.parkingSpot.findUnique({
      where: { id: spotId },
      include: {
        currentCar: {
          include: {
            template: true,
            owner: { select: { id: true, nickname: true } },
          },
        },
      },
    });

    if (!spot) {
      throw new NotFoundException('车位不存在');
    }
    if (spot.ownerId !== ownerId) {
      throw new ForbiddenException('只能在自己的停车场里贴罚单！');
    }
    if (spot.isFreeSpot) {
      throw new BadRequestException('1 号位是社区免费车位，不能贴条哦');
    }
    if (!spot.currentCar || !spot.parkedAt) {
      throw new BadRequestException('该车位当前是空的');
    }

    const parkedCar = spot.currentCar;
    const isFriendCar = await this.friendsService.areFriends(ownerId, parkedCar.userId);
    const effectiveIncomePerMin = getEffectiveIncomePerMin(
      parkedCar.template.incomePerMin,
      parkedCar.engineLevel,
    );
    const { earnings } = calculateParkingEarnings(
      spot.parkedAt,
      effectiveIncomePerMin,
      parkedCar.template.maxHours,
      new Date(),
      isFriendCar ? FRIEND_BONUS_MULTIPLIER : 1,
    );

    // 贴条规则：车位主人没收 40% 当前收益（保底奖励 15 金币），并将车清走，剩余收益归车主
    const fineShare = Math.floor(earnings * 0.4);
    const ownerReward = Math.max(15, fineShare);
    const carOwnerKeep = Math.max(0, earnings - fineShare);

    const updatedOwner = await this.prisma.$transaction(async (tx) => {
      const spotCleared = await tx.parkingSpot.updateMany({
        where: { id: spot.id, currentUserCarId: parkedCar.id },
        data: { currentUserCarId: null, parkedAt: null },
      });
      if (spotCleared.count === 0) {
        throw new ConflictException('对方刚刚把车开走了，贴条落空！');
      }

      await tx.userCar.update({
        where: { id: parkedCar.id },
        data: { status: CarStatus.IDLE },
      });

      const lotOwner = await tx.user.update({
        where: { id: ownerId },
        data: { coins: { increment: ownerReward } },
        select: { coins: true, nickname: true },
      });

      if (carOwnerKeep > 0) {
        await tx.user.update({
          where: { id: parkedCar.userId },
          data: { coins: { increment: carOwnerKeep } },
        });
      }

      await tx.actionLog.create({
        data: {
          actorId: ownerId,
          targetUserId: parkedCar.userId,
          type: ActionType.TICKET,
          coinsDelta: ownerReward,
          message: `给 ${parkedCar.owner.nickname} 的 ${parkedCar.template.name} 贴了罚单并拖走，获得 ${ownerReward} 金币罚款！`,
        },
      });

      return lotOwner;
    });

    this.realtime.notifyUser(parkedCar.userId, {
      type: 'TICKETED',
      message: `🚨 糟糕！你的 ${parkedCar.template.name} 被 ${updatedOwner.nickname} 贴条拖走了，被没收 ${ownerReward} 金币（返还 ${carOwnerKeep} 金币）`,
      sound: 'ticket',
      coinsDelta: carOwnerKeep,
    });

    return {
      ownerReward,
      carOwnerKeep,
      coins: updatedOwner.coins,
      message: `贴条成功！没收罚款 ${ownerReward} 金币，已将违停车辆拖走！`,
    };
  }
}
