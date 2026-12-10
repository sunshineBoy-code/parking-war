import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ActionType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { rollDmvPlate } from '../common/plate.util';

export const LOT_UPGRADE_COSTS: Record<number, number> = {
  1: 800,
  2: 2000,
  3: 5000,
  4: 12000,
};

export const LOT_THEMES = [
  { key: 'classic', name: '经典社区沥青', minLevel: 1, desc: '怀旧黄线沥青地面，烟火气拉满' },
  { key: 'cbd', name: 'CBD 精英地库', minLevel: 2, desc: '冷峻科技蓝环氧地坪，商务气息' },
  { key: 'cyber', name: '赛博霓虹夜场', minLevel: 3, desc: '紫粉霓虹光效车位，夜店风拉满' },
  { key: 'luxury', name: '迪拜豪宅金殿', minLevel: 4, desc: '黑金大理石专属车场，身份象征' },
];

const DAILY_QUESTS: Array<{
  code: string;
  title: string;
  desc: string;
  target: number;
  reward: number;
  actionTypes: ActionType[];
}> = [
  {
    code: 'daily_park_2',
    title: '勤劳老司机',
    desc: '今日成功抢占车位 2 次',
    target: 2,
    reward: 180,
    actionTypes: [ActionType.PARK],
  },
  {
    code: 'daily_ticket_1',
    title: '社区正义执法',
    desc: '今日在自家私家位贴条 1 次',
    target: 1,
    reward: 220,
    actionTypes: [ActionType.TICKET],
  },
  {
    code: 'daily_upgrade_1',
    title: '爱车焕新计划',
    desc: '今日买车、改装、升级车场或摇号 1 次',
    target: 1,
    reward: 260,
    actionTypes: [
      ActionType.BUY_CAR,
      ActionType.UPGRADE_CAR,
      ActionType.UPGRADE_LOT,
      ActionType.ROLL_PLATE,
    ],
  },
];

function getTodayDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getYesterdayDateKey(d = new Date()): string {
  const prev = new Date(d.getTime() - 24 * 3600 * 1000);
  return getTodayDateKey(prev);
}

function getTodayStart(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
}

