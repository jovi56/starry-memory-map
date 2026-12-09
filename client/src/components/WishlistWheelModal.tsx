import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Dices,
  Loader2,
  MapPin,
  MessageCircle,
  Plus,
  Sparkles,
  ThumbsUp,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { Marker, User, WishlistVotesResponse, World } from '../types';
import { haversineKmClient } from '../utils/exifParser';
import { playStarChime, playWheelTick, playWinFanfare } from '../utils/starSound';

interface WishlistWheelModalProps {
  world: World;
  markers: Marker[];
  currentUser: User | null;
  canEdit: boolean;
  shareCode?: string;
  onClose: () => void;
  onFlyTo: (lng: number, lat: number, zoom?: number) => void;
  onMarkerCreated: () => Promise<void>;
  onRequireAuth: (hint: string) => void;
  onToast: (msg: string) => void;
}

interface WheelCandidate {
  id: string;
  markerId?: number;
  name: string;
  province: string;
  city: string;
  town: string;
  lng: number;
  lat: number;
  note: string;
  isBlindBox: boolean;
}

const MYSTERY_DESTINATIONS: WheelCandidate[] = [
  {
    id: 'box-altay',
    name: '阿勒泰·禾木村',
    province: '新疆',
    city: '阿勒泰地区',
    town: '禾木乡',
    lng: 87.4412,
    lat: 48.5692,
    note: '晨雾里的金色白桦林与星空木屋',
    isBlindBox: true,
  },
  {
    id: 'box-dali',
    name: '大理·喜洲古镇',
    province: '云南',
    city: '大理白族自治州',
    town: '喜洲镇',
    lng: 100.1342,
    lat: 25.8534,
    note: '稻田小火车、苍山云海与慢生活',
    isBlindBox: true,
  },
  {
    id: 'box-quanzhou',
    name: '泉州·西街簪花',
    province: '福建',
    city: '泉州市',
    town: '鲤城区·西街',
    lng: 118.5892,
    lat: 24.9136,
    note: '半城烟火半城仙，古厝与面线糊',
    isBlindBox: true,
  },
  {
    id: 'box-jdz',
    name: '景德镇·陶溪川',
    province: '江西',
    city: '景德镇市',
    town: '珠山区·陶溪川',
    lng: 117.2248,
    lat: 29.2921,
    note: '逛周末陶瓷夜市，捏一只专属星空杯',
    isBlindBox: true,
  },
  {
    id: 'box-weihai',
    name: '威海·环海公路',
    province: '山东',
    city: '威海市',
    town: '环翠区·火炬八街',
    lng: 122.0545,
    lat: 37.5305,
    note: '通向湛蓝大海的斜坡与橘子日落',
    isBlindBox: true,
  },
  {
    id: 'box-dunhuang',
    name: '敦煌·鸣沙山月牙泉',
    province: '甘肃',
    city: '酒泉市',
    town: '敦煌市·月牙泉镇',
    lng: 94.6688,
    lat: 40.0882,
    note: '大漠落日与触手可及的西北银河',
    isBlindBox: true,
  },
  {
    id: 'box-chongqing',
    name: '重庆·山城步道',
    province: '重庆',
    city: '重庆市',
    town: '渝中区·十八梯',
    lng: 106.5768,
    lat: 29.5553,
    note: '8D 魔幻夜景配一顿热辣老火锅',
    isBlindBox: true,
  },
  {
    id: 'box-guilin',
    name: '桂林·阳朔遇龙河',
    province: '广西',
    city: '桂林市',
    town: '阳朔县',
    lng: 110.4215,
    lat: 24.7982,
    note: '山水画卷里骑电驴追晚风',
    isBlindBox: true,
  },
  {
    id: 'box-kyoto',
    name: '京都·岚山渡月桥',
    province: '日本',
    city: '京都',
    town: '岚山',
    lng: 135.6777,
    lat: 35.0129,
    note: '竹林小径、红叶与暮色里的古都街巷',
    isBlindBox: true,
  },
  {
    id: 'box-iceland',
    name: '冰岛·雷克雅未克',
    province: '冰岛',
    city: '雷克雅未克',
    town: '蓝湖与极光环岛',
    lng: -21.9266,
    lat: 64.1417,
    note: '追一场北极圈的绿色极光与黑沙滩日落',
    isBlindBox: true,
  },
  {
    id: 'box-paris',
    name: '巴黎·塞纳河左岸',
    province: '法国',
    city: '巴黎',
    town: '蒙马特高地',
    lng: 2.2945,
    lat: 48.8584,
    note: '落日时分在塞纳河畔等铁塔亮灯',
    isBlindBox: true,
  },
  {
    id: 'box-queenstown',
    name: '新西兰·皇后镇',
    province: '新西兰',
    city: '皇后镇',
    town: '瓦卡蒂普湖',
    lng: 168.6626,
    lat: -45.0312,
    note: '南半球最清澈的银河与雪山湖景',
    isBlindBox: true,
  },
];

