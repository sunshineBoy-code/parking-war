export type SoundEffect = 'coin' | 'park' | 'ticket' | 'upgrade' | 'notify';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.12,
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
  gain.gain.setValueAtTime(volume, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration);
}

export function playGameSound(effect: SoundEffect, enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  switch (effect) {
    case 'coin':
      playTone(ctx, 987.77, 0, 0.1, 'triangle', 0.14);
      playTone(ctx, 1318.51, 0.08, 0.22, 'triangle', 0.14);
      break;
    case 'park':
      playTone(ctx, 330, 0, 0.09, 'sine', 0.12);
      playTone(ctx, 440, 0.09, 0.14, 'sine', 0.12);
      break;
    case 'ticket':
      playTone(ctx, 780, 0, 0.12, 'sawtooth', 0.08);
      playTone(ctx, 560, 0.12, 0.12, 'sawtooth', 0.08);
      playTone(ctx, 780, 0.24, 0.14, 'sawtooth', 0.08);
      break;
    case 'upgrade':
      playTone(ctx, 523.25, 0, 0.1, 'triangle', 0.13);
      playTone(ctx, 659.25, 0.09, 0.1, 'triangle', 0.13);
      playTone(ctx, 783.99, 0.18, 0.1, 'triangle', 0.13);
      playTone(ctx, 1046.5, 0.27, 0.25, 'triangle', 0.15);
      break;
    case 'notify':
      playTone(ctx, 660, 0, 0.1, 'sine', 0.1);
      playTone(ctx, 880, 0.1, 0.16, 'sine', 0.1);
      break;
  }
}
