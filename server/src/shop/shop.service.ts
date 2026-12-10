import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ActionType, CarStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { generatePlateNumber } from '../common/plate.util';

@Injectable()
export class ShopService {
  constructor(private readonly prisma: PrismaService) {}

  async listTemplates() {
    return this.prisma.carTemplate.findMany({
      orderBy: { price: 'asc' },
    });
  }

  async buyCar(userId: number, templateId: number) {
    const template = await this.prisma.carTemplate.findUnique({
      where: { id: templateId },
    });
    if (!template) {
      throw new NotFoundException('车辆型号不存在');
    }

    return this.prisma.$transaction(async (tx) => {
      // 原子扣款，防止并发双花
      const deducted = await tx.user.updateMany({
        where: {
          id: userId,
          coins: { gte: template.price },
        },
        data: {
          coins: { decrement: template.price },
        },
      });

      if (deducted.count === 0) {
        throw new BadRequestException('金币不足，再去抢几个车位赚点钱吧！');
      }

      const car = await tx.userCar.create({
        data: {
          userId,
          templateId: template.id,
          plateNumber: generatePlateNumber(),
          status: CarStatus.IDLE,
        },
        include: { template: true },
      });

      await tx.actionLog.create({
        data: {
          actorId: userId,
          type: ActionType.BUY_CAR,
          coinsDelta: -template.price,
          message: `在 4S 店喜提一辆 ${template.name}（车牌 ${car.plateNumber}）`,
        },
      });

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { coins: true },
      });

      return {
        car,
        coins: user?.coins ?? 0,
      };
    });
  }
}
