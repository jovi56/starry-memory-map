import type { Marker, WorldTemplateKey } from '../types';

export interface WorldTemplateConfig {
  key: WorldTemplateKey;
  icon: string;
  label: string;
  shortTag: string;
  defaultName: string;
  defaultDesc: string;
  bannerPrompt: string;
  relayHeadline: string;
  relayCta: string;
  accent: string;
}

export const WORLD_TEMPLATES: WorldTemplateConfig[] = [
  {
    key: 'graduation',
    icon: '🎓',
    label: '我们散落在天涯的哪里',
    shortTag: '老友/同学接力',
    defaultName: '我们散落在天涯的哪里',
    defaultDesc: '每人点亮现在所在的城市与街道，写一句近况，看看大家散落在世界的哪一片星空。',
    bannerPrompt: '🎓 毕业/老友接力：点亮你现在所在的城市街道，留一句近况吧！',
    relayHeadline: '多年以后，我们散落在世界的这些星空下',
    relayCta: '还差你的坐标！扫码点亮你现在所在的城市',
    accent: 'from-sky-500/30 to-indigo-500/30 border-sky-400/40',
  },
  {
    key: 'treasure',
    icon: '🍜',
    label: '朋友圈私藏宝藏地图',
    shortTag: '小众村镇/美食安利',
    defaultName: '朋友圈私藏宝藏小众地图',
    defaultDesc: '每人贡献 1 个压箱底的小众村镇、老街或宝藏小店，越多人填越值钱！',
    bannerPrompt: '🍜 宝藏共建规则：贡献 1 个你的压箱底好去处，解锁大家的私藏清单',
    relayHeadline: '这是一份只有朋友圈才知道的私藏宝藏地图',
    relayCta: '扫码贡献 1 个你的私藏坐标，拿走整张宝藏地图',
    accent: 'from-amber-500/30 to-orange-500/30 border-amber-400/40',
  },
  {
    key: 'couple',
    icon: '💑',
    label: '双人恋爱 / 闺蜜星图',
    shortTag: '专属双人回忆',
    defaultName: '我们的双人星空轨迹',
    defaultDesc: '把一起走过的每一条老街、看过的每一场日落，都私藏在这片只属于我们的星图里。',
    bannerPrompt: '💑 专属双人星图：记录我们并肩走过的每一座城与下一站约定',
    relayHeadline: '世界很大，幸好这些坐标都是和你一起点亮的',
    relayCta: '扫码进入我们的专属双人星图',
    accent: 'from-pink-500/30 to-violet-500/30 border-pink-400/40',
  },
  {
    key: 'wishlist_pool',
    icon: '🏕️',
    label: '2026 旅行搭子许愿池',
    shortTag: '想去清单/举手攒局',
    defaultName: '2026 旅行搭子许愿池',
    defaultDesc: '贴上今年最想去的地方，看到心动的目的地直接「🙋 带我一个」举手凑团出发！',
    bannerPrompt: '🏕️ 许愿池玩法：点开蓝色想去坐标，一键「🙋 带我一个」选时间攒局！',
    relayHeadline: '今年这些地方不想一个人去，谁来举手做搭子？',
    relayCta: '扫码选你心动的目的地，一键举手凑团出发',
    accent: 'from-emerald-500/30 to-cyan-500/30 border-emerald-400/40',
  },
  {
    key: 'default',
    icon: '✨',
    label: '自由自定义世界',
    shortTag: '随心命名',
    defaultName: '',
    defaultDesc: '',
    bannerPrompt: '',
    relayHeadline: '把散落在世界版图上的微光与故事，留给最重要的人一起点亮',
    relayCta: '还差你的星光，扫码在地图上留下你的坐标',
    accent: 'from-slate-500/20 to-sky-500/20 border-sky-400/25',
  },
];

