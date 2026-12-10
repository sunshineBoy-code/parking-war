<script setup lang="ts">
import { ref, computed } from 'vue';
import { useGameStore } from '../stores/game';
import { resolveAvatar } from '../utils/avatar';
import { getAppTheme } from '../utils/theme';
import CarSvg from './CarSvg.vue';
import type { SpotDetail } from '../types/game';

const store = useGameStore();
const pickingSpot = ref<SpotDetail | null>(null);
const filterMode = ref<'all' | 'friends'>('all');

const filteredLots = computed(() => {
  if (filterMode.value === 'friends') {
    return store.lots.filter((l) => l.isFriend || l.isSelf);
  }
  return store.lots;
});

const isViewingSelfLot = computed(
  () => store.activeLot && store.user && store.activeLot.owner.id === store.user.id,
);

const lotTheme = computed(() => getAppTheme(store.activeLot?.owner.lotTheme));
const lotThemeClass = computed(() => lotTheme.value.lotContainer);

function openParkModal(spot: SpotDetail) {
  if (isViewingSelfLot.value) {
    store.pushToast('自家车位不能自己停，去邻居家抢车位才能赚金币！', 'info');
    return;
  }
  if (store.idleCars.length === 0) {
    store.pushToast('你目前没有空闲车辆！先去车库开走一辆，或去 4S 店买新车。', 'info');
    return;
  }
  pickingSpot.value = spot;
}

async function confirmPark(carId: number) {
  if (!pickingSpot.value) return;
  const spotId = pickingSpot.value.id;
  pickingSpot.value = null;
  await store.parkCar(carId, spotId);
}
</script>

