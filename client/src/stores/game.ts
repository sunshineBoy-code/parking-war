import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { io, type Socket } from 'socket.io-client';
import { api, extractErrorMessage } from '../api/client';
import { playGameSound, type SoundEffect } from '../utils/sound';
import type {
  ActionLogItem,
  CarTemplate,
  FriendItem,
  FriendRequestItem,
  LeaderboardEntry,
  LotDetail,
  LotSummary,
  ProgressionOverview,
  SearchUserItem,
  UserCarItem,
  UserProfile,
} from '../types/game';

export interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface FloatingCoinItem {
  id: number;
  amount: number;
}

export interface Car3DPreviewPayload {
  code: string;
  name: string;
  brand?: string;
  tier?: string;
  color: string;
  accentColor: string;
  customColor?: string | null;
  plateNumber?: string;
  isLuckyPlate?: boolean;
  engineLevel?: number;
  incomePerMin?: number;
}

export const useGameStore = defineStore('game', () => {
  const token = ref<string | null>(localStorage.getItem('pw_token'));
  const user = ref<UserProfile | null>(null);
  const lots = ref<LotSummary[]>([]);
  const activeLot = ref<LotDetail | null>(null);
  const myCars = ref<UserCarItem[]>([]);
  const shopCars = ref<CarTemplate[]>([]);
  const leaderboard = ref<LeaderboardEntry[]>([]);
  const logs = ref<ActionLogItem[]>([]);
  const friends = ref<FriendItem[]>([]);
  const friendRequests = ref<FriendRequestItem[]>([]);
  const progression = ref<ProgressionOverview | null>(null);
  const loading = ref(false);
  const toasts = ref<ToastItem[]>([]);
  const floatingCoins = ref<FloatingCoinItem[]>([]);
  const soundEnabled = ref<boolean>(localStorage.getItem('pw_sound') !== '0');
  const wsConnected = ref(false);
  const car3DPreview = ref<Car3DPreviewPayload | null>(null);
  let socket: Socket | null = null;

  function openCar3D(payload: Car3DPreviewPayload) {
    car3DPreview.value = payload;
  }

  function closeCar3D() {
    car3DPreview.value = null;
  }

  // 实时跳动时钟（仅用于前端展示动态收益，最终结算以服务端时间为准）
  const nowMs = ref(Date.now());
  let clockTimer: number | null = null;

  function startClock() {
    if (clockTimer !== null) return;
    clockTimer = window.setInterval(() => {
      nowMs.value = Date.now();
    }, 1000);
  }

  function pushToast(message: string, type: ToastItem['type'] = 'info') {
    const id = Date.now() + Math.random();
    toasts.value.push({ id, type, message });
    window.setTimeout(() => {
      toasts.value = toasts.value.filter((t) => t.id !== id);
    }, 3500);
  }

  function toggleSound() {
    soundEnabled.value = !soundEnabled.value;
    localStorage.setItem('pw_sound', soundEnabled.value ? '1' : '0');
    if (soundEnabled.value) {
      playGameSound('notify', true);
    }
  }

  function triggerSound(effect: SoundEffect) {
    playGameSound(effect, soundEnabled.value);
  }

  function spawnFloatingCoin(amount: number) {
    if (amount <= 0) return;
    const id = Date.now() + Math.random();
    floatingCoins.value.push({ id, amount });
    window.setTimeout(() => {
      floatingCoins.value = floatingCoins.value.filter((c) => c.id !== id);
    }, 1200);
  }

  function connectSocket() {
    if (!token.value || socket) return;
    socket = io({
      auth: { token: token.value },
      transports: ['websocket', 'polling'],
    });
    socket.on('connect', () => {
      wsConnected.value = true;
    });
    socket.on('disconnect', () => {
      wsConnected.value = false;
    });
    socket.on(
      'game:event',
      async (payload: {
        type: string;
        message: string;
        sound?: SoundEffect;
        coinsDelta?: number;
      }) => {
        pushToast(payload.message, payload.type === 'TICKETED' ? 'error' : 'info');
        if (payload.sound) triggerSound(payload.sound);
        if (payload.coinsDelta && payload.coinsDelta > 0) {
          spawnFloatingCoin(payload.coinsDelta);
        }
        await refreshAll();
      },
    );
  }

  function disconnectSocket() {
    if (socket) {
      socket.disconnect();
      socket = null;
    }
    wsConnected.value = false;
  }

  const isAuthenticated = computed(() => Boolean(token.value && user.value));
  const idleCars = computed(() => myCars.value.filter((c) => c.status === 'IDLE'));
  const progressionBadgeCount = computed(() => {
    if (!progression.value) return 0;
    const checkInCount = progression.value.checkIn.checkedInToday ? 0 : 1;
    const questCount = progression.value.quests.filter((q) => q.canClaim).length;
    return checkInCount + questCount;
  });

  function calcLiveEarnings(
    parkedAt: string | null,
    incomePerMin: number,
    maxHours: number,
    multiplier: number = 1,
  ) {
    if (!parkedAt) return { earnings: 0, elapsedText: '00:00', isCapped: false };
    const start = new Date(parkedAt).getTime();
    const diffSec = Math.max(0, Math.floor((nowMs.value - start) / 1000));
    const maxSec = maxHours * 3600;
    const cappedSec = Math.min(diffSec, maxSec);
    const earnings = Math.floor(((cappedSec * incomePerMin) / 60) * multiplier);

    const h = Math.floor(diffSec / 3600);
    const m = Math.floor((diffSec % 3600) / 60);
    const s = diffSec % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    const elapsedText = h > 0 ? `${h}时${pad(m)}分${pad(s)}秒` : `${pad(m)}分${pad(s)}秒`;

    return {
      earnings,
      elapsedText,
      isCapped: diffSec >= maxSec,
    };
  }

  async function initSession() {
    startClock();
    if (!token.value) return;
    try {
      const { data } = await api.get<UserProfile>('/auth/me');
      user.value = data;
      connectSocket();
      await refreshAll();
    } catch {
      logout();
    }
  }

  async function login(username: string, password: string) {
    loading.value = true;
    try {
      const { data } = await api.post('/auth/login', { username, password });
      token.value = data.accessToken;
      localStorage.setItem('pw_token', data.accessToken);
      user.value = data.user;
      connectSocket();
      pushToast(`欢迎回来，${data.user.nickname}！`, 'success');
      triggerSound('notify');
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
      throw err;
    } finally {
      loading.value = false;
    }
  }

  async function register(username: string, password: string, nickname: string, avatar: string) {
    loading.value = true;
    try {
      const { data } = await api.post('/auth/register', {
        username,
        password,
        nickname,
        avatar,
      });
      token.value = data.accessToken;
      localStorage.setItem('pw_token', data.accessToken);
      user.value = data.user;
      connectSocket();
      pushToast('注册成功！已赠送 600 金币与 1 辆新手座驾！', 'success');
      triggerSound('upgrade');
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
      throw err;
    } finally {
      loading.value = false;
    }
  }

  function logout() {
    disconnectSocket();
    token.value = null;
    user.value = null;
    lots.value = [];
    activeLot.value = null;
    myCars.value = [];
    progression.value = null;
    localStorage.removeItem('pw_token');
  }

  async function refreshAll() {
    if (!token.value) return;
    await Promise.all([
      fetchProfile(),
      fetchLots(),
      fetchMyCars(),
      fetchShopCars(),
      fetchLeaderboard(),
      fetchLogs(),
      fetchFriends(),
      fetchFriendRequests(),
      fetchProgression(),
    ]);
    if (activeLot.value) {
      await fetchLotDetail(activeLot.value.owner.id);
    } else if (lots.value.length > 0) {
      // 默认先打开第一位邻居的停车场，方便直接抢车位
      const firstNeighbor = lots.value.find((l) => !l.isSelf) || lots.value[0];
      await fetchLotDetail(firstNeighbor.ownerId);
    }
  }

  async function fetchProfile() {
    const { data } = await api.get<UserProfile>('/auth/me');
    user.value = data;
  }

  async function fetchLots() {
    const { data } = await api.get<LotSummary[]>('/parking/lots');
    lots.value = data;
  }

  async function fetchLotDetail(ownerId: number) {
    const { data } = await api.get<LotDetail>(`/parking/lots/${ownerId}`);
    activeLot.value = data;
  }

  async function fetchMyCars() {
    const { data } = await api.get<UserCarItem[]>('/parking/my-cars');
    myCars.value = data;
  }

  async function fetchShopCars() {
    const { data } = await api.get<CarTemplate[]>('/shop/cars');
    shopCars.value = data;
  }

  async function fetchLeaderboard() {
    const { data } = await api.get<LeaderboardEntry[]>('/users/leaderboard');
    leaderboard.value = data;
  }

  async function fetchLogs() {
    const { data } = await api.get<ActionLogItem[]>('/users/logs');
    logs.value = data;
  }

  async function fetchFriends() {
    const { data } = await api.get<FriendItem[]>('/friends');
    friends.value = data;
  }

  async function fetchFriendRequests() {
    const { data } = await api.get<FriendRequestItem[]>('/friends/requests');
    friendRequests.value = data;
  }

  async function fetchProgression() {
    const { data } = await api.get<ProgressionOverview>('/progression/overview');
    progression.value = data;
  }

  async function updateNickname(nickname: string, avatar?: string): Promise<boolean> {
    try {
      const { data } = await api.patch('/users/nickname', { nickname, avatar });
      if (user.value) {
        user.value = {
          ...user.value,
          nickname: data.nickname,
          avatar: data.avatar || user.value.avatar,
        };
      }
      pushToast(data.message, 'success');
      triggerSound('notify');
      await refreshAll();
      return true;
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
      return false;
    }
  }

  async function checkIn() {
    try {
      const { data } = await api.post('/progression/check-in');
      pushToast(data.message, 'success');
      triggerSound('coin');
      spawnFloatingCoin(data.reward);
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    }
  }

  async function claimQuest(code: string) {
    try {
      const { data } = await api.post(`/progression/quests/${code}/claim`);
      pushToast(data.message, 'success');
      triggerSound('coin');
      spawnFloatingCoin(data.reward);
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    }
  }

  async function upgradeLot() {
    try {
      const { data } = await api.post('/progression/lot/upgrade');
      pushToast(data.message, 'success');
      triggerSound('upgrade');
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    }
  }

  async function setLotTheme(theme: string) {
    try {
      const { data } = await api.post('/progression/lot/theme', { theme });
      if (user.value) {
        user.value = { ...user.value, lotTheme: theme };
      }
      pushToast(data.message, 'success');
      triggerSound('notify');
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    }
  }

  async function upgradeCarEngine(carId: number) {
    try {
      const { data } = await api.post(`/progression/cars/${carId}/upgrade`);
      pushToast(data.message, 'success');
      triggerSound('upgrade');
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    }
  }

  async function repaintCar(carId: number, color: string) {
    try {
      const { data } = await api.post(`/progression/cars/${carId}/repaint`, { color });
      pushToast(data.message, 'success');
      triggerSound('notify');
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    }
  }

  async function rollCarPlate(carId: number) {
    try {
      const { data } = await api.post(`/progression/cars/${carId}/roll-plate`);
      pushToast(data.message, 'success');
      triggerSound(data.isLuckyPlate ? 'upgrade' : 'notify');
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    }
  }

  async function searchUsers(q: string): Promise<SearchUserItem[]> {
    const { data } = await api.get<SearchUserItem[]>('/friends/search', {
      params: { q },
    });
    return data;
  }

  async function sendFriendRequest(targetUserId: number) {
    try {
      const { data } = await api.post('/friends/request', { targetUserId });
      pushToast(data.message, 'success');
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    }
  }

  async function respondFriendRequest(requestId: number, action: 'ACCEPT' | 'REJECT') {
    try {
      const { data } = await api.post(`/friends/requests/${requestId}/respond`, { action });
      pushToast(data.message, 'success');
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    }
  }

  async function removeFriend(friendId: number) {
    try {
      const { data } = await api.delete(`/friends/${friendId}`);
      pushToast(data.message, 'info');
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    }
  }

  async function parkCar(carId: number, spotId: number) {
    try {
      const { data } = await api.post('/parking/park', { carId, spotId });
      pushToast(data.message, 'success');
      triggerSound('park');
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
      await refreshAll();
    }
  }

  async function pullOutCar(carId: number) {
    try {
      const { data } = await api.post('/parking/pull-out', { carId });
      pushToast(data.message, 'success');
      triggerSound('coin');
      spawnFloatingCoin(data.earnings);
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
      await refreshAll();
    }
  }

  async function pullOutAllCars() {
    try {
      const { data } = await api.post('/parking/pull-out-all');
      pushToast(data.message, 'success');
      triggerSound('coin');
      spawnFloatingCoin(data.totalEarnings);
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
      await refreshAll();
    }
  }

  async function ticketSpot(spotId: number) {
    try {
      const { data } = await api.post('/parking/ticket', { spotId });
      pushToast(data.message, 'success');
      triggerSound('ticket');
      spawnFloatingCoin(data.ownerReward);
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
      await refreshAll();
    }
  }

  async function buyCar(templateId: number) {
    try {
      const { data } = await api.post('/shop/buy', { templateId });
      pushToast(`购车成功！新车牌号：${data.car.plateNumber}`, 'success');
      triggerSound('upgrade');
      await refreshAll();
    } catch (err) {
      pushToast(extractErrorMessage(err), 'error');
    }
  }

  return {
    token,
    user,
    lots,
    activeLot,
    myCars,
    idleCars,
    shopCars,
    leaderboard,
    logs,
    friends,
    friendRequests,
    progression,
    progressionBadgeCount,
    loading,
    toasts,
    floatingCoins,
    soundEnabled,
    wsConnected,
    car3DPreview,
    openCar3D,
    closeCar3D,
    nowMs,
    isAuthenticated,
    toggleSound,
    calcLiveEarnings,
    initSession,
    login,
    register,
    logout,
    refreshAll,
    fetchLotDetail,
    fetchFriends,
    fetchFriendRequests,
    fetchProgression,
    updateNickname,
    checkIn,
    claimQuest,
    upgradeLot,
    setLotTheme,
    upgradeCarEngine,
    repaintCar,
    rollCarPlate,
    searchUsers,
    sendFriendRequest,
    respondFriendRequest,
    removeFriend,
    parkCar,
    pullOutCar,
    pullOutAllCars,
    ticketSpot,
    buyCar,
    pushToast,
  };
});
