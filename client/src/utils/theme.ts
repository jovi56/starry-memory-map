import { useEffect, useState } from 'react';

export type ThemeKey = 'starry' | 'aurora' | 'sakura' | 'parchment' | 'daylight';
export type ThemeMode = 'dark' | 'light';
export type CanvasEffectType = 'stars' | 'aurora' | 'petals' | 'dust' | 'bokeh';

export interface ThemeOption {
  key: ThemeKey;
  label: string;
  shortLabel: string;
  desc: string;
  mode: ThemeMode;
  tag: string;
  themeColor: string;
  mapStyleLabel: string;
  mapStyleDesc: string;
  vignette: string;
  preview: {
    bg: string;
    surface: string;
    accent: string;
    accent2: string;
    text: string;
    mapBg: string;
  };
  canvas: {
    effect: CanvasEffectType;
    nebula1: string;
    nebula2: string;
    particles: string[];
    streakColor: string;
  };
}

export const THEME_STORAGE_KEY = 'starry_app_theme';
const THEME_EVENT_NAME = 'starry-theme-change';

export const THEME_OPTIONS: ThemeOption[] = [
  {
    key: 'starry',
    label: '星夜蓝黑',
    shortLabel: '星夜',
    desc: '深邃天文台午夜蓝黑 · 冰蓝星轨与琥珀星光',
    mode: 'dark',
    tag: '经典默认',
    themeColor: '#040814',
    mapStyleLabel: '星夜蓝图',
    mapStyleDesc: '跟随主题 · 星空深蓝街道',
    vignette: 'radial-gradient(circle at 50% 50%, transparent 58%, rgba(3, 7, 18, 0.52) 100%)',
    preview: {
      bg: 'linear-gradient(135deg, #0d1d42 0%, #050b1c 60%, #030612 100%)',
      surface: 'rgba(10, 20, 44, 0.92)',
      accent: '#60c5ff',
      accent2: '#f5c563',
      text: '#f1f5f9',
      mapBg: '#07142e',
    },
    canvas: {
      effect: 'stars',
      nebula1: 'rgba(37, 99, 235, 0.14)',
      nebula2: 'rgba(99, 102, 241, 0.12)',
      particles: ['#e0f2fe', '#bae6fd', '#c7d2fe', '#fef3c7', '#93c5fd'],
      streakColor: '186, 230, 253',
    },
  },
  {
    key: 'aurora',
    label: '极光秘境',
    shortLabel: '极光',
    desc: '北欧极夜翡翠青墨 · 流动极光幕与星辉薄荷',
    mode: 'dark',
    tag: '氛围暗色',
    themeColor: '#041316',
    mapStyleLabel: '极光夜图',
    mapStyleDesc: '跟随主题 · 翡翠极夜路网',
    vignette: 'radial-gradient(circle at 50% 50%, transparent 56%, rgba(3, 18, 20, 0.54) 100%)',
    preview: {
      bg: 'linear-gradient(135deg, #0b3335 0%, #061b20 55%, #091326 100%)',
      surface: 'rgba(6, 26, 30, 0.92)',
      accent: '#34d399',
      accent2: '#a78bfa',
      text: '#ecfdf5',
      mapBg: '#062024',
    },
    canvas: {
      effect: 'aurora',
      nebula1: 'rgba(16, 185, 129, 0.17)',
      nebula2: 'rgba(139, 92, 246, 0.14)',
      particles: ['#a7f3d0', '#6ee7b7', '#99f6e4', '#ddd6fe', '#fef3c7'],
      streakColor: '110, 231, 183',
    },
  },
  {
    key: 'sakura',
    label: '暮色樱岚',
    shortLabel: '樱岚',
    desc: '黄昏霞紫浪漫樱粉 · 飘落花瓣与暖金星尘',
    mode: 'dark',
    tag: '浪漫暗色',
    themeColor: '#160a1e',
    mapStyleLabel: '樱岚暮图',
    mapStyleDesc: '跟随主题 · 霞紫暮色街区',
    vignette: 'radial-gradient(circle at 50% 50%, transparent 56%, rgba(22, 9, 30, 0.5) 100%)',
    preview: {
      bg: 'linear-gradient(135deg, #35163f 0%, #1d0d29 58%, #110718 100%)',
      surface: 'rgba(32, 14, 44, 0.92)',
      accent: '#f472b6',
      accent2: '#fdba74',
      text: '#fdf2f8',
      mapBg: '#220f2e',
    },
    canvas: {
      effect: 'petals',
      nebula1: 'rgba(236, 72, 153, 0.16)',
      nebula2: 'rgba(251, 146, 60, 0.11)',
      particles: ['#fbcfe8', '#f9a8d4', '#fed7aa', '#fde68a', '#f5d0fe'],
      streakColor: '249, 168, 212',
    },
  },
  {
    key: 'parchment',
    label: '复古航海',
    shortLabel: '复古',
    desc: '暖色羊皮卷古地图 · 焦糖棕墨与复古铜金指南针',
    mode: 'light',
    tag: '文艺浅色',
    themeColor: '#f5ede0',
    mapStyleLabel: '羊皮古图',
    mapStyleDesc: '跟随主题 · 暖调复古舆图',
    vignette: 'radial-gradient(circle at 50% 50%, transparent 62%, rgba(120, 86, 48, 0.24) 100%)',
    preview: {
      bg: 'linear-gradient(135deg, #fbf6ec 0%, #efe3ce 62%, #e4d3b6 100%)',
      surface: 'rgba(253, 248, 238, 0.94)',
      accent: '#b45309',
      accent2: '#0f766e',
      text: '#2c1e12',
      mapBg: '#e9dcc6',
    },
    canvas: {
      effect: 'dust',
      nebula1: 'rgba(217, 119, 6, 0.11)',
      nebula2: 'rgba(15, 118, 110, 0.08)',
      particles: ['#d97706', '#b45309', '#92400e', '#ca8a04', '#0f766e'],
      streakColor: '180, 83, 9',
    },
  },
  {
    key: 'daylight',
    label: '晴空晨光',
    shortLabel: '晴空',
    desc: '清透极简白蓝日间 · 柔和云影与清爽社交阅读体验',
    mode: 'light',
    tag: '清爽浅色',
    themeColor: '#f1f6fc',
    mapStyleLabel: '晴空街图',
    mapStyleDesc: '跟随主题 · 明亮日间高清图',
    vignette: 'radial-gradient(circle at 50% 50%, transparent 68%, rgba(14, 116, 144, 0.08) 100%)',
    preview: {
      bg: 'linear-gradient(135deg, #ffffff 0%, #eef5fd 58%, #dceafa 100%)',
      surface: 'rgba(255, 255, 255, 0.94)',
      accent: '#0284c7',
      accent2: '#f59e0b',
      text: '#0f172a',
      mapBg: '#e8f1fb',
    },
    canvas: {
      effect: 'bokeh',
      nebula1: 'rgba(56, 189, 248, 0.12)',
      nebula2: 'rgba(251, 191, 36, 0.10)',
      particles: ['#38bdf8', '#7dd3fc', '#fbbf24', '#818cf8', '#93c5fd'],
      streakColor: '2, 132, 199',
    },
  },
];