<template>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
    <!-- 左侧：社区邻居列表 -->
    <aside class="lg:col-span-4 xl:col-span-3 space-y-3">
      <div class="flex items-center justify-between px-1">
        <h2 class="text-sm font-bold uppercase tracking-wider text-slate-400">社区停车场列表</h2>
        <div class="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800 text-[11px]">
          <button
            @click="filterMode = 'all'"
            :class="[
              'px-2 py-0.5 rounded-md font-medium transition',
              filterMode === 'all' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white',
            ]"
          >
            全部 ({{ store.lots.length }})
          </button>
          <button
            @click="filterMode = 'friends'"
            :class="[
              'px-2 py-0.5 rounded-md font-medium transition',
              filterMode === 'friends' ? 'bg-emerald-400 text-slate-950' : 'text-slate-400 hover:text-white',
            ]"
          >
            好友 ({{ store.friends.length }})
          </button>
        </div>
      </div>

      <div class="space-y-2 max-h-[600px] overflow-y-auto pr-1">
        <button
          v-for="lot in filteredLots"
          :key="lot.ownerId"
          @click="store.fetchLotDetail(lot.ownerId)"
          :class="[
            'w-full text-left p-3.5 rounded-xl border transition flex items-center justify-between gap-3',
            store.activeLot?.owner.id === lot.ownerId
              ? 'bg-amber-400/15 border-amber-400/70 shadow-lg shadow-amber-500/5'
              : 'bg-slate-900/80 border-slate-800 hover:border-slate-600',
          ]"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-xl shrink-0">
              {{ resolveAvatar(lot.avatar) }}
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="font-semibold text-white truncate">{{ lot.nickname }}</span>
                <span
                  v-if="lot.isSelf"
                  class="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/25 text-indigo-300 font-medium"
                >
                  我家
                </span>
                <span
                  v-else-if="lot.isFriend"
                  class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-medium"
                >
                  好友 +20%
                </span>
                <span
                  v-else-if="lot.isNpc"
                  class="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 font-medium"
                >
                  NPC
                </span>
              </div>
              <div class="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                <span>空位: <strong :class="lot.emptySpots > 0 ? 'text-emerald-400' : 'text-rose-400'">{{ lot.emptySpots }}/{{ lot.totalSpots }}</strong></span>
                <span v-if="lot.myParkedCount > 0" class="text-amber-300">· 我停了{{ lot.myParkedCount }}辆</span>
              </div>
            </div>
          </div>
        </button>
      </div>
    </aside>

    <!-- 右侧：当前停车场沥青车位视图 -->
    <section class="lg:col-span-8 xl:col-span-9">
      <div v-if="store.activeLot" :class="['border rounded-2xl overflow-hidden shadow-xl transition-colors', lotThemeClass]">
        <!-- 停车场顶栏 -->
        <div class="px-6 py-4 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <span class="text-3xl">{{ resolveAvatar(store.activeLot.owner.avatar) }}</span>
            <div>
              <h2 class="text-lg font-bold text-white flex items-center gap-2">
                {{ store.activeLot.owner.nickname }} 的停车场
                <span v-if="isViewingSelfLot" class="text-xs px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  我的地盘 · 可给私家位贴条
                </span>
                <span v-else-if="store.activeLot.owner.isFriend" class="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  🤝 好友车场 · 收益 +20%
                </span>
              </h2>
              <p class="text-xs text-slate-400">
                1号位为社区免费车位（不可贴条），2~4号为私家车位（被车位主人发现可贴罚单）
              </p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button
              v-if="!isViewingSelfLot && !store.activeLot.owner.isFriend"
              @click="store.sendFriendRequest(store.activeLot.owner.id)"
              class="px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-xs font-semibold text-white transition"
            >
              + 加为好友 (+20%收益)
            </button>
            <button
              @click="store.fetchLotDetail(store.activeLot.owner.id)"
              class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700 transition"
            >
              刷新车位
            </button>
          </div>
        </div>

        <!-- 4个车位网格 -->
        <div class="p-6 parking-bay grid grid-cols-1 md:grid-cols-2 gap-5">
          <div
            v-for="spot in store.activeLot.spots"
            :key="spot.id"
            :class="[
              'relative rounded-xl border-2 border-dashed p-5 min-h-[210px] flex flex-col justify-between transition',
              spot.occupied ? lotTheme.spotOccupiedBorder : lotTheme.spotEmptyBorder,
            ]"
          >
            <!-- 车位编号角标 -->
            <div class="flex items-center justify-between mb-3">
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded bg-slate-800 text-xs font-mono font-bold text-amber-300 border border-slate-700">
                  P-{{ spot.spotIndex }}
                </span>
                <span
                  :class="[
                    'text-xs px-2 py-0.5 rounded font-medium',
                    spot.isFreeSpot
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-300 border border-rose-500/30',
                  ]"
                >
                  {{ spot.isFreeSpot ? '免费车位（免贴条）' : '私家车位' }}
                </span>
              </div>
              <span
                v-if="spot.occupied && spot.car"
                :class="[
                  'text-xs font-mono px-2 py-0.5 rounded font-semibold shadow',
                  spot.car.isLuckyPlate
                    ? 'bg-gradient-to-r from-amber-300 to-yellow-500 text-slate-950'
                    : 'bg-blue-600 text-white',
                ]"
              >
                {{ spot.car.isLuckyPlate ? '✨ ' : '' }}{{ spot.car.plateNumber }}
              </span>
            </div>

            <!-- 已占用状态 -->
            <template v-if="spot.occupied && spot.car">
              <div class="flex items-center gap-4 my-1">
                <CarSvg
                  :code="spot.car.template.code"
                  :name="spot.car.template.name"
                  :tier="spot.car.template.tier"
                  :color="spot.car.template.color"
                  :accent-color="spot.car.template.accentColor"
                  :custom-color="spot.car.customColor"
                  :plate-number="spot.car.plateNumber"
                  :is-lucky-plate="spot.car.isLuckyPlate"
                  :engine-level="spot.car.engineLevel"
                  :income-per-min="spot.car.effectiveIncomePerMin ?? spot.car.template.incomePerMin"
                />
                <div class="min-w-0 flex-1">
                  <div class="font-bold text-white truncate flex items-center gap-1.5">
                    <span>{{ spot.car.template.name }}</span>
                    <span
                      v-if="(spot.car.engineLevel || 1) > 1"
                      class="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/25 text-indigo-300"
                    >
                      Lv.{{ spot.car.engineLevel }}
                    </span>
                  </div>
                  <div class="text-xs text-slate-400 mt-0.5">
                    车主：{{ resolveAvatar(spot.car.owner.avatar) }} {{ spot.car.owner.nickname }}
                  </div>
                  <div class="text-xs text-amber-300 mt-1 font-medium">
                    速率：{{ spot.car.effectiveIncomePerMin ?? spot.car.template.incomePerMin }} 金币/分钟
                  </div>
                </div>
              </div>

              <div class="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                <div class="text-xs">
                  <div class="text-slate-400">
                    已停 {{ store.calcLiveEarnings(spot.parkedAt, spot.car.effectiveIncomePerMin ?? spot.car.template.incomePerMin, spot.car.template.maxHours, spot.earningsInfo?.multiplier ?? 1).elapsedText }}
                  </div>
                  <div class="text-emerald-400 font-bold text-sm mt-0.5 flex items-center gap-1.5">
                    +{{ store.calcLiveEarnings(spot.parkedAt, spot.car.effectiveIncomePerMin ?? spot.car.template.incomePerMin, spot.car.template.maxHours, spot.earningsInfo?.multiplier ?? 1).earnings }} 金币
                    <span
                      v-if="(spot.earningsInfo?.multiplier ?? 1) > 1"
                      class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-medium"
                    >
                      好友+20%
                    </span>
                  </div>
                </div>

                <!-- 自己停在这里的车：开走收钱 -->
                <button
                  v-if="store.user && spot.car.owner.id === store.user.id"
                  @click="store.pullOutCar(spot.car.id)"
                  class="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
                >
                  开走并收钱
                </button>

                <!-- 停在自己私家车位上的别人的车：贴条罚款 -->
                <button
                  v-else-if="isViewingSelfLot && !spot.isFreeSpot"
                  @click="store.ticketSpot(spot.id)"
                  class="px-3.5 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs transition"
                >
                  🚨 贴条拖走
                </button>

                <span v-else class="text-xs text-slate-500">停放中...</span>
              </div>
            </template>

            <!-- 空车位状态 -->
            <template v-else>
              <div class="flex-1 flex flex-col items-center justify-center py-4 text-center">
                <div class="text-3xl opacity-30 mb-2">🅿️</div>
                <p class="text-xs text-slate-400 mb-3">
                  {{ isViewingSelfLot ? '空置中，等待邻居来停放' : '黄金空车位，快把爱车停进来赚钱！' }}
                </p>
                <button
                  v-if="!isViewingSelfLot"
                  @click="openParkModal(spot)"
                  class="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs transition shadow-lg shadow-amber-500/20"
                >
                  🚗 抢占此车位
                </button>
              </div>
            </template>
          </div>
        </div>
      </div>
    </section>

    <!-- 选车弹窗 -->
    <div
      v-if="pickingSpot"
      class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      @click.self="pickingSpot = null"
    >
      <div class="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-6 shadow-2xl">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-bold text-white">选择要停入 P-{{ pickingSpot.spotIndex }} 的车辆</h3>
          <button @click="pickingSpot = null" class="text-slate-400 hover:text-white text-xl leading-none">&times;</button>
        </div>

        <div class="space-y-2.5 max-h-80 overflow-y-auto">
          <button
            v-for="car in store.idleCars"
            :key="car.id"
            @click="confirmPark(car.id)"
            class="w-full p-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 hover:border-amber-400 transition flex items-center justify-between gap-3 text-left"
          >
            <div class="flex items-center gap-3">
              <CarSvg
                :code="car.template.code"
                :name="car.template.name"
                :color="car.template.color"
                :accent-color="car.template.accentColor"
                :custom-color="car.customColor"
                :clickable="false"
                size="sm"
              />
              <div>
                <div class="font-bold text-white text-sm">{{ car.template.name }}</div>
                <div class="text-xs text-slate-400 mt-0.5">{{ car.plateNumber }}</div>
              </div>
            </div>
            <div class="text-right">
              <div class="text-xs font-bold text-amber-300">{{ car.effectiveIncomePerMin ?? car.template.incomePerMin }} 金币/分</div>
              <div class="text-[11px] text-emerald-400 mt-0.5">点击停入 &rarr;</div>
            </div>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
