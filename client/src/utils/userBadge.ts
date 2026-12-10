import type { MarkerIconKey, MarkerVisibility } from '../types';

export interface MarkerIconPreset {
  key: MarkerIconKey;
  label: string;
  /** SVG inner elements on a 24x24 viewBox using currentColor */
  svgInner: string;
}

export interface MarkerColorPreset {
  hex: string;
  label: string;
}

export const MARKER_ICON_PRESETS: MarkerIconPreset[] = [
  {
    key: 'star4',
    label: '四角星芒',
    svgInner:
      '<path d="M12 2.2L14.55 9.45L21.8 12L14.55 14.55L12 21.8L9.45 14.55L2.2 12L9.45 9.45L12 2.2Z" fill="currentColor"/>',
  },
  {
    key: 'moon',
    label: '新月弧光',
    svgInner:
      '<path d="M19.2 14.6A7.6 7.6 0 0 1 9.4 4.8a7.8 7.8 0 1 0 9.8 9.8Z" fill="currentColor"/>',
  },
  {
    key: 'compass',
    label: '星盘罗盘',
    svgInner:
      '<circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="2"/><polygon points="12,5.4 14.3,12 12,18.6 9.7,12" fill="currentColor"/>',
  },
  {
    key: 'diamond',
    label: '星钻菱形',
    svgInner:
      '<polygon points="12,2.4 20.4,12 12,21.6 3.6,12" fill="currentColor"/><polygon points="12,6.8 16.4,12 12,17.2 7.6,12" fill="#060c1f" fill-opacity="0.32"/>',
  },
  {
    key: 'spark',
    label: '超新星花',
    svgInner:
      '<path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/>',
  },
  {
    key: 'orbit',
    label: '行星光环',
    svgInner:
      '<circle cx="12" cy="12" r="4.6" fill="currentColor"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(-24 12 12)" fill="none" stroke="currentColor" stroke-width="2"/>',
  },
  {
    key: 'crystal',
    label: '极光晶棱',
    svgInner:
      '<polygon points="12,2.2 19.5,7.2 17.2,18.5 12,21.8 6.8,18.5 4.5,7.2" fill="currentColor"/>',
  },
  {
    key: 'crown',
    label: '星辰皇冠',
    svgInner:
      '<path d="M3.5 18.2L5.2 7.4L9.8 11.4L12 5.4L14.2 11.4L18.8 7.4L20.5 18.2Z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>',
  },
  {
    key: 'star5',
    label: '五角恒星',
    svgInner:
      '<polygon points="12,2.4 14.9,8.5 21.6,9.4 16.7,14.1 17.9,20.8 12,17.6 6.1,20.8 7.3,14.1 2.4,9.4 9.1,8.5" fill="currentColor"/>',
  },
  {
    key: 'flame',
    label: '彗星焰心',
    svgInner:
      '<path d="M12.4 2.4C15.8 6.2 18.5 9.2 18.5 13.4a6.5 6.5 0 1 1-13 0c0-2.8 1.5-5.3 3.4-7.2-.2 2 .8 3.2 2 3.5-0.4-2.8 0.3-5.2 1.5-7.3Z" fill="currentColor"/>',
  },
  {
    key: 'heart',
    label: '星轨爱心',
    svgInner:
      '<path d="M12 20.6l-1.35-1.23C5.8 14.98 2.8 12.25 2.8 8.9A4.9 4.9 0 0 1 7.7 4c1.68 0 3.29.78 4.3 2.02A5.55 5.55 0 0 1 16.3 4a4.9 4.9 0 0 1 4.9 4.9c0 3.35-3 6.08-7.85 10.48L12 20.6Z" fill="currentColor"/>',
  },
  {
    key: 'feather',
    label: '星羽航标',
    svgInner:
      '<path d="M19.8 4.2C14.2 4.4 9.2 7.8 6.2 13.4L4.2 19.8l6.4-2c5.6-3 9-8 9.2-13.6Z" fill="currentColor"/>',
  },
];

