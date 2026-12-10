import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ParkingService } from './parking.service';
import { ParkCarDto, PullOutCarDto, TicketSpotDto } from './dto/parking.dto';

@UseGuards(JwtAuthGuard)
@Controller('parking')
export class ParkingController {
  constructor(private readonly parkingService: ParkingService) {}

  @Get('lots')
  listLots(@Req() req: { user: { userId: number } }) {
    return this.parkingService.listLots(req.user.userId);
  }

  @Get('lots/:ownerId')
  getLotDetail(
    @Req() req: { user: { userId: number } },
    @Param('ownerId', ParseIntPipe) ownerId: number,
  ) {
    return this.parkingService.getLotDetail(ownerId, req.user.userId);
  }

  @Get('my-cars')
  getMyCars(@Req() req: { user: { userId: number } }) {
    return this.parkingService.getMyCars(req.user.userId);
  }

  @Post('park')
  parkCar(@Req() req: { user: { userId: number } }, @Body() dto: ParkCarDto) {
    return this.parkingService.parkCar(req.user.userId, dto.carId, dto.spotId);
  }

  @Post('pull-out')
  pullOutCar(@Req() req: { user: { userId: number } }, @Body() dto: PullOutCarDto) {
    return this.parkingService.pullOutCar(req.user.userId, dto.carId);
  }

  @Post('pull-out-all')
  pullOutAllCars(@Req() req: { user: { userId: number } }) {
    return this.parkingService.pullOutAllCars(req.user.userId);
  }

  @Post('ticket')
  ticketSpot(@Req() req: { user: { userId: number } }, @Body() dto: TicketSpotDto) {
    return this.parkingService.ticketSpot(req.user.userId, dto.spotId);
  }
}
