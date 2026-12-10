<script setup lang="ts">
import { computed, ref } from 'vue';
import { useGameStore } from '../stores/game';
import { resolveAvatar } from '../utils/avatar';
import CarSvg from './CarSvg.vue';
import type { UserCarItem } from '../types/game';

const emit = defineEmits<{ (e: 'go-plaza', ownerId?: number): void }>();
const store = useGameStore();
const repaintCarId = ref<number | null>(null);
const parkedCount = computed(() => store.myCars.filter((c) => c.status === 'PARKED').length);

const PAINT_PALETTE = [
  '#ef4444',
  '#f97316',
  '#facc15',
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#f8fafc',
  '#334155',
];

function getEngineUpgradeCost(car: UserCarItem) {
  return Math.max(200, Math.floor(car.template.price * 0.35 * (car.engineLevel || 1)));
}

async function locateCar(ownerId: number) {
  await store.fetchLotDetail(ownerId);
  emit('go-plaza', ownerId);
}

async function applyPaint(carId: number, color: string) {
  repaintCarId.value = null;
  await store.repaintCar(carId, color);
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-xl font-bold text-white">我的私人车库 & 改装车间</h2>
        <p class="text-xs text-slate-400 mt-0.5">
          共拥有 {{ store.myCars.length }} 辆座驾（空闲 {{ store.idleCars.length }} 辆 · 停放中 {{ parkedCount }} 辆）
        </p>
      </div>
      <button
        v-if="parkedCount > 0"
        @click="store.pullOutAllCars()"
        class="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-500/20 transition"
      >
        💰 一键开走全部已停车辆 ({{ parkedCount }})
      </button>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      <div
        v-for="car in store.myCars"
        :key="car.id"
        class="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
      >
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="flex items-center gap-1.5">
              <span class="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-amber-300 border border-slate-700 font-medium">
                {{ car.template.tier }}
              </span>
              <span class="text-[11px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-bold">
                引擎 Lv.{{ car.engineLevel || 1 }}
              </span>
            </div>
            <h3 class="text-base font-bold text-white mt-2">{{ car.template.name }}</h3>
            <div
              :class="[
                'inline-block text-xs font-mono mt-1 px-2 py-0.5 rounded font-bold',
                car.isLuckyPlate
                  ? 'bg-gradient-to-r from-amber-300 to-yellow-500 text-slate-950 shadow shadow-amber-400/30'
                  : 'bg-blue-600/80 text-white',
              ]"
            >
              {{ car.isLuckyPlate ? '✨ ' : '' }}{{ car.plateNumber }}
            </div>
          </div>
          <CarSvg
            :code="car.template.code"
            :name="car.template.name"
            :tier="car.template.tier"
            :color="car.template.color"
            :accent-color="car.template.accentColor"
            :custom-color="car.customColor"
            :plate-number="car.plateNumber"
            :is-lucky-plate="car.isLuckyPlate"
            :engine-level="car.engineLevel"
            :income-per-min="car.effectiveIncomePerMin ?? car.template.incomePerMin"
            size="sm"
          />
        </div>

        <div class="text-xs text-slate-400 flex items-center justify-between bg-slate-950/60 rounded-xl px-3.5 py-2.5">
          <span>当前收益速率</span>
          <strong class="text-amber-300">
            {{ car.effectiveIncomePerMin ?? car.template.incomePerMin }} 金币 / 分钟
            <span v-if="(car.engineLevel || 1) > 1" class="text-[10px] text-emerald-400 ml-1">
              (+{{ ((car.engineLevel || 1) - 1) * 15 }}%)
            </span>
          </strong>
        </div>

        <!-- 改装操作区：引擎升级 / 喷漆 / 摇靓号 -->
        <div class="grid grid-cols-3 gap-1.5">
          <button
            v-if="(car.engineLevel || 1) < 5"
            @click="store.upgradeCarEngine(car.id)"
            class="py-1.5 px-2 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-500/30 text-indigo-200 text-[11px] font-semibold transition"
            :title="`升级引擎 +15% 永久收益`"
          >
            🔧 改装 ({{ getEngineUpgradeCost(car) }})
          </button>
          <span
            v-else
            class="py-1.5 px-2 rounded-lg bg-slate-800/80 text-amber-300 text-[11px] font-semibold text-center"
          >
            🔧 满级
          </span>

          <button
            @click="repaintCarId = repaintCarId === car.id ? null : car.id"
            class="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold transition"
          >
            🎨 喷漆 (80)
          </button>

          <button
            @click="store.rollCarPlate(car.id)"
            class="py-1.5 px-2 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/30 text-amber-300 text-[11px] font-semibold transition"
            title="28% 概率摇出稀有金色连号车牌"
          >
            🎲 摇号 (120)
          </button>
        </div>

        <!-- 喷漆调色盘 -->
        <div
          v-if="repaintCarId === car.id"
          class="p-2.5 rounded-xl bg-slate-950 border border-slate-700 flex items-center justify-between gap-1.5 flex-wrap"
        >
          <button
            v-for="hex in PAINT_PALETTE"
            :key="hex"
            @click="applyPaint(car.id, hex)"
            class="w-6 h-6 rounded-full border-2 border-white/25 hover:scale-110 transition"
            :style="{ backgroundColor: hex }"
            :title="`花费 80 金币喷涂此颜色`"
          ></button>
        </div>

        <div v-if="car.status === 'PARKED' && car.parkedSpot" class="space-y-3">
          <div class="text-xs bg-emerald-500/10 border border-emerald-500/25 rounded-xl p-3">
            <div class="text-slate-300">
              停在 <strong>{{ resolveAvatar(car.parkedSpot.lotOwner.avatar) }} {{ car.parkedSpot.lotOwner.nickname }}</strong> 的 P-{{ car.parkedSpot.spotIndex }} 车位
            </div>
            <div class="flex items-center justify-between mt-1.5">
              <span class="text-slate-400">
                已停 {{ store.calcLiveEarnings(car.parkedSpot.parkedAt, car.effectiveIncomePerMin ?? car.template.incomePerMin, car.template.maxHours, car.earningsInfo?.multiplier ?? 1).elapsedText }}
              </span>
              <span class="text-emerald-400 font-bold text-sm flex items-center gap-1">
                +{{ store.calcLiveEarnings(car.parkedSpot.parkedAt, car.effectiveIncomePerMin ?? car.template.incomePerMin, car.template.maxHours, car.earningsInfo?.multiplier ?? 1).earnings }} 金币
                <span v-if="car.parkedSpot.isFriendLot" class="text-[10px] px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                  +20%
                </span>
              </span>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <button
              @click="locateCar(car.parkedSpot.lotOwner.id)"
              class="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition"
            >
              前往查看
            </button>
            <button
              @click="store.pullOutCar(car.id)"
              class="py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950 transition"
            >
              开走收钱
            </button>
          </div>
        </div>

        <div v-else class="flex items-center justify-between pt-1">
          <span class="text-xs text-slate-400">状态：空闲待命</span>
          <button
            @click="emit('go-plaza')"
            class="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold transition"
          >
            去抢车位 &rarr;
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
