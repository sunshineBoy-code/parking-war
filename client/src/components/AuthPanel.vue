<script setup lang="ts">
import { ref } from 'vue';
import { useGameStore } from '../stores/game';
import { AVATAR_OPTIONS } from '../utils/avatar';

const store = useGameStore();
const mode = ref<'login' | 'register'>('register');
const username = ref('');
const password = ref('');
const nickname = ref('');
const avatar = ref('cool');

async function handleSubmit() {
  if (!username.value.trim() || !password.value.trim()) {
    store.pushToast('请填写账号和密码', 'error');
    return;
  }
  if (mode.value === 'login') {
    await store.login(username.value.trim(), password.value);
  } else {
    if (!nickname.value.trim()) {
      store.pushToast('请填写游戏昵称', 'error');
      return;
    }
    await store.register(username.value.trim(), password.value, nickname.value.trim(), avatar.value);
  }
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950">
    <div class="w-full max-w-md bg-slate-900/90 border border-slate-700/80 rounded-2xl shadow-2xl p-8 backdrop-blur">
      <div class="text-center mb-6">
        <div class="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-400/15 border border-amber-400/30 text-4xl mb-3">
          🅿️
        </div>
        <h1 class="text-2xl font-extrabold tracking-tight text-white">抢车位大作战</h1>
        <p class="text-sm text-slate-400 mt-1">经典社交挂机 · 抢位赚金币 · 贴条买豪车</p>
      </div>

      <div class="grid grid-cols-2 gap-2 p-1 bg-slate-800 rounded-xl mb-6">
        <button
          type="button"
          @click="mode = 'register'"
          :class="[
            'py-2 text-sm font-semibold rounded-lg transition',
            mode === 'register' ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-400 hover:text-white',
          ]"
        >
          新玩家注册
        </button>
        <button
          type="button"
          @click="mode = 'login'"
          :class="[
            'py-2 text-sm font-semibold rounded-lg transition',
            mode === 'login' ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-400 hover:text-white',
          ]"
        >
          已有账号登录
        </button>
      </div>

      <form @submit.prevent="handleSubmit" class="space-y-4">
        <div>
          <label class="block text-xs font-medium text-slate-400 mb-1.5">账号</label>
          <input
            v-model="username"
            type="text"
            placeholder="请输入账号（至少3位）"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
          />
        </div>

        <div>
          <label class="block text-xs font-medium text-slate-400 mb-1.5">密码</label>
          <input
            v-model="password"
            type="password"
            placeholder="请输入密码（至少4位）"
            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
          />
        </div>

        <template v-if="mode === 'register'">
          <div>
            <label class="block text-xs font-medium text-slate-400 mb-1.5">游戏昵称</label>
            <input
              v-model="nickname"
              type="text"
              placeholder="例如：秋名山老司机"
              class="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label class="block text-xs font-medium text-slate-400 mb-1.5">选择头像</label>
            <div class="grid grid-cols-8 gap-1.5">
              <button
                v-for="item in AVATAR_OPTIONS"
                :key="item.key"
                type="button"
                @click="avatar = item.key"
                :class="[
                  'h-10 rounded-lg text-xl flex items-center justify-center border transition',
                  avatar === item.key
                    ? 'bg-amber-400/20 border-amber-400 scale-105'
                    : 'bg-slate-800 border-slate-700 hover:border-slate-500',
                ]"
              >
                {{ item.emoji }}
              </button>
            </div>
          </div>
        </template>

        <button
          type="submit"
          :disabled="store.loading"
          class="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition disabled:opacity-50"
        >
          {{ store.loading ? '处理中...' : mode === 'register' ? '注册并领取新手豪礼（600金币+新车）' : '进入停车场' }}
        </button>
      </form>
    </div>
  </div>
</template>
