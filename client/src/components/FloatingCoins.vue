<script setup lang="ts">
import { useGameStore } from '../stores/game';

const store = useGameStore();
</script>

<template>
  <div class="pointer-events-none fixed inset-0 z-50 overflow-hidden flex items-start justify-center pt-20">
    <TransitionGroup name="coin-float" tag="div" class="relative w-full max-w-md flex flex-col items-center">
      <div
        v-for="item in store.floatingCoins"
        :key="item.id"
        class="mb-2 px-4 py-1.5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-lg shadow-2xl shadow-amber-400/40 border-2 border-amber-200 flex items-center gap-1.5"
      >
        <span>🪙</span>
        <span>+{{ item.amount }}</span>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.coin-float-enter-active {
  transition: all 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
.coin-float-leave-active {
  transition: all 0.9s ease-out;
}
.coin-float-enter-from {
  opacity: 0;
  transform: translateY(24px) scale(0.75);
}
.coin-float-leave-to {
  opacity: 0;
  transform: translateY(-60px) scale(1.15);
}
</style>
