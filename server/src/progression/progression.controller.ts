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
import { ProgressionService } from './progression.service';
import { RepaintCarDto, SetLotThemeDto } from './dto/progression.dto';

@UseGuards(JwtAuthGuard)
@Controller('progression')
export class ProgressionController {
  constructor(private readonly progressionService: ProgressionService) {}

  @Get('overview')
  overview(@Req() req: { user: { userId: number } }) {
    return this.progressionService.getOverview(req.user.userId);
  }

  @Post('check-in')
  checkIn(@Req() req: { user: { userId: number } }) {
    return this.progressionService.checkIn(req.user.userId);
  }

  @Post('quests/:code/claim')
  claimQuest(@Req() req: { user: { userId: number } }, @Param('code') code: string) {
    return this.progressionService.claimQuest(req.user.userId, code);
  }

  @Post('lot/upgrade')
  upgradeLot(@Req() req: { user: { userId: number } }) {
    return this.progressionService.upgradeLot(req.user.userId);
  }

  @Post('lot/theme')
  setLotTheme(@Req() req: { user: { userId: number } }, @Body() dto: SetLotThemeDto) {
    return this.progressionService.setLotTheme(req.user.userId, dto.theme);
  }

  @Post('cars/:carId/upgrade')
  upgradeCarEngine(
    @Req() req: { user: { userId: number } },
    @Param('carId', ParseIntPipe) carId: number,
  ) {
    return this.progressionService.upgradeCarEngine(req.user.userId, carId);
  }

  @Post('cars/:carId/repaint')
  repaintCar(
    @Req() req: { user: { userId: number } },
    @Param('carId', ParseIntPipe) carId: number,
    @Body() dto: RepaintCarDto,
  ) {
    return this.progressionService.repaintCar(req.user.userId, carId, dto.color);
  }

  @Post('cars/:carId/roll-plate')
  rollCarPlate(
    @Req() req: { user: { userId: number } },
    @Param('carId', ParseIntPipe) carId: number,
  ) {
    return this.progressionService.rollCarPlate(req.user.userId, carId);
  }
}
