<script setup lang="ts">
import { useGameStore } from '../stores/game';
import CarSvg from './CarSvg.vue';

const store = useGameStore();
</script>

<template>
  <div class="space-y-4">
    <div>
      <h2 class="text-xl font-bold text-white">豪车 4S 专卖店</h2>
      <p class="text-xs text-slate-400 mt-0.5">更高级的座驾拥有更高的每分钟停车收益，支持同时多车停放赚双倍金币！</p>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      <div
        v-for="tpl in store.shopCars"
        :key="tpl.id"
        class="bg-slate-900 border border-slate-800 hover:border-slate-600 rounded-2xl p-5 flex flex-col justify-between gap-4 transition"
      >
        <div>
          <div class="flex items-center justify-between mb-3">
            <span class="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
              {{ tpl.brand }} · {{ tpl.tier }}
            </span>
            <span class="text-xs text-slate-500">上限 {{ tpl.maxHours }}h</span>
          </div>

          <div class="py-2 flex justify-center">
            <CarSvg
              :code="tpl.code"
              :name="tpl.name"
              :tier="tpl.tier"
              :color="tpl.color"
              :accent-color="tpl.accentColor"
              :income-per-min="tpl.incomePerMin"
              size="lg"
            />
          </div>

          <h3 class="text-base font-bold text-white text-center mt-1">{{ tpl.name }}</h3>
          <div class="text-center text-xs text-emerald-400 font-semibold mt-1">
            收益：{{ tpl.incomePerMin }} 金币 / 分钟
          </div>
        </div>

        <button
          @click="store.buyCar(tpl.id)"
          :disabled="!store.user || store.user.coins < tpl.price"
          :class="[
            'w-full py-2.5 rounded-xl font-bold text-xs transition',
            store.user && store.user.coins >= tpl.price
              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed',
          ]"
        >
          🪙 {{ tpl.price.toLocaleString() }} 金币购买
        </button>
      </div>
    </div>
  </div>
</template>
