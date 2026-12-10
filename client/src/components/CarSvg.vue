<script setup lang="ts">
import { computed } from 'vue';
import { useGameStore } from '../stores/game';

const props = withDefaults(
  defineProps<{
    code?: string;
    name?: string;
    tier?: string;
    color: string;
    accentColor: string;
    customColor?: string | null;
    plateNumber?: string;
    isLuckyPlate?: boolean;
    engineLevel?: number;
    incomePerMin?: number;
    size?: 'sm' | 'md' | 'lg';
    clickable?: boolean;
  }>(),
  {
    clickable: true,
  },
);

const store = useGameStore();

const paintColor = computed(() => props.customColor || props.color);

const sizeClass = computed(() => {
  if (props.size === 'sm') return 'w-24 h-16';
  if (props.size === 'lg') return 'w-52 h-32';
  return 'w-36 h-24';
});

const glowStyle = computed(() => {
  if (!props.customColor) {
    return { borderColor: 'rgba(148, 163, 184, 0.22)' };
  }
  return {
    borderColor: props.customColor,
    boxShadow: `0 0 18px -3px ${props.customColor}88, inset 0 0 14px ${props.customColor}2a`,
  };
});

const shapeType = computed<'mini' | 'hatch' | 'sedan' | 'gt' | 'super'>(() => {
  switch (props.code) {
    case 'mini_box':
      return 'mini';
    case 'city_hatch':
      return 'hatch';
    case 'volt_sedan':
      return 'sedan';
    case 'frog_gt':
      return 'gt';
    case 'bull_v12':
    case 'prancing_hyper':
      return 'super';
    default:
      return 'sedan';
  }
});

function handleOpen3D(e: MouseEvent) {
  if (!props.clickable || !props.code) return;
  e.stopPropagation();
  store.openCar3D({
    code: props.code,
    name: props.name || props.code,
    tier: props.tier,
    color: props.color,
    accentColor: props.accentColor,
    customColor: props.customColor,
    plateNumber: props.plateNumber,
    isLuckyPlate: props.isLuckyPlate,
    engineLevel: props.engineLevel,
    incomePerMin: props.incomePerMin,
  });
}
</script>

