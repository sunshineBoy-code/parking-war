import { Module } from '@nestjs/common';
import { FriendsModule } from '../friends/friends.module';
import { ParkingService } from './parking.service';
import { ParkingController } from './parking.controller';

@Module({
  imports: [FriendsModule],
  providers: [ParkingService],
  controllers: [ParkingController],
})
export class ParkingModule {}
