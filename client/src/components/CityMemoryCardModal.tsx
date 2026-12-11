import { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import QRCode from 'qrcode';
import {
  Camera,
  Compass,
  Copy,
  Download,
  Hand,
  MapPin,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { CityGlow, Marker, User, World } from '../types';
import {
  computeTravelPersona,
  getWorldTemplateConfig,
  normalizeCityShort,
  projectChinaPoint,
} from '../data/viralTemplates';

export type PosterTemplateType = 'postcard' | 'persona' | 'buddy' | 'relay';

interface CityMemoryCardModalProps {
  world: World;
  currentUser: User | null;
  markers: Marker[];
  cityGlow: CityGlow[];
  initialCity?: string | null;
  initialMarkerId?: number | null;
  initialTemplate?: PosterTemplateType;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const TEMPLATE_TABS: { key: PosterTemplateType; label: string; icon: React.ReactNode }[] = [
  { key: 'postcard', label: '照片明信片', icon: <Camera className="h-3.5 w-3.5" /> },
  { key: 'persona', label: '星光成就卡', icon: <Compass className="h-3.5 w-3.5" /> },
  { key: 'buddy', label: '寻找搭子', icon: <Hand className="h-3.5 w-3.5" /> },
  { key: 'relay', label: '老友接力', icon: <Users className="h-3.5 w-3.5" /> },
];

export function CityMemoryCardModal({
  world,
  currentUser,
  markers,
  cityGlow,
  initialCity,
  initialMarkerId,
  initialTemplate,
  onClose,
  onToast,
}: CityMemoryCardModalProps) {
  const cities = useMemo(() => Array.from(new Set(markers.map((m) => m.city))), [markers]);
  const wishlistMarkersAll = useMemo(
    () => markers.filter((m) => m.status === 'wishlist'),
    [markers]
  );

  const [template, setTemplate] = useState<PosterTemplateType>(() => {
    if (initialTemplate) return initialTemplate;
    if (world.type === 'custom' && world.template && world.template !== 'default') {
      return world.template === 'wishlist_pool' ? 'buddy' : 'relay';
    }
    if (initialCity) return 'postcard';
    return 'persona';
  });

  const [selectedCity, setSelectedCity] = useState<string>(initialCity || cities[0] || '星图总览');
  const [selectedWishId, setSelectedWishId] = useState<number | null>(
    initialMarkerId || wishlistMarkersAll[0]?.id || markers[0]?.id || null
  );
  const [qrUrl, setQrUrl] = useState<string>('');
  const [posterImgUrl, setPosterImgUrl] = useState<string>('');
  const [rendering, setRendering] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const cityMarkers = useMemo(() => {
    if (selectedCity === '星图总览') return markers;
    return markers.filter((m) => m.city === selectedCity);
  }, [markers, selectedCity]);

  const visitedMarkers = cityMarkers.filter((m) => m.status === 'visited');
  const wishlistMarkers = cityMarkers.filter((m) => m.status === 'wishlist');
  const glowInfo = cityGlow.find((c) => c.city === selectedCity);

  const focusMarker = useMemo(() => {
    if (template === 'buddy') {
      return (
        markers.find((m) => m.id === selectedWishId) ||
        wishlistMarkersAll[0] ||
        markers[0] ||
        null
      );
    }
    if (initialMarkerId) {
      const m = cityMarkers.find((x) => x.id === initialMarkerId);
      if (m) return m;
    }
    return (
      cityMarkers.find((m) => m.coverImage) ||
      visitedMarkers[0] ||
      cityMarkers[0] ||
      null
    );
  }, [template, markers, selectedWishId, wishlistMarkersAll, initialMarkerId, cityMarkers, visitedMarkers]);

  const persona = useMemo(() => computeTravelPersona(markers), [markers]);
  const worldTplCfg = useMemo(() => getWorldTemplateConfig(world.template), [world.template]);

  const contributors = useMemo(() => {
    const map = new Map<number, { nickname: string; avatarColor: string }>();
    for (const m of template === 'postcard' ? cityMarkers : markers) {
      map.set(m.creator.id, { nickname: m.creator.nickname, avatarColor: m.creator.avatarColor });
      for (const u of m.reactions?.beenHereUsers || []) {
        map.set(u.id, { nickname: u.nickname, avatarColor: u.avatarColor });
      }
      for (const u of m.reactions?.joinWishUsers || []) {
        map.set(u.id, { nickname: u.nickname, avatarColor: u.avatarColor });
      }
    }
    if (map.size === 0 && (world.owner || currentUser)) {
      const u = world.owner || currentUser!;
      map.set(u.id, { nickname: u.nickname, avatarColor: u.avatarColor });
    }
    return Array.from(map.values()).slice(0, 8);
  }, [template, cityMarkers, markers, world.owner, currentUser]);

  const featuredNote =
    focusMarker?.note ||
    visitedMarkers.find((m) => m.note)?.note ||
    cityMarkers.find((m) => m.note)?.note ||
    worldTplCfg.relayHeadline;

  const ownerUid = world.owner?.uid || currentUser?.uid || '';
  const shareUrl = useMemo(() => {
    const base =
      world.type === 'custom'
        ? `${window.location.origin}/?world=${world.code}`
        : `${window.location.origin}/?uid=${ownerUid}`;
    if ((template === 'buddy' || template === 'postcard') && focusMarker) {
      return `${base}&marker=${focusMarker.id}`;
    }
    return base;
  }, [world, ownerUid, template, focusMarker]);

  useEffect(() => {
    QRCode.toDataURL(shareUrl, {
      width: 140,
      margin: 1,
      color: { dark: '#e0f2fe', light: '#060c1f' },
    })
      .then(setQrUrl)
      .catch(() => {});
  }, [shareUrl]);

  // Mini constellation dots for 'persona' template
  const constellationPoints = useMemo(() => {
    const pts = markers
      .filter((m) => m.status === 'visited')
      .slice(0, 18)
      .map((m) => ({
        id: m.id,
        label: normalizeCityShort(m.city),
        ...projectChinaPoint(m.lng, m.lat),
      }));
    return pts;
  }, [markers]);

  const renderPreviewPng = async () => {
    if (!cardRef.current) return;
    setRendering(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2.4,
        backgroundColor: '#040814',
      });
      setPosterImgUrl(dataUrl);
    } catch {
      setPosterImgUrl('');
    } finally {
      setRendering(false);
    }
  };

  useEffect(() => {
    setPosterImgUrl('');
    const t = setTimeout(() => {
      renderPreviewPng();
    }, 220);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template, selectedCity, selectedWishId, qrUrl]);

  const handleCopyMomentsCopy = () => {
    let copy = '';
    if (template === 'buddy' && focusMarker) {
      copy = `🏕️ 我好想去【${focusMarker.placeName}】！有人一起吗？点进来直接「🙋 带我一个」选时间凑团 👉 ${shareUrl}`;
    } else if (template === 'persona') {
      copy = `✨ 我的世界星空足迹称号是「${persona.title}」，已点亮 ${persona.provinceCount} 地区 ${persona.cityCount} 城（超过全球 ${persona.beatPercent}% 星旅人）！扫码测测你和我的足迹重合度 👉 ${shareUrl}`;
    } else if (template === 'relay') {
      copy = `🗺️ ${worldTplCfg.relayHeadline}！我们在「${world.name}」等你补上你的坐标，扫码免注册直接看 👉 ${shareUrl}（世界码 ${world.code}）`;
    } else {
      copy = `📸 在星屿地图点亮了「${focusMarker?.placeName || selectedCity}」：“${featuredNote}” 去过这里的朋友点进来帮我点个「我也去过」吧 ✨ 👉 ${shareUrl}`;
    }
    navigator.clipboard?.writeText(copy).catch(() => {});
    onToast('已复制朋友圈配文 + 直达链接，发圈时直接粘贴 ✨');
  };

  const handleDownloadPng = async () => {
    let dataUrl = posterImgUrl;
    if (!dataUrl && cardRef.current) {
      dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2.5,
        backgroundColor: '#040814',
      });
    }
    if (!dataUrl) {
      onToast('你可以直接长按或截图保存此海报');
      return;
    }
    const link = document.createElement('a');
    link.download = `星屿海报-${template}-${selectedCity}-${world.name}.png`;
    link.href = dataUrl;
    link.click();
    onToast('已保存高清 PNG 海报，快去发朋友圈吧 ✨');
  };

  const photoUrl = focusMarker?.coverImage || null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-md sm:p-4">
      <div className="my-auto w-full max-w-sm">
        {/* Top Bar: Template Switcher + Close */}
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="grid flex-1 grid-cols-4 gap-1 rounded-2xl border border-sky-400/20 bg-cosmos-900/90 p-1">
            {TEMPLATE_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTemplate(t.key)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium transition ${
                  template === t.key
                    ? 'bg-gradient-to-r from-amber-500/35 to-indigo-500/45 text-white ring-1 ring-amber-300/45'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>
          <button
            onClick={onClose}
            className="shrink-0 rounded-full bg-white/10 p-2 text-slate-200 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-selector for City (Postcard) or Wishlist Spot (Buddy) */}
        {template === 'postcard' && cities.length > 0 && (
          <div className="mb-2.5">
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="w-full rounded-xl border border-sky-400/25 bg-cosmos-900/90 px-3 py-1.5 text-xs text-sky-100 outline-none"
            >
              <option value="星图总览">整个世界星图明信片</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c} · 城市记忆明信片
                </option>
              ))}
            </select>
          </div>
        )}

        {template === 'buddy' && wishlistMarkersAll.length > 0 && (
          <div className="mb-2.5">
            <select
              value={selectedWishId || ''}
              onChange={(e) => setSelectedWishId(Number(e.target.value))}
              className="w-full rounded-xl border border-sky-400/25 bg-cosmos-900/90 px-3 py-1.5 text-xs text-sky-100 outline-none"
            >
              {wishlistMarkersAll.map((m) => (
                <option key={m.id} value={m.id}>
                  约伴目的地：{m.placeName}（{m.reactions?.joinWishCount || 0} 人已举手）
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Source DOM Poster (kept off-screen once PNG preview is ready so WeChat users long-press real <img>) */}
        <div className={posterImgUrl ? 'pointer-events-none fixed -left-[9999px] top-0 w-[372px]' : ''}>
          <div
            ref={cardRef}
            className="theme-poster-dark relative overflow-hidden rounded-3xl border border-sky-300/30 p-5 text-white shadow-2xl"
            style={{
              background:
                template === 'buddy'
                  ? 'radial-gradient(circle at 82% 16%, rgba(56, 189, 248, 0.32) 0%, rgba(16, 185, 129, 0.18) 38%, rgba(6, 12, 31, 0.99) 78%)'
                  : template === 'relay'
                    ? 'radial-gradient(circle at 80% 15%, rgba(244, 114, 182, 0.25) 0%, rgba(99, 102, 241, 0.24) 38%, rgba(6, 12, 31, 0.99) 78%)'
                    : 'radial-gradient(circle at 80% 18%, rgba(251, 191, 36, 0.26) 0%, rgba(14, 165, 233, 0.16) 35%, rgba(6, 12, 31, 0.99) 78%)',
            }}
          >
            {/* Decorative Stars */}
            <div className="pointer-events-none absolute inset-0 opacity-55">
              <div className="absolute left-8 top-10 h-1 w-1 rounded-full bg-amber-200" />
              <div className="absolute right-14 top-16 h-1.5 w-1.5 rounded-full bg-sky-200" />
              <div className="absolute left-1/2 top-8 h-1 w-1 rounded-full bg-white" />
              <div className="absolute bottom-24 right-10 h-1 w-1 rounded-full bg-amber-300" />
              <div className="absolute bottom-36 left-12 h-1.5 w-1.5 rounded-full bg-indigo-300" />
            </div>

            <div className="relative z-10">
              {/* Header */}
              <div className="flex items-center justify-between text-[11px] text-sky-200/85">
                <span className="flex items-center gap-1 font-medium">
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                  星屿记忆地图 ·{' '}
                  {template === 'postcard'
                    ? 'POSTCARD'
                    : template === 'persona'
                      ? 'STAR PERSONA'
                      : template === 'buddy'
                        ? 'TRAVEL BUDDY'
                        : 'CO-BUILD RELAY'}
                </span>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px]">
                  {world.name}
                </span>
              </div>

              {/* TEMPLATE 1: PHOTO POSTCARD */}
              {template === 'postcard' && (
                <>
                  {/* Polaroid / Photo Frame */}
                  <div className="mt-4 overflow-hidden rounded-2xl border border-white/15 bg-cosmos-950/80 p-2 shadow-lg">
                    {photoUrl ? (
                      <div className="relative h-40 w-full overflow-hidden rounded-xl">
                        <img
                          src={photoUrl}
                          alt="地点回忆照片"
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-2.5">
                          <div className="text-xs font-bold text-white">
                            {focusMarker?.placeName || selectedCity}
                          </div>
                          {focusMarker && (
                            <div className="text-[10px] text-sky-200/90">
                              E {focusMarker.lng.toFixed(3)}° · N {focusMarker.lat.toFixed(3)}°
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div
                        className="relative flex h-36 flex-col justify-between overflow-hidden rounded-xl p-3.5"
                        style={{
                          background:
                            'linear-gradient(135deg, rgba(14,165,233,0.28), rgba(99,102,241,0.26), rgba(251,191,36,0.22))',
                        }}
                      >
                        <div className="flex items-center justify-between text-[10px] text-sky-100/80">
                          <span>STARLIGHT COORDINATE</span>
                          {focusMarker && (
                            <span>
                              {focusMarker.lng.toFixed(2)}°E, {focusMarker.lat.toFixed(2)}°N
                            </span>
                          )}
                        </div>
                        <div>
                          <h2 className="bg-gradient-to-r from-white via-sky-100 to-amber-200 bg-clip-text text-2xl font-extrabold text-transparent">
                            {focusMarker?.placeName || selectedCity}
                          </h2>
                          {glowInfo && (
                            <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] text-amber-200">
                              ★ 城市星光 Lv.{glowInfo.brightness} · {glowInfo.peopleCount} 人点亮
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    <div className="mt-2 flex items-center justify-between px-1 text-[10px] text-slate-400">
                      <span>
                        {focusMarker?.province || ''} {selectedCity}
                      </span>
                      <span>
                        已点亮 {visitedMarkers.length} 处 · 想去 {wishlistMarkers.length} 处
                      </span>
                    </div>
                  </div>

                  {/* Quote */}
                  <div className="mt-3.5 rounded-2xl border border-sky-300/15 bg-cosmos-900/65 p-3 text-xs italic leading-relaxed text-slate-100">
                    “{featuredNote}”
                  </div>
                </>
              )}

              {/* TEMPLATE 2: CHINA STARLIGHT PERSONA */}
              {template === 'persona' && (
                <>
                  <div className="mt-4">
                    <div className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-amber-200 ring-1 ring-amber-300/40">
                      {persona.badge}
                    </div>
                    <h2 className="mt-1.5 bg-gradient-to-r from-amber-200 via-white to-sky-200 bg-clip-text text-2xl font-black text-transparent">
                      {persona.title}
                    </h2>
                    <p className="mt-1 text-[11px] text-slate-300">{persona.subtitle}</p>
                  </div>

                  {/* Mini SVG World Constellation Star Map */}
                  <div className="mt-3 rounded-2xl border border-sky-300/20 bg-cosmos-950/80 p-2">
                    <svg viewBox="0 0 320 185" className="h-36 w-full">
                      <defs>
                        <radialGradient id="starCityGlow" cx="50%" cy="50%" r="50%">
                          <stop offset="0%" stopColor="#fde047" stopOpacity="0.95" />
                          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                        </radialGradient>
                      </defs>
                      {/* Subtle world graticule & simplified continent silhouettes */}
                      <line x1="12" y1="92" x2="308" y2="92" stroke="rgba(125,211,252,0.12)" strokeDasharray="3 4" />
                      <line x1="160" y1="12" x2="160" y2="174" stroke="rgba(125,211,252,0.12)" strokeDasharray="3 4" />
                      <g fill="rgba(56,189,248,0.08)" stroke="rgba(125,211,252,0.24)" strokeWidth="0.9">
                        {/* Americas */}
                        <path d="M26,34 Q56,22 92,38 Q106,56 88,78 Q72,90 88,108 Q108,124 96,154 Q82,164 74,142 Q66,116 58,96 Q38,76 26,34 Z" />
                        {/* Europe & Africa */}
                        <path d="M144,32 Q174,24 196,42 Q188,68 198,94 Q194,132 174,148 Q154,130 148,96 Q136,68 144,32 Z" />
                        {/* Asia */}
                        <path d="M196,34 Q246,20 292,42 Q296,74 274,98 Q242,108 214,96 Q192,76 196,34 Z" />
                        {/* Oceania */}
                        <path d="M254,122 Q278,116 292,134 Q286,152 262,148 Q248,138 254,122 Z" />
                      </g>
                      {constellationPoints.length >= 2 &&
                        constellationPoints.slice(0, -1).map((p, i) => (
                          <line
                            key={p.id}
                            x1={p.x}
                            y1={p.y * 0.84}
                            x2={constellationPoints[i + 1].x}
                            y2={constellationPoints[i + 1].y * 0.84}
                            stroke="rgba(251,191,36,0.45)"
                            strokeWidth="1.2"
                            strokeDasharray="3 2"
                          />
                        ))}
                      {constellationPoints.map((p) => (
                        <g key={p.id}>
                          <circle cx={p.x} cy={p.y * 0.84} r="9" fill="url(#starCityGlow)" />
                          <circle cx={p.x} cy={p.y * 0.84} r="3" fill="#fef08a" stroke="#fff" strokeWidth="0.9" />
                          <text
                            x={p.x}
                            y={p.y * 0.84 - 5.5}
                            textAnchor="middle"
                            fill="#fde68a"
                            fontSize="7.5"
                            fontWeight="700"
                          >
                            {p.label}
                          </text>
                        </g>
                      ))}
                    </svg>
                  </div>

                  {/* Beat % & Stats */}
                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-cosmos-950/70 p-2.5 text-center ring-1 ring-amber-300/20">
                    <div>
                      <div className="text-lg font-extrabold text-amber-300">{persona.provinceCount}</div>
                      <div className="text-[10px] text-slate-400">点亮地区</div>
                    </div>
                    <div>
                      <div className="text-lg font-extrabold text-sky-300">{persona.cityCount}</div>
                      <div className="text-[10px] text-slate-400">点亮城市</div>
                    </div>
                    <div>
                      <div className="text-lg font-extrabold text-emerald-300">{persona.beatPercent}%</div>
                      <div className="text-[10px] text-slate-400">超越全球旅人</div>
                    </div>
                  </div>
                </>
              )}

              {/* TEMPLATE 3: TRAVEL BUDDY WANTED */}
              {template === 'buddy' && (
                <>
                  <div className="mt-4">
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-400/20 px-2.5 py-0.5 text-[10px] font-semibold text-sky-200 ring-1 ring-sky-300/40">
                      🙋 朋友圈寻找旅行搭子 · 举手攒局
                    </span>
                    <h2 className="mt-2.5 text-2xl font-black leading-snug text-white">
                      我想去
                      <span className="mx-1 bg-gradient-to-r from-sky-200 via-cyan-200 to-emerald-200 bg-clip-text text-transparent">
                        【{focusMarker?.placeName || '远方星辰'}】
                      </span>
                      ，谁来举手？
                    </h2>
                    <p className="mt-1.5 text-xs text-slate-300">
                      “{focusMarker?.note || '不想一个人出发，扫码直接点「🙋 带我一个」选时间凑团！'}”
                    </p>
                  </div>

                  <div className="mt-4 rounded-2xl border border-sky-300/25 bg-cosmos-950/75 p-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-sky-200">
                        当前已举手：{focusMarker?.reactions?.joinWishCount || 0} 位搭子
                      </span>
                      <span className="text-[10px] text-emerald-300">五一 / 暑假 / 随时出发</span>
                    </div>
                    {(focusMarker?.reactions?.joinWishUsers || []).length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {focusMarker!.reactions!.joinWishUsers.slice(0, 6).map((u) => (
                          <span
                            key={u.id}
                            className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2.5 py-0.5 text-[10px] text-sky-100"
                          >
                            {u.nickname}
                            {u.timing && <span className="text-cyan-300">·{u.timing}</span>}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-2 text-[11px] text-slate-400">
                        第一个举手的人，拥有决定出发日期与攻略的最高投票权 ✨
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* TEMPLATE 4: FRIEND RELAY CO-BUILD */}
              {template === 'relay' && (
                <>
                  <div className="mt-4">
                    <span className="inline-flex items-center gap-1 rounded-full bg-pink-400/20 px-2.5 py-0.5 text-[10px] font-semibold text-pink-200 ring-1 ring-pink-300/40">
                      {worldTplCfg.icon} {worldTplCfg.shortTag} · 多人接力共建
                    </span>
                    <h2 className="mt-2 text-xl font-black leading-snug text-white">
                      {worldTplCfg.relayHeadline}
                    </h2>
                    <p className="mt-1 text-[11px] text-slate-300">
                      {world.description || worldTplCfg.defaultDesc}
                    </p>
                  </div>

                  {/* Lit Spots Cloud */}
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {markers.slice(0, 8).map((m) => (
                      <span
                        key={m.id}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] ${
                          m.status === 'visited'
                            ? 'bg-amber-400/15 text-amber-100 ring-1 ring-amber-300/30'
                            : 'bg-sky-400/15 text-sky-100 ring-1 ring-sky-300/30'
                        }`}
                      >
                        <MapPin className="h-2.5 w-2.5" />
                        {m.town || normalizeCityShort(m.city)}
                      </span>
                    ))}
                  </div>

                  <div className="mt-3.5 rounded-2xl border border-pink-300/20 bg-cosmos-950/75 px-3 py-2.5 text-center text-xs font-medium text-amber-200">
                    ✨ {worldTplCfg.relayCta}
                  </div>
                </>
              )}

              {/* Common Footer: Co-builders + QR */}
              <div className="mt-4 flex items-center justify-between border-t border-sky-300/15 pt-3.5">
                <div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-300">
                    <Users className="h-3.5 w-3.5 text-sky-300" />
                    <span>已有 {contributors.length} 位星旅人参与</span>
                  </div>
                  <div className="mt-1.5 flex -space-x-1.5">
                    {contributors.slice(0, 6).map((c, idx) => (
                      <div
                        key={idx}
                        className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white ring-2 ring-cosmos-950"
                        style={{ background: c.avatarColor }}
                      >
                        {c.nickname.slice(0, 1)}
                      </div>
                    ))}
                  </div>
                  <div className="mt-1.5 text-[10px] text-sky-200">
                    {world.type === 'custom' ? (
                      <>
                        扫码免登录直达 · 世界码 <strong className="text-amber-300">{world.code}</strong>
                      </>
                    ) : (
                      <>
                        扫码测足迹重合度 · UID <strong className="text-amber-300">{ownerUid}</strong>
                      </>
                    )}
                  </div>
                </div>

                {qrUrl && (
                  <div className="shrink-0 rounded-xl bg-cosmos-950 p-1.5 ring-1 ring-sky-400/35">
                    <img src={qrUrl} alt="分享二维码" className="h-14 w-14 rounded-lg" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Rendered PNG Image for WeChat Built-In Browser Long-Press Save */}
        {posterImgUrl && (
          <div className="overflow-hidden rounded-3xl shadow-2xl ring-1 ring-sky-300/30">
            <img
              src={posterImgUrl}
              alt="星屿朋友圈海报"
              className="block w-full select-all"
            />
          </div>
        )}

        <div className="mt-2 text-center text-[11px] text-amber-200/90">
          {rendering ? '正在渲染高清朋友圈海报...' : '📱 微信内请直接长按上方海报保存到相册，发朋友圈'}
        </div>

        {/* Action Buttons */}
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            onClick={handleCopyMomentsCopy}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-sky-400/30 bg-cosmos-900/90 py-2.5 text-xs font-semibold text-sky-100 hover:bg-sky-500/20"
          >
            <Copy className="h-3.5 w-3.5" />
            复制朋友圈配文
          </button>
          <button
            onClick={handleDownloadPng}
            disabled={rendering}
            className="flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-500 via-sky-500 to-indigo-500 py-2.5 text-xs font-semibold text-white shadow-star transition hover:brightness-110 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            保存高清 PNG
          </button>
        </div>
      </div>
    </div>
  );
}