@Injectable()
export class ProgressionService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        coins: true,
        lotLevel: true,
        lotTheme: true,
        lastCheckInDate: true,
        checkInStreak: true,
      },
    });
    if (!user) throw new NotFoundException('用户不存在');

    const todayKey = getTodayDateKey();
    const checkedInToday = user.lastCheckInDate === todayKey;
    const nextStreak =
      user.lastCheckInDate === getYesterdayDateKey()
        ? user.checkInStreak + 1
        : checkedInToday
          ? user.checkInStreak
          : 1;
    const nextCheckInReward = 200 + Math.min(Math.max(nextStreak - 1, 0), 6) * 50;

    const [todayLogs, claims] = await Promise.all([
      this.prisma.actionLog.findMany({
        where: {
          actorId: userId,
          createdAt: { gte: getTodayStart() },
        },
        select: { type: true },
      }),
      this.prisma.dailyQuestClaim.findMany({
        where: { userId, dateKey: todayKey },
        select: { questCode: true },
      }),
    ]);

    const claimedSet = new Set(claims.map((c) => c.questCode));
    const quests = DAILY_QUESTS.map((q) => {
      const progress = todayLogs.filter((l) => q.actionTypes.includes(l.type)).length;
      const claimed = claimedSet.has(q.code);
      return {
        code: q.code,
        title: q.title,
        desc: q.desc,
        target: q.target,
        progress: Math.min(progress, q.target),
        reward: q.reward,
        claimed,
        canClaim: !claimed && progress >= q.target,
      };
    });

    return {
      lot: {
        level: user.lotLevel,
        maxLevel: 5,
        theme: user.lotTheme,
        spotCount: user.lotLevel + 3,
        nextUpgradeCost: LOT_UPGRADE_COSTS[user.lotLevel] ?? null,
        themes: LOT_THEMES.map((t) => ({
          ...t,
          unlocked: user.lotLevel >= t.minLevel,
          active: user.lotTheme === t.key,
        })),
      },
      checkIn: {
        checkedInToday,
        streak: user.checkInStreak,
        nextReward: nextCheckInReward,
      },
      quests,
    };
  }

  async checkIn(userId: number) {
    const todayKey = getTodayDateKey();
    const yesterdayKey = getYesterdayDateKey();

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new NotFoundException('用户不存在');
      if (user.lastCheckInDate === todayKey) {
        throw new ConflictException('今天已经签到过了，明天再来领取吧！');
      }

      const newStreak = user.lastCheckInDate === yesterdayKey ? user.checkInStreak + 1 : 1;
      const reward = 200 + Math.min(newStreak - 1, 6) * 50;

      const updated = await tx.user.update({
        where: { id: userId },
        data: {
          coins: { increment: reward },
          lastCheckInDate: todayKey,
          checkInStreak: newStreak,
        },
        select: { coins: true, checkInStreak: true },
      });

      await tx.actionLog.create({
        data: {
          actorId: userId,
          type: ActionType.CHECK_IN,
          coinsDelta: reward,
          message: `完成第 ${newStreak} 天连续签到，领取 ${reward} 金币奖励！`,
        },
      });

      return {
        reward,
        streak: updated.checkInStreak,
        coins: updated.coins,
        message: `签到成功！连续第 ${newStreak} 天，获得 +${reward} 金币！`,
      };
    });
  }

  async claimQuest(userId: number, questCode: string) {
    const quest = DAILY_QUESTS.find((q) => q.code === questCode);
    if (!quest) throw new NotFoundException('任务不存在');

    const todayKey = getTodayDateKey();
    const progress = await this.prisma.actionLog.count({
      where: {
        actorId: userId,
        type: { in: quest.actionTypes },
        createdAt: { gte: getTodayStart() },
      },
    });

    if (progress < quest.target) {
      throw new BadRequestException(`任务尚未完成（当前进度 ${progress}/${quest.target}）`);
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.dailyQuestClaim.findUnique({
        where: {
          userId_questCode_dateKey: {
            userId,
            questCode,
            dateKey: todayKey,
          },
        },
      });
      if (existing) {
        throw new ConflictException('该任务奖励今天已经领取过了');
      }

      await tx.dailyQuestClaim.create({
        data: {
          userId,
          questCode,
          dateKey: todayKey,
          reward: quest.reward,
        },
      });

      const user = await tx.user.update({
        where: { id: userId },
        data: { coins: { increment: quest.reward } },
        select: { coins: true },
      });

      await tx.actionLog.create({
        data: {
          actorId: userId,
          type: ActionType.CLAIM_QUEST,
          coinsDelta: quest.reward,
          message: `完成每日任务「${quest.title}」，领取 ${quest.reward} 金币！`,
        },
      });

      return {
        reward: quest.reward,
        coins: user.coins,
        message: `领取成功！「${quest.title}」奖励 +${quest.reward} 金币！`,
      };
    });
  }

  async upgradeLot(userId: number) {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new NotFoundException('用户不存在');

      const cost = LOT_UPGRADE_COSTS[user.lotLevel];
      if (!cost) {
        throw new BadRequestException('你的停车场已升至最高 Lv.5 顶级规模！');
      }

      const deducted = await tx.user.updateMany({
        where: { id: userId, lotLevel: user.lotLevel, coins: { gte: cost } },
        data: {
          coins: { decrement: cost },
          lotLevel: { increment: 1 },
        },
      });
      if (deducted.count === 0) {
        throw new BadRequestException(`金币不足，升级到 Lv.${user.lotLevel + 1} 需要 ${cost} 金币`);
      }

      const nextLevel = user.lotLevel + 1;
      const newSpotIndex = nextLevel + 3; // Lv2 -> 5号位 ... Lv5 -> 8号位

      await tx.parkingSpot.create({
        data: {
          ownerId: userId,
          spotIndex: newSpotIndex,
          isFreeSpot: false,
        },
      });

      await tx.actionLog.create({
        data: {
          actorId: userId,
          type: ActionType.UPGRADE_LOT,
          coinsDelta: -cost,
          message: `花费 ${cost} 金币将自家停车场扩建至 Lv.${nextLevel}，解锁 P-${newSpotIndex} 车位！`,
        },
      });

      const updated = await tx.user.findUnique({
        where: { id: userId },
        select: { coins: true, lotLevel: true },
      });

      return {
        lotLevel: updated?.lotLevel ?? nextLevel,
        coins: updated?.coins ?? 0,
        message: `停车场成功升级至 Lv.${nextLevel}！已解锁新私家车位 P-${newSpotIndex} 与新主题皮肤！`,
      };
    });
  }

  async setLotTheme(userId: number, themeKey: string) {
    const theme = LOT_THEMES.find((t) => t.key === themeKey);
    if (!theme) throw new BadRequestException('主题皮肤不存在');

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { lotLevel: true },
    });
    if (!user) throw new NotFoundException('用户不存在');

    if (user.lotLevel < theme.minLevel) {
      throw new BadRequestException(`需要停车场达到 Lv.${theme.minLevel} 才能解锁「${theme.name}」`);
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { lotTheme: themeKey },
    });

    return {
      theme: themeKey,
      message: `已切换停车场主题为「${theme.name}」！`,
    };
  }

  async upgradeCarEngine(userId: number, carId: number) {
    const car = await this.prisma.userCar.findFirst({
      where: { id: carId, userId },
      include: { template: true },
    });
    if (!car) throw new NotFoundException('未找到该辆汽车');
    if (car.engineLevel >= 5) {
      throw new BadRequestException('该车引擎已达最高 Lv.5 满级！');
    }

    const cost = Math.max(200, Math.floor(car.template.price * 0.35 * car.engineLevel));

    return this.prisma.$transaction(async (tx) => {
      const deducted = await tx.user.updateMany({
        where: { id: userId, coins: { gte: cost } },
        data: { coins: { decrement: cost } },
      });
      if (deducted.count === 0) {
        throw new BadRequestException(`金币不足，引擎改装需要 ${cost} 金币`);
      }

      const nextLevel = car.engineLevel + 1;
      await tx.userCar.update({
        where: { id: carId },
        data: { engineLevel: nextLevel },
      });

      await tx.actionLog.create({
        data: {
          actorId: userId,
          type: ActionType.UPGRADE_CAR,
          coinsDelta: -cost,
          message: `花费 ${cost} 金币将 ${car.template.name}（${car.plateNumber}）引擎改装至 Lv.${nextLevel}！`,
        },
      });

      return {
        engineLevel: nextLevel,
        message: `改装成功！引擎升至 Lv.${nextLevel}，永久收益 +${(nextLevel - 1) * 15}%！`,
      };
    });
  }

  async repaintCar(userId: number, carId: number, color: string) {
    const cost = 80;
    const car = await this.prisma.userCar.findFirst({
      where: { id: carId, userId },
      include: { template: true },
    });
    if (!car) throw new NotFoundException('未找到该辆汽车');

    return this.prisma.$transaction(async (tx) => {
      const deducted = await tx.user.updateMany({
        where: { id: userId, coins: { gte: cost } },
        data: { coins: { decrement: cost } },
      });
      if (deducted.count === 0) {
        throw new BadRequestException(`金币不足，定制喷漆需要 ${cost} 金币`);
      }

      await tx.userCar.update({
        where: { id: carId },
        data: { customColor: color },
      });

      return {
        customColor: color,
        message: `喷漆完成！你的 ${car.template.name} 焕然一新！`,
      };
    });
  }

  async rollCarPlate(userId: number, carId: number) {
    const cost = 120;
    const car = await this.prisma.userCar.findFirst({
      where: { id: carId, userId },
      include: { template: true },
    });
    if (!car) throw new NotFoundException('未找到该辆汽车');

    return this.prisma.$transaction(async (tx) => {
      const deducted = await tx.user.updateMany({
        where: { id: userId, coins: { gte: cost } },
        data: { coins: { decrement: cost } },
      });
      if (deducted.count === 0) {
        throw new BadRequestException(`金币不足，车管所摇号需要 ${cost} 金币`);
      }

      const rolled = rollDmvPlate();
      await tx.userCar.update({
        where: { id: carId },
        data: {
          plateNumber: rolled.plateNumber,
          isLuckyPlate: rolled.isLuckyPlate,
        },
      });

      await tx.actionLog.create({
        data: {
          actorId: userId,
          type: ActionType.ROLL_PLATE,
          coinsDelta: -cost,
          message: rolled.isLuckyPlate
            ? `在车管所人品爆发！为 ${car.template.name} 摇出金色稀有靓号【${rolled.plateNumber}】！`
            : `在车管所为 ${car.template.name} 更换了新车牌 ${rolled.plateNumber}`,
        },
      });

      return {
        plateNumber: rolled.plateNumber,
        isLuckyPlate: rolled.isLuckyPlate,
        message: rolled.isLuckyPlate
          ? `🎉 欧皇附体！摇出稀有金色靓号【${rolled.plateNumber}】！`
          : `摇号成功！新车牌：${rolled.plateNumber}`,
      };
    });
  }
}