export function getWorldTemplateConfig(key?: WorldTemplateKey | string): WorldTemplateConfig {
  return WORLD_TEMPLATES.find((t) => t.key === key) || WORLD_TEMPLATES[WORLD_TEMPLATES.length - 1];
}

export const STICKER_PRESETS = [
  '求攻略',
  '同款机位',
  '羡慕哭了',
  '下次一定',
  '宝藏安利',
  '回忆杀',
];

export const TIMING_TAGS = ['五一', '暑假', '国庆', '周末', '随时出发'];

export const AVATAR_GRADIENTS = [
  'linear-gradient(135deg,#38bdf8,#6366f1)',
  'linear-gradient(135deg,#f472b6,#818cf8)',
  'linear-gradient(135deg,#34d399,#0ea5e9)',
  'linear-gradient(135deg,#fbbf24,#f97316)',
  'linear-gradient(135deg,#a78bfa,#ec4899)',
  'linear-gradient(135deg,#22d3ee,#3b82f6)',
];

export const RANDOM_STAR_NICKNAMES = [
  '追星的风',
  '星海漫游者',
  '晚风与橘子海',
  '云端拾光客',
  '古镇听雨人',
  '山河收藏家',
  '银河小火车',
  '落日飞行员',
  '北纬30度旅人',
  '微光地图家',
];

export interface CityCoord {
  city: string;
  province: string;
  lng: number;
  lat: number;
}

export const POPULAR_CHINA_CITIES: CityCoord[] = [
  { city: '北京市', province: '北京市', lng: 116.4074, lat: 39.9042 },
  { city: '上海市', province: '上海市', lng: 121.4737, lat: 31.2304 },
  { city: '广州市', province: '广东省', lng: 113.2644, lat: 23.1291 },
  { city: '深圳市', province: '广东省', lng: 114.0579, lat: 22.5431 },
  { city: '杭州市', province: '浙江省', lng: 120.1551, lat: 30.2741 },
  { city: '成都市', province: '四川省', lng: 104.0665, lat: 30.5728 },
  { city: '重庆市', province: '重庆市', lng: 106.5516, lat: 29.563 },
  { city: '南京市', province: '江苏省', lng: 118.7969, lat: 32.0603 },
  { city: '苏州市', province: '江苏省', lng: 120.5853, lat: 31.2989 },
  { city: '武汉市', province: '湖北省', lng: 114.3054, lat: 30.5931 },
  { city: '西安市', province: '陕西省', lng: 108.9398, lat: 34.3416 },
  { city: '长沙市', province: '湖南省', lng: 112.9388, lat: 28.2282 },
  { city: '厦门市', province: '福建省', lng: 118.0894, lat: 24.4798 },
  { city: '青岛市', province: '山东省', lng: 120.3826, lat: 36.0671 },
  { city: '大理白族自治州', province: '云南省', lng: 100.2257, lat: 25.5894 },
  { city: '丽江市', province: '云南省', lng: 100.233, lat: 26.8721 },
  { city: '昆明市', province: '云南省', lng: 102.8329, lat: 24.8801 },
  { city: '三亚市', province: '海南省', lng: 109.5119, lat: 18.2528 },
  { city: '桂林市', province: '广西壮族自治区', lng: 110.29, lat: 25.2736 },
  { city: '哈尔滨市', province: '黑龙江省', lng: 126.535, lat: 45.8038 },
  { city: '拉萨市', province: '西藏自治区', lng: 91.1721, lat: 29.6535 },
  { city: '乌鲁木齐市', province: '新疆维吾尔自治区', lng: 87.6168, lat: 43.8256 },
  { city: '黄山市', province: '安徽省', lng: 118.3375, lat: 29.7147 },
  { city: '景德镇市', province: '江西省', lng: 117.1784, lat: 29.2687 },
  { city: '泉州市', province: '福建省', lng: 118.6757, lat: 24.8741 },
  { city: '威海市', province: '山东省', lng: 122.1204, lat: 37.5131 },
  { city: '天津市', province: '天津市', lng: 117.2009, lat: 39.0842 },
  { city: '大连市', province: '辽宁省', lng: 121.6147, lat: 38.914 },
  { city: '东京', province: '日本', lng: 139.6917, lat: 35.6895 },
  { city: '京都', province: '日本', lng: 135.7681, lat: 35.0116 },
  { city: '首尔', province: '韩国', lng: 126.978, lat: 37.5665 },
  { city: '曼谷', province: '泰国', lng: 100.5018, lat: 13.7563 },
  { city: '新加坡', province: '新加坡', lng: 103.8198, lat: 1.3521 },
  { city: '巴黎', province: '法国', lng: 2.3522, lat: 48.8566 },
  { city: '伦敦', province: '英国', lng: -0.1276, lat: 51.5072 },
  { city: '罗马', province: '意大利', lng: 12.4964, lat: 41.9028 },
  { city: '因特拉肯', province: '瑞士', lng: 7.8632, lat: 46.6863 },
  { city: '雷克雅未克', province: '冰岛', lng: -21.9266, lat: 64.1417 },
  { city: '纽约', province: '美国', lng: -74.006, lat: 40.7128 },
  { city: '旧金山', province: '美国', lng: -122.4194, lat: 37.7749 },
  { city: '悉尼', province: '澳大利亚', lng: 151.2093, lat: -33.8688 },
  { city: '皇后镇', province: '新西兰', lng: 168.6626, lat: -45.0312 },
  { city: '伊斯坦布尔', province: '土耳其', lng: 28.9784, lat: 41.0082 },
  { city: '迪拜', province: '阿联酋', lng: 55.2708, lat: 25.2048 },
];

