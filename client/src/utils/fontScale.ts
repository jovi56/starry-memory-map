export type FontScaleKey = 'sm' | 'md' | 'lg' | 'xl';

export interface FontScaleOption {
  key: FontScaleKey;
  label: string;
  shortLabel: string;
  desc: string;
  samplePx: number;
}

export const FONT_SCALE_STORAGE_KEY = 'starry_font_scale';

export const FONT_SCALE_OPTIONS: FontScaleOption[] = [
  {
    key: 'sm',
    label: '紧凑小号',
    shortLabel: '小',
    desc: '一屏展示更多内容',
    samplePx: 14,
  },
  {
    key: 'md',
    label: '标准字号',
    shortLabel: '标准',
    desc: '社交软件默认舒适比例',
    samplePx: 16,
  },
  {
    key: 'lg',
    label: '舒适大号',
    shortLabel: '大',
    desc: '更清晰易读，减少视觉疲劳',
    samplePx: 18,
  },
  {
    key: 'xl',
    label: '特大关怀',
    shortLabel: '特大',
    desc: '大字版清晰阅读体验',
    samplePx: 20,
  },
];

const VALID_SCALES = new Set<FontScaleKey>(['sm', 'md', 'lg', 'xl']);

export function getFontScale(): FontScaleKey {
  try {
    const saved = localStorage.getItem(FONT_SCALE_STORAGE_KEY) as FontScaleKey | null;
    if (saved && VALID_SCALES.has(saved)) return saved;
  } catch {
    // ignore storage failures
  }
  return 'md';
}

export function applyFontScale(scale: FontScaleKey) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.fontScale = scale;
}

export function setFontScale(scale: FontScaleKey) {
  const safe: FontScaleKey = VALID_SCALES.has(scale) ? scale : 'md';
  try {
    localStorage.setItem(FONT_SCALE_STORAGE_KEY, safe);
  } catch {
    // ignore storage failures
  }
  applyFontScale(safe);
}

export function initFontScale(): FontScaleKey {
  const current = getFontScale();
  applyFontScale(current);
  return current;
}
