<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useGameStore } from '../stores/game';
import { resolveAvatar } from '../utils/avatar';
import type { SearchUserItem } from '../types/game';

const emit = defineEmits<{ (e: 'visit-lot', ownerId: number): void }>();
const store = useGameStore();

const keyword = ref('');
const searching = ref(false);
const searchResults = ref<SearchUserItem[]>([]);

async function runSearch() {
  searching.value = true;
  try {
    searchResults.value = await store.searchUsers(keyword.value);
  } finally {
    searching.value = false;
  }
}

async function handleAdd(userId: number) {
  await store.sendFriendRequest(userId);
  await runSearch();
}

async function handleRespond(requestId: number, action: 'ACCEPT' | 'REJECT') {
  await store.respondFriendRequest(requestId, action);
  await runSearch();
}

async function handleVisit(ownerId: number) {
  await store.fetchLotDetail(ownerId);
  emit('visit-lot', ownerId);
}

onMounted(() => {
  runSearch();
});
</script>

<template>
  <div class="space-y-6">
    <!-- 待处理好友申请 -->
    <section
      v-if="store.friendRequests.length > 0"
      class="bg-amber-400/10 border border-amber-400/35 rounded-2xl p-5"
    >
      <h2 class="text-base font-bold text-amber-300 mb-3 flex items-center gap-2">
        🔔 新的好友申请
        <span class="px-2 py-0.5 rounded-full bg-rose-500 text-white text-xs">
          {{ store.friendRequests.length }}
        </span>
      </h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div
          v-for="req in store.friendRequests"
          :key="req.id"
          class="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex items-center justify-between gap-3"
        >
          <div class="flex items-center gap-3 min-w-0">
            <span class="text-2xl">{{ resolveAvatar(req.requester.avatar) }}</span>
            <div class="min-w-0">
              <div class="font-semibold text-white text-sm truncate">{{ req.requester.nickname }}</div>
              <div class="text-xs text-slate-400">@{{ req.requester.username }} · 🪙 {{ req.requester.coins }}</div>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button
              @click="handleRespond(req.id, 'ACCEPT')"
              class="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
            >
              同意
            </button>
            <button
              @click="handleRespond(req.id, 'REJECT')"
              class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition"
            >
              拒绝
            </button>
          </div>
        </div>
      </div>
    </section>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <!-- 左侧：我的好友列表 -->
      <section class="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div class="flex items-center justify-between mb-4">
          <div>
            <h2 class="text-lg font-bold text-white">🤝 我的好友 ({{ store.friends.length }})</h2>
            <p class="text-xs text-emerald-400 mt-0.5">把车停在好友的停车场，自动享受 +20% 友情收益加成！</p>
          </div>
        </div>

        <div v-if="store.friends.length === 0" class="text-center py-10 text-sm text-slate-500">
          还没有好友，快在右侧搜索添加玩家或邻居吧！
        </div>

        <div v-else class="space-y-2.5">
          <div
            v-for="f in store.friends"
            :key="f.id"
            class="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3"
          >
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-11 h-11 rounded-xl bg-slate-800 flex items-center justify-center text-2xl shrink-0">
                {{ resolveAvatar(f.avatar) }}
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="font-bold text-white text-sm truncate">{{ f.nickname }}</span>
                  <span v-if="f.isNpc" class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">NPC</span>
                </div>
                <div class="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                  <span>空位 <strong :class="f.emptySpots > 0 ? 'text-emerald-400' : 'text-rose-400'">{{ f.emptySpots }}/{{ f.totalSpots }}</strong></span>
                  <span v-if="f.myParkedCount > 0" class="text-amber-300">· 已停 {{ f.myParkedCount }} 辆</span>
                </div>
              </div>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <button
                @click="handleVisit(f.id)"
                class="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs transition"
              >
                去抢车位
              </button>
              <button
                @click="store.removeFriend(f.id)"
                class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/20 hover:text-rose-300 text-slate-400 text-xs transition"
                title="删除好友"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- 右侧：搜索并添加玩家 -->
      <section class="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <h2 class="text-lg font-bold text-white mb-3">🔍 发现与添加好友</h2>
        <form @submit.prevent="runSearch" class="flex gap-2 mb-4">
          <input
            v-model="keyword"
            type="text"
            placeholder="输入玩家昵称或账号..."
            class="flex-1 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            :disabled="searching"
            class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-semibold text-white transition"
          >
            搜索
          </button>
        </form>

        <div class="space-y-2 max-h-[440px] overflow-y-auto pr-1">
          <div
            v-for="u in searchResults"
            :key="u.id"
            class="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between gap-2"
          >
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="text-xl">{{ resolveAvatar(u.avatar) }}</span>
              <div class="min-w-0">
                <div class="text-sm font-semibold text-white truncate">
                  {{ u.nickname }}
                  <span v-if="u.isNpc" class="text-[10px] text-slate-500 ml-1">NPC</span>
                </div>
                <div class="text-[11px] text-slate-400">@{{ u.username }} · 🪙 {{ u.coins.toLocaleString() }}</div>
              </div>
            </div>

            <div class="shrink-0">
              <span
                v-if="u.relationStatus === 'FRIEND'"
                class="text-xs px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 font-medium"
              >
                已是好友
              </span>
              <span
                v-else-if="u.relationStatus === 'PENDING_SENT'"
                class="text-xs px-2.5 py-1 rounded-lg bg-slate-800 text-slate-400"
              >
                等待通过
              </span>
              <button
                v-else-if="u.relationStatus === 'PENDING_RECEIVED' && u.requestId"
                @click="handleRespond(u.requestId, 'ACCEPT')"
                class="text-xs px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition"
              >
                通过申请
              </button>
              <button
                v-else
                @click="handleAdd(u.id)"
                class="text-xs px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-semibold transition"
              >
                + 加好友
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