export const MARKER_COLOR_PRESETS: MarkerColorPreset[] = [
  { hex: '#fbbf24', label: '星耀金' },
  { hex: '#f472b6', label: '樱云粉' },
  { hex: '#34d399', label: '极光青' },
  { hex: '#38bdf8', label: '冰川蓝' },
  { hex: '#a78bfa', label: '星云紫' },
  { hex: '#fb923c', label: '落日橙' },
  { hex: '#22d3ee', label: '彗星靛' },
  { hex: '#fb7185', label: '玫瑰红' },
  { hex: '#e879f9', label: '兰星洋红' },
  { hex: '#4ade80', label: '翠星绿' },
  { hex: '#818cf8', label: '脉冲靛蓝' },
  { hex: '#facc15', label: '恒星暖黄' },
];

const ICON_MAP = new Map<MarkerIconKey, MarkerIconPreset>(
  MARKER_ICON_PRESETS.map((item) => [item.key, item])
);

export function getDefaultUserBadge(uidOrId: string | number | undefined | null): {
  markerIcon: MarkerIconKey;
  markerColor: string;
} {
  const raw = String(uidOrId ?? '100001');
  let n = 0;
  if (/^\d+$/.test(raw)) {
    const num = Number(raw);
    n = num >= 100001 ? num - 100001 : num;
  } else {
    for (let i = 0; i < raw.length; i++) {
      n = (n * 31 + raw.charCodeAt(i)) >>> 0;
    }
  }
  const iconIdx =
    ((n % MARKER_ICON_PRESETS.length) + MARKER_ICON_PRESETS.length) % MARKER_ICON_PRESETS.length;
  const cycle = Math.floor(n / MARKER_ICON_PRESETS.length);
  const colorIdx =
    (((n + cycle * 5) % MARKER_COLOR_PRESETS.length) + MARKER_COLOR_PRESETS.length) %
    MARKER_COLOR_PRESETS.length;
  return {
    markerIcon: MARKER_ICON_PRESETS[iconIdx].key,
    markerColor: MARKER_COLOR_PRESETS[colorIdx].hex,
  };
}

export function resolveUserBadge(userLike?: {
  id?: number;
  uid?: string;
  markerIcon?: string;
  markerColor?: string;
} | null): {
  markerIcon: MarkerIconKey;
  markerColor: string;
  iconLabel: string;
} {
  const fallback = getDefaultUserBadge(userLike?.uid ?? userLike?.id ?? '100001');
  const iconKey = (
    userLike?.markerIcon && ICON_MAP.has(userLike.markerIcon as MarkerIconKey)
      ? userLike.markerIcon
      : fallback.markerIcon
  ) as MarkerIconKey;
  const color =
    userLike?.markerColor && /^#[0-9a-fA-F]{6}$/.test(userLike.markerColor)
      ? userLike.markerColor
      : fallback.markerColor;
  return {
    markerIcon: iconKey,
    markerColor: color,
    iconLabel: ICON_MAP.get(iconKey)?.label || '星芒',
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(251, 191, 36, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function buildMarkerIconSvgString(
  iconKey: MarkerIconKey,
  color: string,
  size = 13
): string {
  const preset = ICON_MAP.get(iconKey) || MARKER_ICON_PRESETS[0];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" style="color:${color};display:block;flex-shrink:0;" aria-hidden="true">${preset.svgInner}</svg>`;
}

export const MARKER_VISIBILITY_META: Record<
  MarkerVisibility,
  { label: string; shortLabel: string; desc: string }
> = {
  public: {
    label: '所有人可见',
    shortLabel: '公开',
    desc: '所有能进入该世界的人均可看到此星标',
  },
  friends: {
    label: '仅好友可见',
    shortLabel: '仅好友',
    desc: '只有与你互为好友的用户可看到此星标',
  },
  selected_friends: {
    label: '部分好友可见',
    shortLabel: '部分好友',
    desc: '仅你勾选的指定好友可以看到此星标',
  },
  exclude_friends: {
    label: '不让谁看',
    shortLabel: '已屏蔽部分人',
    desc: '除被你勾选屏蔽的好友外，其余可进入世界的人可见',
  },
  private: {
    label: '仅自己可见',
    shortLabel: '仅自己',
    desc: '只有你自己能在地图上看到此星标',
  },
};
