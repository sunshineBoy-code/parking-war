<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref } from 'vue';
import { useGameStore } from './stores/game';
import { AVATAR_OPTIONS, resolveAvatar } from './utils/avatar';
import { getAppTheme } from './utils/theme';
import AuthPanel from './components/AuthPanel.vue';
import ParkingLotView from './components/ParkingLotView.vue';
import GarageView from './components/GarageView.vue';
import ShopView from './components/ShopView.vue';
import FriendsView from './components/FriendsView.vue';
import ProgressionView from './components/ProgressionView.vue';
import LeaderboardLogsView from './components/LeaderboardLogsView.vue';
import FloatingCoins from './components/FloatingCoins.vue';

// Three.js 3D 展厅按需异步加载，首屏 JS 体积大幅瘦身
const Car3DViewerModal = defineAsyncComponent(
  () => import('./components/Car3DViewerModal.vue'),
);

const store = useGameStore();
const activeTab = ref<'plaza' | 'garage' | 'shop' | 'friends' | 'growth' | 'rank'>('plaza');
const currentTheme = computed(() =>
  getAppTheme(store.user?.lotTheme || store.progression?.lot.theme),
);

const editingNickname = ref(false);
const nicknameInput = ref('');
const avatarInput = ref('cool');
const savingNickname = ref(false);

function openNicknameModal() {
  nicknameInput.value = store.user?.nickname || '';
  avatarInput.value = store.user?.avatar || 'cool';
  editingNickname.value = true;
}

async function submitNickname() {
  const val = nicknameInput.value.trim();
  if (!val) {
    store.pushToast('昵称不能为空', 'error');
    return;
  }
  savingNickname.value = true;
  const ok = await store.updateNickname(val, avatarInput.value);
  savingNickname.value = false;
  if (ok) {
    editingNickname.value = false;
  }
}

onMounted(() => {
  store.initSession();
});
</script>