export const POPULAR_WORLD_CITIES = POPULAR_CHINA_CITIES;

export function normalizeCityShort(city: string): string {
  return String(city || '')
    .replace(/白族自治州|藏族自治州|自治州|地区|盟|市$/g, '')
    .trim();
}

// Project global WGS-84 coordinates into a 320x220 mini world constellation SVG box
export function projectWorldPoint(lng: number, lat: number): { x: number; y: number } {
  const minLng = -180;
  const maxLng = 180;
  const minLat = -58;
  const maxLat = 78;
  const clampedLng = Math.min(maxLng, Math.max(minLng, lng));
  const clampedLat = Math.min(maxLat, Math.max(minLat, lat));
  const x = ((clampedLng - minLng) / (maxLng - minLng)) * 296 + 12;
  const y = ((maxLat - clampedLat) / (maxLat - minLat)) * 188 + 16;
  return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
}

export const projectChinaPoint = projectWorldPoint;

export interface TravelPersonaResult {
  title: string;
  badge: string;
  subtitle: string;
  beatPercent: number;
  provinceCount: number;
  cityCount: number;
  townCount: number;
}

export function computeTravelPersona(markers: Marker[]): TravelPersonaResult {
  const visited = markers.filter((m) => m.status === 'visited');
  const provinces = new Set(visited.map((m) => m.province).filter(Boolean));
  const cities = new Set(visited.map((m) => m.city).filter(Boolean));
  const towns = visited.filter((m) => Boolean(m.town));

  const cityNames = Array.from(cities).join(' ');
  const townNames = towns.map((m) => `${m.town} ${m.placeName}`).join(' ');

  let title = '星图初探旅人';
  let badge = 'STARLIGHT EXPLORER';
  let subtitle = '每一颗点亮的星，都是向世界出发的起点';

  if (visited.length >= 10 || provinces.size >= 6) {
    title = '山河远征星图家';
    badge = 'GRAND VOYAGER';
    subtitle = '跨越山川湖海，世界版图已被你连成璀璨星轨';
  } else if (/镇|村|古镇|宏村|喜洲|乌镇|周庄|束河/.test(townNames)) {
    title = '古镇漫游收藏家';
    badge = 'TOWN WANDERER';
    subtitle = '偏爱藏在青石板与烟火村镇里的慢时光';
  } else if (/厦门|三亚|青岛|威海|大连|海|深圳|泉州|舟山/.test(cityNames + townNames)) {
    title = '海岸线追光者';
    badge = 'COASTAL CHASER';
    subtitle = '总在海风与日落相逢的地方留下足迹';
  } else if (/拉萨|大理|丽江|成都|新疆|乌鲁木齐|伊犁|川西|阿勒泰/.test(cityNames + townNames)) {
    title = '西部旷野浪漫家';
    badge = 'WEST DREAMER';
    subtitle = '心向雪山、草原与最清澈的银河夜空';
  } else if (visited.length >= 4) {
    title = '城际烟火漫步家';
    badge = 'CITY STROLLER';
    subtitle = '用脚步丈量每座城的街巷故事与人间烟火';
  } else if (markers.some((m) => m.status === 'wishlist')) {
    title = '星辰远方许愿家';
    badge = 'STARLIGHT DREAMER';
    subtitle = '心怀远方愿望清单，随时准备和搭子出发';
  }

  const rawBeat = Math.min(99, Math.max(35, 38 + visited.length * 7 + provinces.size * 5));
  return {
    title,
    badge,
    subtitle,
    beatPercent: rawBeat,
    provinceCount: provinces.size,
    cityCount: cities.size,
    townCount: towns.length,
  };
}

