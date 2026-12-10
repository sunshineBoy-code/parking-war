export const AVATAR_OPTIONS = [
  { key: 'cool', emoji: '😎' },
  { key: 'racer', emoji: '🏎️' },
  { key: 'fox', emoji: '🦊' },
  { key: 'cat', emoji: '🐱' },
  { key: 'lion', emoji: '🦁' },
  { key: 'panda', emoji: '🐼' },
  { key: 'crown', emoji: '👑' },
  { key: 'rocket', emoji: '🚀' },
];

const AVATAR_MAP: Record<string, string> = {
  driver: '😎',
  cool: '😎',
  racer: '🏎️',
  fox: '🦊',
  cat: '🐱',
  lion: '🦁',
  panda: '🐼',
  crown: '👑',
  rocket: '🚀',
  uncle: '🧔',
  boss: '👩‍💼',
  guard: '👮',
};

export function resolveAvatar(avatar?: string | null): string {
  if (!avatar) return '😎';
  return AVATAR_MAP[avatar] || avatar;
}
