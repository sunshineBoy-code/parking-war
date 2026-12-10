<script setup lang="ts">
import { useGameStore } from '../stores/game';
import { resolveAvatar } from '../utils/avatar';

const store = useGameStore();

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
</script>

<template>
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
    <!-- 富豪榜 -->
    <div class="bg-slate-900 border border-slate-800 rounded-2xl p-5">
      <h2 class="text-lg font-bold text-white mb-4">🏆 社区身价富豪榜</h2>
      <div class="space-y-2.5">
        <div
          v-for="(item, idx) in store.leaderboard"
          :key="item.id"
          class="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800/80"
        >
          <div class="flex items-center gap-3">
            <span
              :class="[
                'w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs',
                idx === 0
                  ? 'bg-amber-400 text-slate-950'
                  : idx === 1
                    ? 'bg-slate-300 text-slate-950'
                    : idx === 2
                      ? 'bg-amber-700 text-white'
                      : 'bg-slate-800 text-slate-400',
              ]"
            >
              {{ idx + 1 }}
            </span>
            <span class="text-xl">{{ resolveAvatar(item.avatar) }}</span>
            <div>
              <div class="text-sm font-semibold text-white">
                {{ item.nickname }}
                <span v-if="item.isNpc" class="text-[10px] ml-1 text-slate-500">NPC</span>
              </div>
              <div class="text-xs text-slate-400">
                现金 {{ item.coins.toLocaleString() }} · {{ item.carCount }} 辆车
              </div>
            </div>
          </div>
          <div class="text-right">
            <div class="text-sm font-bold text-amber-300">{{ item.netWorth.toLocaleString() }}</div>
            <div class="text-[10px] text-slate-500">总身价</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 动态日志 -->
    <div class="bg-slate-900 border border-slate-800 rounded-2xl p-5">
      <h2 class="text-lg font-bold text-white mb-4">📜 最近停车与贴条动态</h2>
      <div v-if="store.logs.length === 0" class="text-sm text-slate-500 py-8 text-center">
        暂无动态，快去邻居家抢个车位吧！
      </div>
      <div v-else class="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
        <div
          v-for="log in store.logs"
          :key="log.id"
          class="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs"
        >
          <div class="flex items-center justify-between text-slate-400 mb-1">
            <span>{{ resolveAvatar(log.actor.avatar) }} {{ log.actor.nickname }}</span>
            <span>{{ formatTime(log.createdAt) }}</span>
          </div>
          <p class="text-slate-200 leading-relaxed">{{ log.message }}</p>
        </div>
      </div>
    </div>
  </div>
</template>