<template>
  <!-- 100% 原创 2D 矢量展台卡片，点击进入 3D 车展展厅 -->
  <div
    @click="handleOpen3D"
    :class="[
      'relative overflow-hidden rounded-xl border bg-gradient-to-b from-slate-900 via-slate-950 to-black shrink-0 flex items-center justify-center p-2 group transition-all duration-300',
      sizeClass,
      clickable ? 'cursor-pointer hover:ring-2 hover:ring-amber-400/70' : '',
    ]"
    :style="glowStyle"
    :title="clickable ? '点击进入 3D 车展展厅' : undefined"
  >
    <!-- 展台地面微光 -->
    <div
      class="pointer-events-none absolute bottom-1.5 inset-x-4 h-3 rounded-full blur-md opacity-45"
      :style="{ backgroundColor: paintColor }"
    ></div>

    <!-- 原创 2D 侧面矢量车模（按 5 种车型轮廓区分） -->
    <svg
      viewBox="0 0 160 88"
      class="w-full h-full drop-shadow-xl group-hover:scale-105 transition-transform duration-300"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <!-- 底部阴影 -->
      <ellipse cx="80" cy="74" rx="64" ry="7" fill="rgba(0,0,0,0.65)" />

      <!-- 1. 迷你方盒子 (神菱宏光 MINI) -->
      <template v-if="shapeType === 'mini'">
        <path
          d="M32 62 L32 34 Q32 22 44 22 L106 22 Q116 22 122 36 L130 42 Q134 45 134 52 L134 62 Z"
          :fill="paintColor"
        />
        <path d="M44 27 L98 27 L111 40 L44 40 Z" fill="#0f172a" fill-opacity="0.88" />
        <rect x="74" y="27" width="4" height="13" :fill="paintColor" />
        <rect x="129" y="45" width="5" height="8" rx="2" fill="#fef08a" />
        <rect x="30" y="44" width="4" height="10" rx="1.5" fill="#f87171" />
      </template>

      <!-- 2. 动感两厢钢炮 (疾风小钢炮 GT) -->
      <template v-else-if="shapeType === 'hatch'">
        <path d="M22 30 L34 26 L36 32 L24 34 Z" fill="#0f172a" />
        <path
          d="M22 62 L24 44 L34 26 Q38 22 48 22 L92 22 Q102 22 114 38 L136 42 Q142 44 142 52 L142 62 Z"
          :fill="paintColor"
        />
        <path d="M42 27 L90 27 L107 40 L38 40 Z" fill="#0f172a" fill-opacity="0.88" />
        <rect x="68" y="27" width="4" height="13" :fill="paintColor" />
        <rect x="136" y="45" width="7" height="6" rx="2" fill="#fef08a" />
        <rect x="20" y="44" width="5" height="8" rx="1.5" fill="#f87171" />
      </template>

      <!-- 3. 流线智能电轿 (极电星驰 EV) -->
      <template v-else-if="shapeType === 'sedan'">
        <path
          d="M16 62 L18 48 Q22 38 40 36 L60 23 Q74 20 94 23 L116 37 L140 42 Q146 44 146 53 L146 62 Z"
          :fill="paintColor"
        />
        <path d="M46 37 L63 26 Q76 24 92 26 L110 38 Z" fill="#0f172a" fill-opacity="0.9" />
        <path d="M46 45 L132 45" stroke="rgba(255,255,255,0.28)" stroke-width="1.5" stroke-linecap="round" />
        <rect x="139" y="46" width="8" height="5" rx="2" fill="#e0f2fe" />
        <rect x="15" y="46" width="6" height="5" rx="1.5" fill="#f87171" />
      </template>

      <!-- 4. 赛道大尾翼跑车 (青蛙 991 赛道版) -->
      <template v-else-if="shapeType === 'gt'">
        <!-- 赛道大尾翼 -->
        <path d="M14 28 L34 25 L35 29 L15 32 Z" fill="#0f172a" />
        <rect x="22" y="30" width="3" height="11" fill="#0f172a" />
        <path
          d="M16 62 L18 46 Q24 38 44 37 L64 24 Q78 21 94 26 L116 39 L142 43 Q148 45 148 54 L148 62 Z"
          :fill="paintColor"
        />
        <path d="M48 38 L66 27 Q78 25 91 29 L109 39 Z" fill="#0f172a" fill-opacity="0.9" />
        <ellipse cx="141" cy="48" rx="4" ry="3" fill="#fef08a" />
        <rect x="15" y="47" width="8" height="4" rx="1.5" fill="#ef4444" />
      </template>

      <!-- 5. 低趴楔形超跑 / 旗舰神车 (蛮牛 V12 / 赤影旗舰) -->
      <template v-else>
        <!-- 低趴碳纤尾翼 -->
        <path d="M12 33 L32 30 L33 34 L13 36 Z" fill="#0f172a" />
        <rect x="22" y="34" width="3" height="8" fill="#0f172a" />
        <path
          d="M14 62 L16 47 L38 39 L64 26 L92 26 L120 40 L146 46 Q150 48 150 55 L150 62 Z"
          :fill="paintColor"
        />
        <path d="M48 40 L66 29 L90 29 L111 40 Z" fill="#0f172a" fill-opacity="0.92" />
        <!-- 侧进气口 -->
        <path d="M58 46 L76 46 L70 55 L54 55 Z" fill="#0f172a" fill-opacity="0.7" />
        <path d="M138 48 L149 51 L148 54 L137 51 Z" fill="#fef08a" />
        <rect x="13" y="48" width="9" height="4" rx="1.5" fill="#ef4444" />
      </template>

      <!-- 车身底部黑色碳纤侧裙 -->
      <rect x="24" y="60" width="112" height="4" rx="2" fill="#0f172a" />

      <!-- 前后轮毂 + 红色运动卡钳 -->
      <g>
        <circle cx="46" cy="63" r="12" fill="#0f172a" />
        <circle cx="46" cy="63" r="7.5" fill="#cbd5e1" />
        <circle cx="46" cy="63" r="4" fill="#334155" />
        <rect x="40" y="60" width="3" height="6" rx="1" fill="#ef4444" />
      </g>
      <g>
        <circle cx="118" cy="63" r="12" fill="#0f172a" />
        <circle cx="118" cy="63" r="7.5" fill="#cbd5e1" />
        <circle cx="118" cy="63" r="4" fill="#334155" />
        <rect x="112" y="60" width="3" height="6" rx="1" fill="#ef4444" />
      </g>
    </svg>

    <!-- 3D 赏车角标 -->
    <div
      v-if="clickable && code"
      class="pointer-events-none absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-black/75 backdrop-blur text-[10px] font-bold text-amber-300 border border-amber-400/40 opacity-85 group-hover:opacity-100 group-hover:bg-amber-400 group-hover:text-slate-950 transition"
    >
      3D
    </div>

    <!-- 自定义喷漆色彩标识条 -->
    <div
      v-if="customColor"
      class="pointer-events-none absolute bottom-0 inset-x-0 h-1"
      :style="{ backgroundColor: customColor }"
    ></div>
  </div>
</template>
