import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { ShopModule } from './shop/shop.module';
import { ParkingModule } from './parking/parking.module';
import { UsersModule } from './users/users.module';
import { FriendsModule } from './friends/friends.module';
import { RealtimeModule } from './realtime/realtime.module';
import { ProgressionModule } from './progression/progression.module';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 120,
      },
    ]),
    PrismaModule,
    RealtimeModule,
    AuthModule,
    ShopModule,
    ParkingModule,
    UsersModule,
    FriendsModule,
    ProgressionModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
