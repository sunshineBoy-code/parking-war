import { IsInt } from 'class-validator';

export class ParkCarDto {
  @IsInt()
  carId: number;

  @IsInt()
  spotId: number;
}

export class PullOutCarDto {
  @IsInt()
  carId: number;
}

export class TicketSpotDto {
  @IsInt()
  spotId: number;
}