const HUB_CITIES = [
  { name: '北京', lng: 116.4074, lat: 39.9042 },
  { name: '上海', lng: 121.4737, lat: 31.2304 },
  { name: '广州', lng: 113.2644, lat: 23.1291 },
  { name: '深圳', lng: 114.0579, lat: 22.5431 },
  { name: '杭州', lng: 120.1551, lat: 30.2741 },
  { name: '成都', lng: 104.0665, lat: 30.5723 },
  { name: '重庆', lng: 106.5516, lat: 29.563 },
  { name: '南京', lng: 118.7969, lat: 32.0603 },
  { name: '武汉', lng: 114.3054, lat: 30.5931 },
  { name: '西安', lng: 108.9398, lat: 34.3416 },
  { name: '长沙', lng: 112.9388, lat: 28.2282 },
  { name: '青岛', lng: 120.3826, lat: 36.0671 },
  { name: '厦门', lng: 118.0894, lat: 24.4798 },
  { name: '东京', lng: 139.6917, lat: 35.6895 },
  { name: '首尔', lng: 126.978, lat: 37.5665 },
  { name: '新加坡', lng: 103.8198, lat: 1.3521 },
  { name: '曼谷', lng: 100.5018, lat: 13.7563 },
  { name: '伦敦', lng: -0.1276, lat: 51.5072 },
  { name: '巴黎', lng: 2.3522, lat: 48.8566 },
  { name: '纽约', lng: -74.006, lat: 40.7128 },
  { name: '悉尼', lng: 151.2093, lat: -33.8688 },
];

const SLICE_COLORS = [
  '#1e3a8a',
  '#312e81',
  '#0f4c81',
  '#4c1d95',
  '#155e75',
  '#1e40af',
  '#3b0764',
  '#0c4a6e',
];

type TabMode = 'wheel' | 'vote' | 'meetup';

