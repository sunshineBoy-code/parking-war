const PROVINCES = ['京', '沪', '粤', '浙', '苏', '川', '渝', '鄂', '湘', '鲁'];
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const CHARS = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';

const LUCKY_TAILS = [
  '88888',
  '66666',
  '99999',
  '77777',
  '52013',
  '13140',
  '00001',
  'A8888',
  'F6666',
  'V9999',
];

export function generatePlateNumber(): string {
  const province = PROVINCES[Math.floor(Math.random() * PROVINCES.length)];
  const letter = LETTERS[Math.floor(Math.random() * LETTERS.length)];
  let tail = '';
  for (let i = 0; i < 5; i++) {
    tail += CHARS[Math.floor(Math.random() * CHARS.length)];
  }
  return `${province}${letter}·${tail}`;
}

/**
 * 车管所摇号：28% 概率摇出稀有金色靓号！
 */
export function rollDmvPlate(): { plateNumber: string; isLuckyPlate: boolean } {
  const province = PROVINCES[Math.floor(Math.random() * PROVINCES.length)];
  if (Math.random() < 0.28) {
    const tail = LUCKY_TAILS[Math.floor(Math.random() * LUCKY_TAILS.length)];
    return {
      plateNumber: `${province}A·${tail}`,
      isLuckyPlate: true,
    };
  }
  return {
    plateNumber: generatePlateNumber(),
    isLuckyPlate: false,
  };
}
