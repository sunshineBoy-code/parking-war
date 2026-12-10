<script setup lang="ts">
import { useGameStore } from '../stores/game';

const store = useGameStore();

const THEME_PREVIEW_STYLES: Record<string, string> = {
  classic: 'from-slate-800 to-slate-900 border-amber-400/40',
  cbd: 'from-sky-950 to-slate-900 border-sky-400/50',
  cyber: 'from-fuchsia-950 via-purple-950 to-slate-900 border-fuchsia-400/60',
  luxury: 'from-amber-950 via-stone-900 to-neutral-950 border-amber-300/70',
};
</script>

<template>
  <div v-if="store.progression" class="space-y-6">
    <!-- 顶部：每日签到 + 每日任务 -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <!-- 每日签到卡片 -->
      <section class="lg:col-span-5 bg-gradient-to-br from-amber-500/15 via-slate-900 to-slate-900 border border-amber-400/35 rounded-2xl p-6 flex flex-col justify-between gap-4">
        <div>
          <div class="flex items-center justify-between">
            <span class="text-xs px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-300 font-semibold">
              📅 每日签到福利
            </span>
            <span class="text-xs text-slate-400">
              已连续签到 <strong class="text-amber-300">{{ store.progression.checkIn.streak }}</strong> 天
            </span>
          </div>
          <h2 class="text-xl font-extrabold text-white mt-3">
            {{ store.progression.checkIn.checkedInToday ? '今日已签到！' : `今日可领 +${store.progression.checkIn.nextReward} 金币` }}
          </h2>
          <p class="text-xs text-slate-400 mt-1">
            连续签到天数越多，每日金币越高（基础 200 金币，每天递增 +50，最高 500 金币/天）。
          </p>
        </div>

        <button
          @click="store.checkIn()"
          :disabled="store.progression.checkIn.checkedInToday"
          :class="[
            'w-full py-3 rounded-xl font-bold text-sm transition',
            store.progression.checkIn.checkedInToday
              ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
              : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-lg shadow-amber-400/25',
          ]"
        >
          {{
            store.progression.checkIn.checkedInToday
              ? '✅ 今日已领取，明天再来'
              : `🪙 立即签到领取 +${store.progression.checkIn.nextReward} 金币`
          }}
        </button>
      </section>

      <!-- 每日任务列表 -->
      <section class="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <h2 class="text-lg font-bold text-white mb-4">🎯 今日每日任务</h2>
        <div class="space-y-3">
          <div
            v-for="q in store.progression.quests"
            :key="q.code"
            class="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-4"
          >
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2">
                <span class="font-bold text-sm text-white">{{ q.title }}</span>
                <span class="text-xs text-amber-300 font-semibold">+{{ q.reward }} 🪙</span>
              </div>
              <p class="text-xs text-slate-400 mt-0.5">{{ q.desc }}</p>
              <div class="mt-2 h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  class="h-full bg-emerald-400 transition-all duration-300"
                  :style="{ width: `${Math.min(100, (q.progress / q.target) * 100)}%` }"
                ></div>
              </div>
            </div>

            <div class="shrink-0 text-right">
              <div class="text-[11px] text-slate-400 mb-1.5">{{ q.progress }} / {{ q.target }}</div>
              <button
                v-if="q.canClaim"
                @click="store.claimQuest(q.code)"
                class="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
              >
                领取奖励
              </button>
              <span
                v-else-if="q.claimed"
                class="inline-block px-3 py-1 rounded-lg bg-slate-800 text-slate-500 text-xs"
              >
                已领取
              </span>
              <span v-else class="inline-block px-3 py-1 rounded-lg bg-slate-800/80 text-slate-400 text-xs">
                进行中
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- 底部：停车场扩建升级 + 主题皮肤 -->
    <section class="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 class="text-lg font-bold text-white flex items-center gap-2">
            🏗️ 自家停车场扩建 & 主题皮肤
            <span class="px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 text-xs font-bold">
              Lv.{{ store.progression.lot.level }} / {{ store.progression.lot.maxLevel }}
            </span>
          </h2>
          <p class="text-xs text-slate-400 mt-1">
            当前车位数量：<strong class="text-white">{{ store.progression.lot.spotCount }} 个</strong>（每升 1 级增加 1 个私家车位并解锁豪华主题皮肤）
          </p>
        </div>

        <button
          v-if="store.progression.lot.nextUpgradeCost !== null"
          @click="store.upgradeLot()"
          :disabled="!store.user || store.user.coins < store.progression.lot.nextUpgradeCost"
          :class="[
            'px-5 py-2.5 rounded-xl font-bold text-xs transition',
            store.user && store.user.coins >= store.progression.lot.nextUpgradeCost
              ? 'bg-indigo-500 hover:bg-indigo-400 text-white shadow-lg shadow-indigo-500/25'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed',
          ]"
        >
          ⬆️ 升级至 Lv.{{ store.progression.lot.level + 1 }}（🪙 {{ store.progression.lot.nextUpgradeCost.toLocaleString() }}）
        </button>
        <span v-else class="px-4 py-2 rounded-xl bg-amber-400/15 text-amber-300 text-xs font-bold border border-amber-400/30">
          👑 已达满级顶级车场
        </span>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          v-for="theme in store.progression.lot.themes"
          :key="theme.key"
          :class="[
            'rounded-xl border p-4 bg-gradient-to-br flex flex-col justify-between gap-3 transition',
            THEME_PREVIEW_STYLES[theme.key] || 'from-slate-800 to-slate-900 border-slate-700',
            theme.active ? 'ring-2 ring-amber-400' : '',
          ]"
        >
          <div>
            <div class="flex items-center justify-between">
              <span class="font-bold text-sm text-white">{{ theme.name }}</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded bg-black/40 text-slate-300">
                Lv.{{ theme.minLevel }} 解锁
              </span>
            </div>
            <p class="text-xs text-slate-300/80 mt-1.5">{{ theme.desc }}</p>
          </div>

          <button
            v-if="theme.active"
            disabled
            class="w-full py-1.5 rounded-lg bg-amber-400/20 text-amber-300 text-xs font-bold border border-amber-400/40"
          >
            ✅ 当前使用中
          </button>
          <button
            v-else-if="theme.unlocked"
            @click="store.setLotTheme(theme.key)"
            class="w-full py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition"
          >
            切换此皮肤
          </button>
          <button
            v-else
            disabled
            class="w-full py-1.5 rounded-lg bg-black/30 text-slate-500 text-xs cursor-not-allowed"
          >
            🔒 车场 Lv.{{ theme.minLevel }} 解锁
          </button>
        </div>
      </div>
    </section>
  </div>
</template>
