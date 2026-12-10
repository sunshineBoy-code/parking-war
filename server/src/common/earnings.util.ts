/**
 * 基于服务端时间戳计算停车收益，防止客户端篡改系统时间。
 * 规则：按秒精确折算（incomePerMin / 60 * multiplier），上限为 maxHours 小时。
 */
export function calculateParkingEarnings(
  parkedAt: Date,
  incomePerMin: number,
  maxHours: number,
  now: Date = new Date(),
  multiplier: number = 1,
): {
  elapsedSeconds: number;
  cappedSeconds: number;
  earnings: number;
  isCapped: boolean;
  multiplier: number;
} {
  const diffMs = Math.max(0, now.getTime() - parkedAt.getTime());
  const elapsedSeconds = Math.floor(diffMs / 1000);
  const maxSeconds = maxHours * 3600;
  const cappedSeconds = Math.min(elapsedSeconds, maxSeconds);
  const earnings = Math.floor(((cappedSeconds * incomePerMin) / 60) * multiplier);

  return {
    elapsedSeconds,
    cappedSeconds,
    earnings,
    isCapped: elapsedSeconds >= maxSeconds,
    multiplier,
  };
}
