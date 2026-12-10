import { PrismaClient, CarStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// 6 款 100% 原创虚构车型（无任何真实车企商标与第三方版权素材）
const CAR_TEMPLATES = [
  {
    code: 'mini_box',
    name: '神菱宏光 MINI',
    brand: '神菱动力',
    price: 300,
    incomePerMin: 6,
    maxHours: 12,
    color: '#38bdf8',
    accentColor: '#e0f2fe',
    tier: '经典入门',
  },
  {
    code: 'city_hatch',
    name: '疾风小钢炮 GT',
    brand: '疾风汽车',
    price: 1200,
    incomePerMin: 20,
    maxHours: 12,
    color: '#ef4444',
    accentColor: '#fee2e2',
    tier: '动感两厢',
  },
  {
    code: 'volt_sedan',
    name: '极电星驰 EV',
    brand: '极电科技',
    price: 3200,
    incomePerMin: 48,
    maxHours: 12,
    color: '#cbd5e1',
    accentColor: '#94a3b8',
    tier: '智能电轿',
  },
  {
    code: 'frog_gt',
    name: '青蛙 991 赛道版',
    brand: '青蛙动力',
    price: 7800,
    incomePerMin: 110,
    maxHours: 12,
    color: '#f97316',
    accentColor: '#ffedd5',
    tier: '赛道跑车',
  },
  {
    code: 'bull_v12',
    name: '蛮牛 V12 狂飙',
    brand: '蛮牛超跑',
    price: 18000,
    incomePerMin: 245,
    maxHours: 12,
    color: '#eab308',
    accentColor: '#fef08a',
    tier: 'V12 超跑',
  },
  {
    code: 'prancing_hyper',
    name: '赤影旗舰 Hyper',
    brand: '赤影超跑',
    price: 48000,
    incomePerMin: 620,
    maxHours: 12,
    color: '#dc2626',
    accentColor: '#fecaca',
    tier: '旗舰神车',
  },
];

// 旧车型平滑迁移映射（保留已有玩家与 NPC 车辆数据）
const LEGACY_CODE_MIGRATION: Record<string, string> = {
  toy_car: 'mini_box',
  wuling_mini: 'mini_box',
  chery_qq: 'city_hatch',
  vw_golf: 'city_hatch',
  mercedes_amg_sl63: 'volt_sedan',
  tesla_m3: 'volt_sedan',
  bmw_m4: 'frog_gt',
  porsche_911: 'frog_gt',
  ferrari_458: 'bull_v12',
  lambo_aventador: 'bull_v12',
  laferrari: 'prancing_hyper',
  bugatti_chiron: 'prancing_hyper',
};

const NPCS = [
  {
    username: 'npc_laowang',
    nickname: '隔壁老王',
    avatar: 'uncle',
    coins: 2800,
    carCode: 'city_hatch',
    plate: '京A·66688',
  },
  {
    username: 'npc_xiaomei',
    nickname: '富婆小美',
    avatar: 'boss',
    coins: 19500,
    carCode: 'frog_gt',
    plate: '沪A·88888',
  },
  {
    username: 'npc_takumi',
    nickname: '秋名山车神',
    avatar: 'racer',
    coins: 9600,
    carCode: 'bull_v12',
    plate: '粤B·86AE8',
  },
  {
    username: 'npc_guard',
    nickname: '小区保安队长',
    avatar: 'guard',
    coins: 1200,
    carCode: 'mini_box',
    plate: '浙A·11099',
  },
];

async function main() {
  console.log('开始同步《抢车位》100% 原创车型数据...');

  const templateMap = new Map<string, number>();
  for (const tpl of CAR_TEMPLATES) {
    const saved = await prisma.carTemplate.upsert({
      where: { code: tpl.code },
      update: tpl,
      create: tpl,
    });
    templateMap.set(tpl.code, saved.id);
  }

  for (const [oldCode, newCode] of Object.entries(LEGACY_CODE_MIGRATION)) {
    const oldTpl = await prisma.carTemplate.findUnique({ where: { code: oldCode } });
    const newTplId = templateMap.get(newCode);
    if (oldTpl && newTplId) {
      await prisma.userCar.updateMany({
        where: { templateId: oldTpl.id },
        data: { templateId: newTplId },
      });
      await prisma.carTemplate.delete({ where: { id: oldTpl.id } });
    }
  }

  const passwordHash = await bcrypt.hash('npc123456', 10);
  const npcUsers: Array<{ id: number; nickname: string; carId?: number }> = [];

  for (const npc of NPCS) {
    let user = await prisma.user.findUnique({ where: { username: npc.username } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          username: npc.username,
          passwordHash,
          nickname: npc.nickname,
          avatar: npc.avatar,
          coins: npc.coins,
          isNpc: true,
        },
      });

      await prisma.parkingSpot.createMany({
        data: [1, 2, 3, 4].map((idx) => ({
          ownerId: user!.id,
          spotIndex: idx,
          isFreeSpot: idx === 1,
        })),
      });

      const tplId = templateMap.get(npc.carCode);
      if (tplId) {
        const car = await prisma.userCar.create({
          data: {
            userId: user.id,
            templateId: tplId,
            plateNumber: npc.plate,
            status: CarStatus.IDLE,
          },
        });
        npcUsers.push({ id: user.id, nickname: user.nickname, carId: car.id });
        continue;
      }
    }
    npcUsers.push({ id: user.id, nickname: user.nickname });
  }

  if (npcUsers.length >= 2 && npcUsers[0].carId) {
    const targetSpot = await prisma.parkingSpot.findFirst({
      where: { ownerId: npcUsers[1].id, spotIndex: 2, currentUserCarId: null },
    });
    if (targetSpot) {
      await prisma.$transaction([
        prisma.parkingSpot.update({
          where: { id: targetSpot.id },
          data: {
            currentUserCarId: npcUsers[0].carId,
            parkedAt: new Date(Date.now() - 25 * 60 * 1000),
          },
        }),
        prisma.userCar.update({
          where: { id: npcUsers[0].carId },
          data: { status: CarStatus.PARKED },
        }),
      ]);
    }
  }

  console.log('同步完成！当前原创车型总数:', CAR_TEMPLATES.length);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