export function WishlistWheelModal({
  world,
  markers,
  currentUser,
  canEdit,
  shareCode,
  onClose,
  onFlyTo,
  onMarkerCreated,
  onRequireAuth,
  onToast,
}: WishlistWheelModalProps) {
  const [tab, setTab] = useState<TabMode>('wheel');

  const wishlistMarkers = useMemo(
    () => markers.filter((m) => m.status === 'wishlist'),
    [markers]
  );

  const [mixBlindBox, setMixBlindBox] = useState(() => wishlistMarkers.length < 2);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<WheelCandidate | null>(null);
  const [postingChat, setPostingChat] = useState(false);
  const [addingWinner, setAddingWinner] = useState(false);

  // Voting state
  const [votesData, setVotesData] = useState<WishlistVotesResponse>({
    byMarker: {},
    myVotedMarkerIds: [],
    maxVotesPerUser: 3,
  });
  const [loadingVotes, setLoadingVotes] = useState(false);
  const [votingId, setVotingId] = useState<number | null>(null);

  // Midpoint meetup state
  const [selectedDepartures, setSelectedDepartures] = useState<string[]>(['北京', '上海', '成都']);

  const spinRafRef = useRef<number | null>(null);
  const effectiveShareCode = shareCode || (world.type === 'custom' ? world.code : undefined);

  const loadVotes = useCallback(async () => {
    setLoadingVotes(true);
    try {
      const res = await api.getWorldWishlistVotes(world.id, effectiveShareCode);
      setVotesData(res);
    } catch {
      // ignore
    } finally {
      setLoadingVotes(false);
    }
  }, [world.id, effectiveShareCode]);

  useEffect(() => {
    loadVotes();
  }, [loadVotes]);

  useEffect(() => {
    return () => {
      if (spinRafRef.current !== null) cancelAnimationFrame(spinRafRef.current);
    };
  }, []);

  const wheelCandidates = useMemo<WheelCandidate[]>(() => {
    const fromWishlist: WheelCandidate[] = wishlistMarkers.map((m) => ({
      id: `m-${m.id}`,
      markerId: m.id,
      name: m.town ? `${m.city.replace(/市|地区|自治州/g, '')}·${m.town}` : m.placeName,
      province: m.province,
      city: m.city,
      town: m.town,
      lng: m.lng,
      lat: m.lat,
      note: m.note || m.highlightQuote || '大家想去清单里的宝藏目的地 ✨',
      isBlindBox: false,
    }));

    if (!mixBlindBox && fromWishlist.length >= 2) {
      return fromWishlist.slice(0, 8);
    }

    const existingNames = new Set(fromWishlist.map((c) => c.city));
    const extras = MYSTERY_DESTINATIONS.filter((b) => !existingNames.has(b.city));
    return [...fromWishlist, ...extras].slice(0, 8);
  }, [wishlistMarkers, mixBlindBox]);

  const handleSpinWheel = () => {
    if (spinning || wheelCandidates.length < 2) return;
    setSpinning(true);
    setWinner(null);

    const n = wheelCandidates.length;
    const sliceDeg = 360 / n;
    const chosenIdx = Math.floor(Math.random() * n);
    // Pointer is at 12 o'clock (-90deg in SVG, i.e., top).
    // Slice i spans [i * sliceDeg, (i+1) * sliceDeg] clockwise from 12 o'clock.
    // To land slice chosenIdx center under 12 o'clock pointer, final angle mod 360 = (360 - (chosenIdx + 0.5) * sliceDeg) % 360.
    const jitter = (Math.random() - 0.5) * sliceDeg * 0.6;
    const targetMod = (360 - (chosenIdx + 0.5) * sliceDeg + jitter + 360) % 360;
    const startRot = rotation;
    const currentMod = ((startRot % 360) + 360) % 360;
    const deltaToTarget = (targetMod - currentMod + 360) % 360;
    const extraSpins = 5 * 360;
    const totalDelta = extraSpins + deltaToTarget;
    const duration = 3900;
    const startTime = performance.now();
    let lastSliceTick = -1;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Smooth quintic ease-out
      const ease = 1 - Math.pow(1 - t, 4);
      const curRot = startRot + totalDelta * ease;
      setRotation(curRot);

      const curSlice = Math.floor((((curRot % 360) + 360) % 360) / sliceDeg);
      if (curSlice !== lastSliceTick) {
        lastSliceTick = curSlice;
        playWheelTick();
      }

      if (t < 1) {
        spinRafRef.current = requestAnimationFrame(tick);
      } else {
        setSpinning(false);
        setWinner(wheelCandidates[chosenIdx]);
        playWinFanfare();
      }
    };

    spinRafRef.current = requestAnimationFrame(tick);
  };

  const handleToggleVote = async (markerId: number) => {
    if (!currentUser) {
      onRequireAuth(`1 秒取个昵称即可参与《${world.name}》下一站投票（每人 3 票）✨`);
      return;
    }
    setVotingId(markerId);
    try {
      const res = await api.toggleWishlistVote(world.id, markerId);
      setVotesData({
        byMarker: res.byMarker,
        myVotedMarkerIds: res.myVotedMarkerIds,
        maxVotesPerUser: res.maxVotesPerUser,
      });
      playStarChime(res.voted ? 4 : 1, 0.1);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '投票失败');
    } finally {
      setVotingId(null);
    }
  };

  const handleAnnounceWinnerToWorldChat = async () => {
    if (!winner) return;
    if (!currentUser) {
      onRequireAuth('1 秒取个昵称即可把抽签结果发到世界聊天室约伴 ✨');
      return;
    }
    setPostingChat(true);
    try {
      await api.sendWorldMessage(
        world.id,
        `🎡 星空命运转盘替大家抽中了下一站：【${winner.name}】！${winner.note} — 谁举手一起出发？✨`
      );
      onToast(`🎉 已发送「${winner.name}」约伴消息到《${world.name}》世界聊天室！`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '发送群聊消息失败');
    } finally {
      setPostingChat(false);
    }
  };

  const handleAddBlindBoxWinner = async () => {
    if (!winner || !winner.isBlindBox) return;
    if (!currentUser) {
      onRequireAuth('1 秒取个昵称即可把这个盲盒目的地加入想去清单 ✨');
      return;
    }
    if (!canEdit) {
      onToast('当前世界仅支持查看，切换到你的主世界或共建世界即可加入想去清单');
      return;
    }
    setAddingWinner(true);
    try {
      await api.createMarker(world.id, {
        province: winner.province,
        city: winner.city,
        town: winner.town,
        placeName: winner.name,
        lng: winner.lng,
        lat: winner.lat,
        status: 'wishlist',
        note: `🎡 星空命运转盘抽中的天命目的地：${winner.note}`,
      });
      await onMarkerCreated();
      onToast(`✨ 已将「${winner.name}」加入《${world.name}》想去清单！`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '加入想去清单失败');
    } finally {
      setAddingWinner(false);
    }
  };

  // Sorted wishlist for Vote tab
  const rankedWishlist = useMemo(() => {
    return [...wishlistMarkers].sort((a, b) => {
      const va = votesData.byMarker[String(a.id)]?.count || 0;
      const vb = votesData.byMarker[String(b.id)]?.count || 0;
      return vb - va;
    });
  }, [wishlistMarkers, votesData.byMarker]);

  const totalVotesCast = useMemo(
    () => Object.values(votesData.byMarker).reduce((sum, v) => sum + v.count, 0),
    [votesData.byMarker]
  );

  // Midpoint meetup ranking calculation
  const meetupRankings = useMemo(() => {
    const depObjs = HUB_CITIES.filter((c) => selectedDepartures.includes(c.name));
    if (depObjs.length < 2) return [];

    const pool: WheelCandidate[] = [
      ...wishlistMarkers.map((m) => ({
        id: `m-${m.id}`,
        markerId: m.id,
        name: m.placeName,
        province: m.province,
        city: m.city,
        town: m.town,
        lng: m.lng,
        lat: m.lat,
        note: m.note || '世界想去清单候选',
        isBlindBox: false,
      })),
      ...MYSTERY_DESTINATIONS.filter(
        (b) => !wishlistMarkers.some((m) => m.city === b.city)
      ),
    ];

    return pool
      .map((dest) => {
        const dists = depObjs.map((d) => ({
          from: d.name,
          km: Math.round(haversineKmClient(d.lng, d.lat, dest.lng, dest.lat)),
        }));
        const avgKm = Math.round(dists.reduce((s, x) => s + x.km, 0) / dists.length);
        const maxKm = Math.max(...dists.map((x) => x.km));
        const minKm = Math.min(...dists.map((x) => x.km));
        const fairnessSpread = maxKm - minKm;
        const score = avgKm + fairnessSpread * 0.35;
        return { dest, dists, avgKm, fairnessSpread, score };
      })
      .sort((a, b) => a.score - b.score)
      .slice(0, 6);
  }, [selectedDepartures, wishlistMarkers]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-cosmos-950/85 p-3 backdrop-blur-md sm:p-4">
      <div className="glass-panel relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-sky-300/30 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-sky-300/15 bg-cosmos-950/75 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 text-white shadow-star">
              <Dices className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">下一站去哪儿 · 星空转盘 & 组局投票</div>
              <div className="text-[11px] text-sky-200/75">
                治好群聊选址拖延症 · 《{world.name}》专属出行决策器
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full bg-white/10 p-1.5 text-slate-300 hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3 Mode Tabs */}
        <div className="grid shrink-0 grid-cols-3 gap-1 border-b border-sky-300/15 bg-cosmos-900/65 p-2 text-xs">
          {(
            [
              { key: 'wheel', label: '🎡 命运转盘' },
              { key: 'vote', label: `🗳 群聊投票 (${wishlistMarkers.length})` },
              { key: 'meetup', label: '🧭 折中汇合地' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              onClick={() => setTab(item.key)}
              className={`rounded-xl py-2 font-semibold transition ${
                tab === item.key
                  ? 'bg-gradient-to-r from-sky-500/35 to-indigo-500/35 text-amber-200 ring-1 ring-amber-300/40'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Starry Fortune Wheel */}
        {tab === 'wheel' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-300">
                当前转盘候选：<strong className="text-amber-200">{wheelCandidates.length}</strong> 个目的地
              </span>
              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-sky-200">
                <input
                  type="checkbox"
                  checked={mixBlindBox}
                  onChange={(e) => setMixBlindBox(e.target.checked)}
                  className="accent-amber-400"
                />
                混入全球宝藏盲盒地（补足至 8 格）
              </label>
            </div>

            {/* SVG Spinning Star Wheel */}
            <div className="relative mx-auto my-2 flex w-72 items-center justify-center sm:w-80">
              {/* Top Pointer */}
              <div className="absolute -top-2 left-1/2 z-20 -translate-x-1/2">
                <div className="h-0 w-0 border-x-[11px] border-t-[20px] border-x-transparent border-t-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.9)]" />
              </div>

              <div
                style={{
                  transform: `rotate(${rotation}deg)`,
                  willChange: 'transform',
                }}
                className="relative h-72 w-72 rounded-full border-4 border-amber-300/60 shadow-[0_0_38px_rgba(56,189,248,0.35)] sm:h-80 sm:w-80"
              >
                <svg viewBox="0 0 300 300" className="h-full w-full rounded-full">
                  {wheelCandidates.map((cand, idx) => {
                    const n = wheelCandidates.length;
                    const sliceDeg = 360 / n;
                    const startDeg = idx * sliceDeg - 90;
                    const endDeg = (idx + 1) * sliceDeg - 90;
                    const startRad = (startDeg * Math.PI) / 180;
                    const endRad = (endDeg * Math.PI) / 180;
                    const x1 = 150 + 148 * Math.cos(startRad);
                    const y1 = 150 + 148 * Math.sin(startRad);
                    const x2 = 150 + 148 * Math.cos(endRad);
                    const y2 = 150 + 148 * Math.sin(endRad);
                    const largeArc = sliceDeg > 180 ? 1 : 0;
                    const d = `M 150 150 L ${x1} ${y1} A 148 148 0 ${largeArc} 1 ${x2} ${y2} Z`;

                    const midDeg = startDeg + sliceDeg / 2;
                    const midRad = (midDeg * Math.PI) / 180;
                    const tx = 150 + 94 * Math.cos(midRad);
                    const ty = 150 + 94 * Math.sin(midRad);
                    const shortLabel = cand.name.length > 7 ? cand.name.slice(0, 7) : cand.name;

                    return (
                      <g key={cand.id}>
                        <path
                          d={d}
                          fill={SLICE_COLORS[idx % SLICE_COLORS.length]}
                          stroke="rgba(186,230,253,0.35)"
                          strokeWidth="1.2"
                        />
                        <text
                          x={tx}
                          y={ty}
                          fill={cand.isBlindBox ? '#e0f2fe' : '#fde68a'}
                          fontSize="11"
                          fontWeight="700"
                          textAnchor="middle"
                          dominantBaseline="middle"
                          transform={`rotate(${midDeg + 90}, ${tx}, ${ty})`}
                        >
                          {shortLabel}
                        </text>
                      </g>
                    );
                  })}
                  <circle
                    cx="150"
                    cy="150"
                    r="28"
                    fill="#060c1f"
                    stroke="#fde047"
                    strokeWidth="2.5"
                  />
                </svg>
              </div>

              {/* Center Spin Button */}
              <button
                onClick={handleSpinWheel}
                disabled={spinning}
                className="absolute left-1/2 top-1/2 z-10 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-xs font-black text-cosmos-950 shadow-gold transition hover:scale-105 disabled:opacity-65"
              >
                {spinning ? '...' : '抽签'}
              </button>
            </div>

            <div className="mt-4 text-center">
              <button
                onClick={handleSpinWheel}
                disabled={spinning}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-sky-500 to-indigo-500 px-7 py-2.5 text-sm font-bold text-white shadow-star transition hover:brightness-110 disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {spinning ? '星辰转动中...' : winner ? '不服，再抽一次！' : '启动星空命运转盘'}
              </button>
            </div>

            {/* Winner Announcement Card */}
            {winner && !spinning && (
              <div className="replay-card-in mt-4 rounded-2xl border border-amber-300/45 bg-gradient-to-br from-amber-500/15 via-indigo-950/90 to-cosmos-950 p-4 text-center shadow-gold">
                <div className="text-[11px] font-semibold text-amber-200">
                  ✦ 命运选中的下一站目的地 ✦
                </div>
                <div className="mt-1 text-xl font-black text-white">
                  {winner.name}
                  {winner.isBlindBox && (
                    <span className="ml-2 rounded-full bg-sky-400/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                      盲盒彩蛋
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-300">{winner.note}</p>
                <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
                  <button
                    onClick={() => {
                      onClose();
                      onFlyTo(winner.lng, winner.lat, 11);
                    }}
                    className="flex items-center gap-1 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-sky-100 ring-1 ring-sky-300/30 hover:bg-white/15"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    飞往地图查看
                  </button>
                  <button
                    disabled={postingChat}
                    onClick={handleAnnounceWinnerToWorldChat}
                    className="flex items-center gap-1 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-500 px-3.5 py-2 text-xs font-bold text-white shadow-gold hover:brightness-110 disabled:opacity-50"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    {postingChat ? '发送中...' : '发到世界群聊约伴'}
                  </button>
                  {winner.isBlindBox && (
                    <button
                      disabled={addingWinner}
                      onClick={handleAddBlindBoxWinner}
                      className="flex items-center gap-1 rounded-xl bg-emerald-500/20 px-3.5 py-2 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-300/35 hover:bg-emerald-500/30 disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {addingWinner ? '加入中...' : '加入想去清单'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Group Wishlist Voting */}
        {tab === 'vote' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between rounded-2xl bg-cosmos-950/70 px-3.5 py-2.5 text-xs ring-1 ring-sky-300/15">
              <span className="text-slate-300">
                为最想一起出发的目的地投票（每人最多{' '}
                <strong className="text-amber-300">{votesData.maxVotesPerUser} 票</strong>）
              </span>
              <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 font-semibold text-amber-200">
                已投 {votesData.myVotedMarkerIds.length} / {votesData.maxVotesPerUser}
              </span>
            </div>

            {loadingVotes ? (
              <div className="flex items-center justify-center py-10 text-xs text-sky-200">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                加载群聊投票进度...
              </div>
            ) : rankedWishlist.length === 0 ? (
              <div className="rounded-2xl bg-white/[0.04] p-8 text-center text-xs text-slate-400">
                当前世界还没有「想去」标记，去地图添加几个想去的地方，或先玩旁边的「🎡 命运转盘」把盲盒地点加进来吧！
              </div>
            ) : (
              <div className="space-y-2.5">
                {rankedWishlist.map((m, idx) => {
                  const stat = votesData.byMarker[String(m.id)] || { count: 0, voters: [] };
                  const voted = votesData.myVotedMarkerIds.includes(m.id);
                  const pct = totalVotesCast > 0 ? Math.round((stat.count / totalVotesCast) * 100) : 0;

                  return (
                    <div
                      key={m.id}
                      className={`rounded-2xl border p-3.5 transition ${
                        voted
                          ? 'border-amber-300/45 bg-amber-400/10'
                          : 'border-sky-300/15 bg-cosmos-950/65'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-amber-300">
                              {idx === 0 && stat.count > 0 ? '👑' : `#${idx + 1}`}
                            </span>
                            <span className="truncate text-sm font-bold text-white">
                              {m.placeName}
                            </span>
                            <span className="shrink-0 text-[11px] text-sky-300">
                              {stat.count} 票
                            </span>
                          </div>
                          {m.note && (
                            <p className="mt-1 truncate text-[11px] text-slate-300">{m.note}</p>
                          )}
                        </div>

                        <button
                          disabled={votingId === m.id}
                          onClick={() => handleToggleVote(m.id)}
                          className={`flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                            voted
                              ? 'bg-amber-400 text-cosmos-950 shadow-gold'
                              : 'bg-sky-500/20 text-sky-100 ring-1 ring-sky-300/35 hover:bg-sky-500/35'
                          }`}
                        >
                          <ThumbsUp className="h-3.5 w-3.5" />
                          {voted ? '已投票' : '投一票'}
                        </button>
                      </div>

                      {/* Vote Progress Bar + Voters */}
                      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          style={{ width: `${Math.max(stat.count > 0 ? 8 : 0, pct)}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-300 transition-all duration-500"
                        />
                      </div>

                      {stat.voters.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {stat.voters.map((v) => (
                            <span
                              key={v.id}
                              className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-slate-200"
                            >
                              <span
                                className="inline-block h-2.5 w-2.5 rounded-full"
                                style={{ background: v.avatarColor }}
                              />
                              {v.nickname}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Fair Multi-City Meetup Midpoint Calculator */}
        {tab === 'meetup' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            <div className="rounded-2xl bg-cosmos-950/70 p-3.5 ring-1 ring-sky-300/15">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-white">
                  <Users className="h-3.5 w-3.5 text-sky-300" />
                  选择各位好友的出发城市（已选 {selectedDepartures.length} 城，至少选 2 城）
                </span>
                <button
                  onClick={() => setSelectedDepartures([])}
                  className="text-[11px] text-slate-400 hover:text-sky-200"
                >
                  清空
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {HUB_CITIES.map((c) => {
                  const active = selectedDepartures.includes(c.name);
                  return (
                    <button
                      key={c.name}
                      onClick={() => {
                        setSelectedDepartures((prev) =>
                          prev.includes(c.name)
                            ? prev.filter((x) => x !== c.name)
                            : prev.length < 6
                              ? [...prev, c.name]
                              : prev
                        );
                      }}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                        active
                          ? 'bg-amber-400 text-cosmos-950 font-bold shadow-gold'
                          : 'bg-white/5 text-slate-300 ring-1 ring-white/10 hover:bg-white/15'
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedDepartures.length < 2 ? (
              <div className="mt-4 rounded-2xl bg-white/5 p-6 text-center text-xs text-slate-400">
                请至少选择 2 个出发城市，系统将按直线飞行距离与公平度算出最佳折中汇合地 ✈️
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
                  <Compass className="h-3.5 w-3.5" />
                  最公平折中汇合地推荐（人均飞得最少、谁都不吃亏）
                </div>
                {meetupRankings.map((item, idx) => (
                  <div
                    key={item.dest.id}
                    className={`rounded-2xl border p-3.5 ${
                      idx === 0
                        ? 'border-amber-300/50 bg-amber-400/10'
                        : 'border-sky-300/15 bg-cosmos-950/65'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                          <span className="text-amber-300">
                            {idx === 0 ? '🏆 最佳汇合' : `#${idx + 1}`}
                          </span>
                          <span>{item.dest.name}</span>
                          {!item.dest.isBlindBox && (
                            <span className="rounded bg-sky-400/20 px-1.5 py-0.5 text-[10px] text-sky-200">
                              想去清单
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-slate-300">
                          {item.dists.map((d) => (
                            <span
                              key={d.from}
                              className="rounded-md bg-white/5 px-2 py-0.5 text-[10px]"
                            >
                              {d.from} → {d.km} km
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-sm font-black text-amber-300">
                          均 {item.avgKm} km
                        </div>
                        <button
                          onClick={() => {
                            onClose();
                            onFlyTo(item.dest.lng, item.dest.lat, 11);
                          }}
                          className="mt-1 text-[10px] text-sky-300 hover:underline"
                        >
                          查看地图 →
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
