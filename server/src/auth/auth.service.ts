import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { CarStatus, FriendshipStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import { generatePlateNumber } from '../common/plate.util';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const cleanNickname = dto.nickname.trim();
    const existing = await this.prisma.user.findUnique({
      where: { username: dto.username },
    });
    if (existing) {
      throw new ConflictException('该账号已被注册，请换一个用户名');
    }

    const existingNickname = await this.prisma.user.findUnique({
      where: { nickname: cleanNickname },
    });
    if (existingNickname) {
      throw new ConflictException('该昵称已被其他玩家使用，请换一个昵称');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const starterCar = await this.prisma.carTemplate.findFirst({
      orderBy: { price: 'asc' },
    });

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          username: dto.username,
          passwordHash,
          nickname: cleanNickname,
          avatar: dto.avatar || 'cool',
          coins: 600,
        },
      });

      // 初始化 4 个自家车位（1号为免费车位，2~4号为私家车位）
      await tx.parkingSpot.createMany({
        data: [1, 2, 3, 4].map((spotIndex) => ({
          ownerId: created.id,
          spotIndex,
          isFreeSpot: spotIndex === 1,
        })),
      });

      // 赠送一辆新手车
      if (starterCar) {
        await tx.userCar.create({
          data: {
            userId: created.id,
            templateId: starterCar.id,
            plateNumber: generatePlateNumber(),
            status: CarStatus.IDLE,
          },
        });
      }

      // 默认把社区 NPC 加为好友，新手一进来就有好友车位可停
      const npcs = await tx.user.findMany({
        where: { isNpc: true },
        select: { id: true },
      });
      if (npcs.length > 0) {
        await tx.friendship.createMany({
          data: npcs.map((npc) => ({
            requesterId: created.id,
            addresseeId: npc.id,
            status: FriendshipStatus.ACCEPTED,
          })),
          skipDuplicates: true,
        });
      }

      return created;
    });

    const token = this.jwtService.sign({ sub: user.id, username: user.username });
    return {
      accessToken: token,
      user: {
        id: user.id,
        username: user.username,
        nickname: user.nickname,
        avatar: user.avatar,
        coins: user.coins,
        lotLevel: user.lotLevel,
      },
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { username: dto.username },
    });
    if (!user || user.isNpc) {
      throw new UnauthorizedException('账号或密码错误');
    }

    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('账号或密码错误');
    }

    const token = this.jwtService.sign({ sub: user.id, username: user.username });
    return {
      accessToken: token,
      user: {
        id: user.id,
        username: user.username,
        nickname: user.nickname,
        avatar: user.avatar,
        coins: user.coins,
        lotLevel: user.lotLevel,
      },
    };
  }

  async getProfile(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        nickname: true,
        avatar: true,
        coins: true,
        lotLevel: true,
        lotTheme: true,
        createdAt: true,
      },
    });
    if (!user) {
      throw new UnauthorizedException('用户不存在');
    }
    return user;
  }
}