export interface OverlapResult {
  percent: number;
  shared: string[];
  hostOnly: string[];
  myOnly: string[];
  bondTitle: string;
  bondDesc: string;
}

export function computeFootprintOverlap(hostCitiesRaw: string[], myCitiesRaw: string[]): OverlapResult {
  const hostMap = new Map<string, string>();
  for (const c of hostCitiesRaw) {
    const key = normalizeCityShort(c);
    if (key && !hostMap.has(key)) hostMap.set(key, c);
  }
  const myMap = new Map<string, string>();
  for (const c of myCitiesRaw) {
    const key = normalizeCityShort(c);
    if (key && !myMap.has(key)) myMap.set(key, c);
  }

  const shared: string[] = [];
  const hostOnly: string[] = [];
  const myOnly: string[] = [];

  for (const [k, label] of hostMap.entries()) {
    if (myMap.has(k)) shared.push(label);
    else hostOnly.push(label);
  }
  for (const [k, label] of myMap.entries()) {
    if (!hostMap.has(k)) myOnly.push(label);
  }

  const unionSize = Math.max(1, hostMap.size + myMap.size - shared.length);
  const hostBase = Math.max(1, hostMap.size);
  // Blend overlap ratio with host coverage so small overlaps feel lively & motivating
  const blended = (shared.length / hostBase) * 0.55 + (shared.length / unionSize) * 0.45;
  const percent =
    shared.length === 0
      ? Math.min(28, 12 + Math.min(hostMap.size, myMap.size) * 3)
      : Math.min(99, Math.max(25, Math.round(blended * 100)));

  let bondTitle = '待解锁的旅行搭子';
  let bondDesc = '你们的星轨还没交汇，刚好互相安利下一站，一起点亮第一座共同之城！';
  if (percent >= 75) {
    bondTitle = '灵魂同频星旅伴';
    bondDesc = '太默契了！你们看过的风景高度重合，简直是命中注定的旅行搭子！';
  } else if (percent >= 50) {
    bondTitle = '平行时空同路人';
    bondDesc = '曾在好几座相同的城市吹过晚风，剩下的远方不如约着一起去？';
  } else if (shared.length >= 1) {
    bondTitle = '星轨交汇有缘人';
    bondDesc = `你们已在 ${shared.slice(0, 2).map(normalizeCityShort).join('、')} 留下共同微光，快去打卡对方安利的宝藏地！`;
  }

  return { percent, shared, hostOnly, myOnly, bondTitle, bondDesc };
}
