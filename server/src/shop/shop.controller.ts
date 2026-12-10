import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { IsInt } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ShopService } from './shop.service';

class BuyCarDto {
  @IsInt()
  templateId: number;
}

@Controller('shop')
export class ShopController {
  constructor(private readonly shopService: ShopService) {}

  @Get('cars')
  listCars() {
    return this.shopService.listTemplates();
  }

  @UseGuards(JwtAuthGuard)
  @Post('buy')
  buyCar(@Req() req: { user: { userId: number } }, @Body() dto: BuyCarDto) {
    return this.shopService.buyCar(req.user.userId, dto.templateId);
  }
}
