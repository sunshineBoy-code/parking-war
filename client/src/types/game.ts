export interface UserProfile {
  id: number;
  username: string;
  nickname: string;
  avatar: string;
  coins: number;
  lotLevel: number;
  lotTheme?: string;
}

export interface CarTemplate {
  id: number;
  code: string;
  name: string;
  brand: string;
  price: number;
  incomePerMin: number;
  maxHours: number;
  color: string;
  accentColor: string;
  tier: string;
}

export interface EarningsInfo {
  elapsedSeconds: number;
  cappedSeconds: number;
  earnings: number;
  isCapped: boolean;
  multiplier?: number;
}

export interface UserCarItem {
  id: number;
  plateNumber: string;
  isLuckyPlate?: boolean;
  engineLevel: number;
  customColor?: string | null;
  effectiveIncomePerMin?: number;
  status: 'IDLE' | 'PARKED';
  template: CarTemplate;
  parkedSpot: {
    id: number;
    spotIndex: number;
    isFreeSpot: boolean;
    parkedAt: string | null;
    isFriendLot?: boolean;
    lotOwner: {
      id: number;
      nickname: string;
      avatar: string;
    };
  } | null;
  earningsInfo: EarningsInfo | null;
}

export interface LotSummary {
  ownerId: number;
  nickname: string;
  avatar: string;
  coins: number;
  lotLevel: number;
  isNpc: boolean;
  isSelf: boolean;
  isFriend: boolean;
  totalSpots: number;
  emptySpots: number;
  myParkedCount: number;
}

export interface SpotDetail {
  id: number;
  spotIndex: number;
  isFreeSpot: boolean;
  occupied: boolean;
  parkedAt: string | null;
  car: {
    id: number;
    plateNumber: string;
    isLuckyPlate?: boolean;
    engineLevel?: number;
    customColor?: string | null;
    effectiveIncomePerMin?: number;
    owner: {
      id: number;
      nickname: string;
      avatar: string;
    };
    template: CarTemplate;
  } | null;
  earningsInfo: EarningsInfo | null;
}

export interface LotDetail {
  owner: {
    id: number;
    nickname: string;
    avatar: string;
    coins: number;
    lotLevel: number;
    lotTheme?: string;
    isNpc: boolean;
    isFriend: boolean;
  };
  serverTime: string;
  spots: SpotDetail[];
}

export interface LeaderboardEntry {
  id: number;
  nickname: string;
  avatar: string;
  coins: number;
  carCount: number;
  fleetValue: number;
  netWorth: number;
  isNpc: boolean;
}

export interface ActionLogItem {
  id: number;
  type: 'PARK' | 'PULL_OUT' | 'TICKET' | 'BUY_CAR';
  coinsDelta: number;
  message: string;
  createdAt: string;
  actor: {
    id: number;
    nickname: string;
    avatar: string;
  };
  targetUser: {
    id: number;
    nickname: string;
    avatar: string;
  } | null;
}

export interface FriendItem {
  id: number;
  username: string;
  nickname: string;
  avatar: string;
  coins: number;
  isNpc: boolean;
  totalSpots: number;
  emptySpots: number;
  myParkedCount: number;
}

export interface FriendRequestItem {
  id: number;
  createdAt: string;
  requester: {
    id: number;
    username: string;
    nickname: string;
    avatar: string;
    coins: number;
  };
}

export interface SearchUserItem {
  id: number;
  username: string;
  nickname: string;
  avatar: string;
  coins: number;
  isNpc: boolean;
  relationStatus: 'NONE' | 'FRIEND' | 'PENDING_SENT' | 'PENDING_RECEIVED';
  requestId: number | null;
}

export interface ProgressionOverview {
  lot: {
    level: number;
    maxLevel: number;
    theme: string;
    spotCount: number;
    nextUpgradeCost: number | null;
    themes: Array<{
      key: 'classic' | 'cbd' | 'cyber' | 'luxury';
      name: string;
      minLevel: number;
      desc: string;
      unlocked: boolean;
      active: boolean;
    }>;
  };
  checkIn: {
    checkedInToday: boolean;
    streak: number;
    nextReward: number;
  };
  quests: Array<{
    code: string;
    title: string;
    desc: string;
    target: number;
    progress: number;
    reward: number;
    claimed: boolean;
    canClaim: boolean;
  }>;
}
