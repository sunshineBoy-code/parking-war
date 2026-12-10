export interface AppThemeConfig {
  key: 'classic' | 'cbd' | 'cyber' | 'luxury';
  label: string;
  pageBg: string;
  headerClass: string;
  ambientGlow: string;
  lotContainer: string;
  spotEmptyBorder: string;
  spotOccupiedBorder: string;
}

const THEMES: Record<string, AppThemeConfig> = {
  classic: {
    key: 'classic',
    label: '经典社区',
    pageBg: 'bg-slate-950',
    headerClass: 'bg-slate-900/90 border-slate-800',
    ambientGlow: 'from-amber-500/10 via-transparent to-transparent',
    lotContainer: 'bg-asphalt-900 border-slate-800',
    spotEmptyBorder: 'bg-slate-900/35 border-amber-400/40 hover:border-amber-400 hover:bg-amber-400/5',
    spotOccupiedBorder: 'bg-slate-900/75 border-slate-600/80',
  },
  cbd: {
    key: 'cbd',
    label: 'CBD 地库',
    pageBg: 'bg-gradient-to-br from-slate-950 via-sky-950/70 to-slate-950',
    headerClass: 'bg-sky-950/80 border-sky-500/35 shadow-lg shadow-sky-500/10',
    ambientGlow: 'from-sky-400/20 via-cyan-500/10 to-transparent',
    lotContainer: 'bg-gradient-to-br from-sky-950 via-slate-900 to-slate-950 border-sky-400/45',
    spotEmptyBorder: 'bg-sky-950/35 border-sky-400/45 hover:border-sky-300 hover:bg-sky-400/10',
    spotOccupiedBorder: 'bg-slate-900/80 border-sky-500/40',
  },
  cyber: {
    key: 'cyber',
    label: '赛博霓虹',
    pageBg: 'bg-gradient-to-br from-slate-950 via-fuchsia-950/55 to-purple-950/70',
    headerClass: 'bg-purple-950/80 border-fuchsia-500/45 shadow-lg shadow-fuchsia-500/15',
    ambientGlow: 'from-fuchsia-500/25 via-purple-500/15 to-transparent',
    lotContainer: 'bg-gradient-to-br from-fuchsia-950/90 via-purple-950/80 to-slate-950 border-fuchsia-400/55',
    spotEmptyBorder: 'bg-fuchsia-950/30 border-fuchsia-400/50 hover:border-fuchsia-300 hover:bg-fuchsia-400/10',
    spotOccupiedBorder: 'bg-slate-950/80 border-fuchsia-500/40',
  },
  luxury: {
    key: 'luxury',
    label: '迪拜金殿',
    pageBg: 'bg-gradient-to-br from-neutral-950 via-amber-950/45 to-stone-950',
    headerClass: 'bg-stone-950/85 border-amber-400/45 shadow-lg shadow-amber-500/15',
    ambientGlow: 'from-amber-400/25 via-yellow-500/10 to-transparent',
    lotContainer: 'bg-gradient-to-br from-amber-950/80 via-stone-900 to-neutral-950 border-amber-300/55',
    spotEmptyBorder: 'bg-amber-950/25 border-amber-300/55 hover:border-amber-200 hover:bg-amber-400/10',
    spotOccupiedBorder: 'bg-stone-950/80 border-amber-400/40',
  },
};

export function getAppTheme(themeKey?: string | null): AppThemeConfig {
  return THEMES[themeKey || 'classic'] || THEMES.classic;
}