const VALID_THEMES = new Set<ThemeKey>(THEME_OPTIONS.map((t) => t.key));

export function getThemeOption(key: ThemeKey): ThemeOption {
  return THEME_OPTIONS.find((t) => t.key === key) || THEME_OPTIONS[0];
}

export function getAppTheme(): ThemeKey {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemeKey | null;
    if (saved && VALID_THEMES.has(saved)) return saved;
  } catch {
    // ignore storage failures
  }
  return 'starry';
}

export function applyAppTheme(theme: ThemeKey) {
  if (typeof document === 'undefined') return;
  const opt = getThemeOption(theme);
  document.documentElement.dataset.theme = opt.key;
  document.documentElement.dataset.themeMode = opt.mode;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', opt.themeColor);
  }
}

export function setAppTheme(theme: ThemeKey) {
  const safe: ThemeKey = VALID_THEMES.has(theme) ? theme : 'starry';
  try {
    localStorage.setItem(THEME_STORAGE_KEY, safe);
  } catch {
    // ignore storage failures
  }
  applyAppTheme(safe);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<ThemeKey>(THEME_EVENT_NAME, { detail: safe }));
  }
}

export function initAppTheme(): ThemeKey {
  const current = getAppTheme();
  applyAppTheme(current);
  return current;
}

export function useAppTheme() {
  const [themeKey, setThemeKey] = useState<ThemeKey>(() => getAppTheme());

  useEffect(() => {
    const handleChange = (e: Event) => {
      const custom = e as CustomEvent<ThemeKey>;
      if (custom.detail && VALID_THEMES.has(custom.detail)) {
        setThemeKey(custom.detail);
      } else {
        setThemeKey(getAppTheme());
      }
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        const next = getAppTheme();
        applyAppTheme(next);
        setThemeKey(next);
      }
    };
    window.addEventListener(THEME_EVENT_NAME, handleChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(THEME_EVENT_NAME, handleChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const theme = getThemeOption(themeKey);

  return {
    themeKey,
    theme,
    isLight: theme.mode === 'light',
    setTheme: (next: ThemeKey) => {
      setAppTheme(next);
      setThemeKey(next);
    },
  };
}
