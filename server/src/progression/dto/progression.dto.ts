import { IsIn, IsString, Matches } from 'class-validator';

export class SetLotThemeDto {
  @IsIn(['classic', 'cbd', 'cyber', 'luxury'])
  theme: 'classic' | 'cbd' | 'cyber' | 'luxury';
}

export class RepaintCarDto {
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/, { message: '请选择有效的十六进制颜色' })
  color: string;
}