<template>
  <!-- 3D 车展展厅弹窗（仅点击 3D 时动态加载 Three.js） -->
  <Car3DViewerModal v-if="store.car3DPreview" />

  <!-- 金币飘字动效 -->
  <FloatingCoins />

  <!-- 全局 Toast -->
  <div class="fixed top-4 right-4 z-50 space-y-2 max-w-sm">
    <div
      v-for="t in store.toasts"
      :key="t.id"
      :class="[
        'px-4 py-3 rounded-xl text-sm font-medium shadow-xl border backdrop-blur',
        t.type === 'success'
          ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
          : t.type === 'error'
            ? 'bg-rose-950/90 border-rose-500/50 text-rose-200'
            : 'bg-slate-900/90 border-slate-600 text-slate-200',
      ]"
    >
      {{ t.message }}
    </div>
  </div>

  <AuthPanel v-if="!store.isAuthenticated" />

  <div
    v-else
    :class="[
      'relative min-h-screen text-slate-100 flex flex-col transition-all duration-500',
      currentTheme.pageBg,
    ]"
  >
    <!-- 顶部全站主题氛围柔光 -->
    <div
      :class="[
        'pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b transition-all duration-500',
        currentTheme.ambientGlow,
      ]"
    ></div>

    <!-- 顶部 HUD -->
    <header
      :class="[
        'sticky top-0 z-30 backdrop-blur border-b transition-all duration-500',
        currentTheme.headerClass,
      ]"
    >
      <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div class="flex items-center gap-2.5">
          <span class="text-2xl">🅿️</span>
          <span class="font-extrabold text-lg tracking-tight text-white">抢车位大作战</span>
          <span
            v-if="store.wsConnected"
            class="hidden sm:inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
            title="WebSocket 实时推送已连接"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            实时在线
          </span>
        </div>

        <nav class="hidden lg:flex items-center gap-1 bg-slate-950/70 p-1 rounded-xl border border-slate-800">
          <button
            v-for="tab in [
              { id: 'plaza', label: '抢车位广场', badge: 0 },
              { id: 'garage', label: `车库 (${store.myCars.length})`, badge: 0 },
              { id: 'shop', label: '4S 车店', badge: 0 },
              { id: 'friends', label: `好友 (${store.friends.length})`, badge: store.friendRequests.length },
              { id: 'growth', label: '成长福利', badge: store.progressionBadgeCount },
              { id: 'rank', label: '富豪榜', badge: 0 },
            ]"
            :key="tab.id"
            @click="activeTab = tab.id as any"
            :class="[
              'relative px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5',
              activeTab === tab.id ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white',
            ]"
          >
            <span>{{ tab.label }}</span>
            <span
              v-if="tab.badge > 0"
              class="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-bold"
            >
              {{ tab.badge }}
            </span>
          </button>
        </nav>

        <div class="flex items-center gap-2.5">
          <button
            @click="store.toggleSound()"
            class="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center text-base transition"
            :title="store.soundEnabled ? '点击静音' : '点击开启音效'"
          >
            {{ store.soundEnabled ? '🔊' : '🔇' }}
          </button>
          <div class="px-3 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 font-bold text-sm">
            🪙 {{ store.user?.coins.toLocaleString() }}
          </div>
          <button
            @click="openNicknameModal"
            class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700/80 text-sm text-slate-200 transition"
            title="点击修改昵称"
          >
            <span>{{ resolveAvatar(store.user?.avatar) }}</span>
            <span class="hidden sm:inline font-medium max-w-[100px] truncate">{{ store.user?.nickname }}</span>
            <span class="text-xs opacity-70">✏️</span>
          </button>
          <button
            @click="store.logout()"
            class="text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
          >
            退出
          </button>
        </div>
      </div>

      <!-- 移动端导航 -->
      <div class="lg:hidden grid grid-cols-6 border-t border-slate-800 bg-slate-900">
        <button
          v-for="tab in [
            { id: 'plaza', label: '广场', badge: 0 },
            { id: 'garage', label: '车库', badge: 0 },
            { id: 'shop', label: '4S店', badge: 0 },
            { id: 'friends', label: '好友', badge: store.friendRequests.length },
            { id: 'growth', label: '福利', badge: store.progressionBadgeCount },
            { id: 'rank', label: '榜单', badge: 0 },
          ]"
          :key="tab.id"
          @click="activeTab = tab.id as any"
          :class="[
            'py-2.5 text-xs font-semibold flex items-center justify-center gap-1',
            activeTab === tab.id ? 'text-amber-400 border-b-2 border-amber-400' : 'text-slate-400',
          ]"
        >
          <span>{{ tab.label }}</span>
          <span v-if="tab.badge > 0" class="w-2 h-2 rounded-full bg-rose-500"></span>
        </button>
      </div>
    </header>

    <!-- 主内容区 -->
    <main class="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
      <ParkingLotView v-if="activeTab === 'plaza'" />
      <GarageView v-else-if="activeTab === 'garage'" @go-plaza="activeTab = 'plaza'" />
      <ShopView v-else-if="activeTab === 'shop'" />
      <FriendsView v-else-if="activeTab === 'friends'" @visit-lot="activeTab = 'plaza'" />
      <ProgressionView v-else-if="activeTab === 'growth'" />
      <LeaderboardLogsView v-else />
    </main>

    <!-- 修改个人资料弹窗（昵称 + 头像） -->
    <div
      v-if="editingNickname"
      class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      @click.self="editingNickname = false"
    >
      <div class="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl p-6 shadow-2xl">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-base font-bold text-white">✏️ 修改个人资料</h3>
          <button @click="editingNickname = false" class="text-slate-400 hover:text-white text-xl leading-none">&times;</button>
        </div>
        <form @submit.prevent="submitNickname" class="space-y-4">
          <div>
            <label class="block text-xs text-slate-400 mb-1.5">新昵称（1 ~ 20 字，全服唯一不可重名）</label>
            <input
              v-model="nicknameInput"
              type="text"
              maxlength="20"
              placeholder="输入你的新昵称"
              class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label class="block text-xs text-slate-400 mb-1.5">更换头像</label>
            <div class="grid grid-cols-8 gap-1.5">
              <button
                v-for="item in AVATAR_OPTIONS"
                :key="item.key"
                type="button"
                @click="avatarInput = item.key"
                :class="[
                  'h-9 rounded-lg text-lg flex items-center justify-center border transition',
                  avatarInput === item.key
                    ? 'bg-amber-400/20 border-amber-400 scale-105'
                    : 'bg-slate-950 border-slate-700 hover:border-slate-500',
                ]"
              >
                {{ item.emoji }}
              </button>
            </div>
          </div>
          <div class="flex justify-end gap-2">
            <button
              type="button"
              @click="editingNickname = false"
              class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 transition"
            >
              取消
            </button>
            <button
              type="submit"
              :disabled="savingNickname"
              class="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs transition disabled:opacity-50"
            >
              {{ savingNickname ? '保存中...' : '保存资料' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
