import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { toPng } from 'html-to-image';
import {
  Check,
  Copy,
  Download,
  GitBranch,
  Loader2,
  Route,
  Shuffle,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import type { ConstellationConfig, Marker, User, World } from '../types';
import { playConstellationChord, playStarChime } from '../utils/starSound';

interface ConstellationOverlayProps {
  world: World;
  currentUser: User | null;
  markers: Marker[];
  config: ConstellationConfig;
  meteorShowerOn: boolean;
  onChangeConfig: (next: ConstellationConfig) => void;
  onToggleMeteorShower: () => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const POETIC_CONSTELLATION_NAMES = [
  '逃离工位座',
  '洱海追风座',
  '深夜看海座',
  '川西银河座',
  '山海同频座',
  '慢行古镇座',
  '星河漫游座',
  '橘子汽水座',
  '永不散场座',
  '落日余晖座',
  '自由旷野座',
  '北纬漫步座',
];

function computeMstEdges(points: { lng: number; lat: number }[]): [number, number][] {
  const n = points.length;
  if (n < 2) return [];
  const inTree = new Array(n).fill(false);
  const edges: [number, number][] = [];
  inTree[0] = true;

  for (let step = 0; step < n - 1; step++) {
    let bestU = -1;
    let bestV = -1;
    let bestDist = Infinity;
    for (let u = 0; u < n; u++) {
      if (!inTree[u]) continue;
      for (let v = 0; v < n; v++) {
        if (inTree[v]) continue;
        const d = Math.hypot(points[u].lng - points[v].lng, points[u].lat - points[v].lat);
        if (d < bestDist) {
          bestDist = d;
          bestU = u;
          bestV = v;
        }
      }
    }
    if (bestU !== -1 && bestV !== -1) {
      inTree[bestV] = true;
      edges.push([bestU, bestV]);
    }
  }
  return edges;
}

export function ConstellationOverlay({
  world,
  currentUser,
  markers,
  config,
  meteorShowerOn,
  onChangeConfig,
  onToggleMeteorShower,
  onClose,
  onToast,
}: ConstellationOverlayProps) {
  const [showPostcard, setShowPostcard] = useState(false);
  const [qrUrl, setQrUrl] = useState('');
  const [cardPng, setCardPng] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [copied, setCopied] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const stars = useMemo(() => {
    const visited = markers.filter((m) => m.status === 'visited');
    const source = visited.length >= 2 ? visited : markers;
    return [...source].sort((a, b) => (a.visitedAt || a.createdAt).localeCompare(b.visitedAt || b.createdAt));
  }, [markers]);

  const uniqueCities = useMemo(() => new Set(stars.map((s) => s.city)).size, [stars]);

  const shareUrl = useMemo(() => {
    const base = window.location.origin;
    if (world.type === 'custom') return `${base}/?world=${encodeURIComponent(world.code)}`;
    const uid = world.owner?.uid || currentUser?.uid || '';
    return uid ? `${base}/?uid=${encodeURIComponent(uid)}` : base;
  }, [world, currentUser]);

  // Play dreamy chord when entering Constellation Mode
  useEffect(() => {
    playConstellationChord(0.11);
  }, []);

  useEffect(() => {
    QRCode.toDataURL(shareUrl, {
      width: 132,
      margin: 1,
      color: { dark: '#060c1f', light: '#ffffff' },
    })
      .then(setQrUrl)
      .catch(() => setQrUrl(''));
  }, [shareUrl]);

  // Project real China coordinates onto clean SVG Astronomical Star Chart (320 x 240)
  const svgChart = useMemo(() => {
    if (stars.length === 0) return { nodes: [], edges: [] as [number, number][] };
    const lngs = stars.map((s) => s.lng);
    const lats = stars.map((s) => s.lat);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const spanLng = Math.max(0.8, maxLng - minLng);
    const spanLat = Math.max(0.6, maxLat - minLat);

    const padX = 44;
    const padY = 38;
    const w = 320 - padX * 2;
    const h = 230 - padY * 2;

    const nodes = stars.map((s, idx) => ({
      id: s.id,
      x: padX + ((s.lng - minLng) / spanLng) * w,
      y: padY + (1 - (s.lat - minLat) / spanLat) * h,
      label: s.town || s.city.replace(/市|地区|自治州/g, ''),
      mag: Math.min(3, 1 + (s.reactions?.beenHereCount || 0) + (s.memoryCount > 0 ? 1 : 0)),
      index: idx,
    }));

    const edges: [number, number][] =
      config.linkStyle === 'mst'
        ? computeMstEdges(stars)
        : stars.slice(0, -1).map((_, idx) => [idx, idx + 1]);

    return { nodes, edges };
  }, [stars, config.linkStyle]);

  useEffect(() => {
    if (!showPostcard || !cardRef.current) return;
    setRendering(true);
    const t = setTimeout(async () => {
      try {
        if (!cardRef.current) return;
        const png = await toPng(cardRef.current, {
          pixelRatio: 2,
          cacheBust: true,
          backgroundColor: '#030714',
        });
        setCardPng(png);
      } catch {
        setCardPng(null);
      } finally {
        setRendering(false);
      }
    }, 180);
    return () => clearTimeout(t);
  }, [showPostcard, config.name, config.linkStyle, qrUrl]);

  const handleRandomName = () => {
    playStarChime(Math.floor(Math.random() * 8), 0.12);
    const candidates = POETIC_CONSTELLATION_NAMES.filter((n) => n !== config.name);
    const picked = candidates[Math.floor(Math.random() * candidates.length)] || '星河漫游座';
    onChangeConfig({ ...config, name: picked });
  };

  const handleCopyText = async () => {
    const text = `✦ 我把在《${world.name}》点亮的 ${stars.length} 颗全球足迹连成了专属星座——「${config.name}」！\n点开看看这片星空，顺便帮我点亮下一颗星 👉 ${shareUrl}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onToast('✦ 专属星座文案与链接已复制！');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast(`分享链接：${shareUrl}`);
    }
  };

  return (
    <>
      {/* Top Floating Astronomical HUD */}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-30 flex justify-center px-3">
        <div className="glass-panel pointer-events-auto flex w-full max-w-xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-300/40 bg-cosmos-950/85 px-3.5 py-2.5 shadow-2xl">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 via-sky-400 to-indigo-500 text-cosmos-950 font-black shadow-star">
              ✦
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <input
                  value={config.name}
                  onChange={(e) => onChangeConfig({ ...config, name: e.target.value.slice(0, 14) })}
                  className="w-36 rounded-lg bg-white/10 px-2 py-0.5 text-sm font-bold text-amber-200 ring-1 ring-amber-300/30 focus:outline-none focus:ring-amber-300 sm:w-44"
                  placeholder="起个星座名..."
                />
                <button
                  onClick={handleRandomName}
                  title="随机灵感星座名"
                  className="rounded-lg bg-white/10 p-1 text-sky-200 hover:bg-white/20 hover:text-amber-200"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-0.5 text-[10px] text-sky-200/75">
                纯深空天文星图视角 · {stars.length} 颗星 · {uniqueCities} 座城连成专属星座
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => playConstellationChord(0.14)}
              title="奏响星图和弦"
              className="rounded-full bg-white/10 p-1.5 text-amber-200 hover:bg-amber-400/20"
            >
              <Volume2 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={onClose}
              title="退出专属星座模式"
              className="rounded-full bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Floating Constellation Toolbar */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-3">
        <div className="glass-panel pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-sky-300/30 bg-cosmos-950/90 px-3 py-2.5 shadow-2xl">
          <div className="flex items-center rounded-xl bg-white/5 p-0.5 text-[11px]">
            <button
              onClick={() => {
                playStarChime(2, 0.1);
                onChangeConfig({ ...config, linkStyle: 'mst' });
              }}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium transition ${
                config.linkStyle === 'mst'
                  ? 'bg-indigo-500/40 text-amber-200 ring-1 ring-amber-300/40'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              星座几何
            </button>
            <button
              onClick={() => {
                playStarChime(4, 0.1);
                onChangeConfig({ ...config, linkStyle: 'chrono' });
              }}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium transition ${
                config.linkStyle === 'chrono'
                  ? 'bg-sky-500/35 text-sky-100 ring-1 ring-sky-300/40'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Route className="h-3.5 w-3.5" />
              时间连线
            </button>
          </div>

          <button
            onClick={() => {
              playStarChime(6, 0.1);
              onToggleMeteorShower();
            }}
            className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              meteorShowerOn
                ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/45'
                : 'bg-white/10 text-slate-300 hover:text-white'
            }`}
          >
            🌠 {meteorShowerOn ? '流星雨已开' : '开启流星雨'}
          </button>

          <button
            onClick={() => {
              playConstellationChord(0.12);
              setShowPostcard(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 via-sky-500 to-indigo-500 px-4 py-1.5 text-xs font-bold text-white shadow-gold hover:brightness-110"
          >
            <Sparkles className="h-3.5 w-3.5" />
            生成天文星图明信片
          </button>
        </div>
      </div>

      {/* Astronomical Star-Chart Postcard Modal */}
      {showPostcard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-cosmos-950/88 p-4 backdrop-blur-md">
          <div className="glass-panel relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl border border-amber-300/35 p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-sm font-bold text-white">✦ 专属天文星图明信片</div>
              <button
                onClick={() => setShowPostcard(false)}
                className="rounded-full bg-white/10 p-1.5 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-2 text-center text-[11px] text-amber-200/90">
              📱 微信内可直接长按下方高清星图保存，发朋友圈 / 小红书超有质感
            </div>

            {cardPng ? (
              <img
                src={cardPng}
                alt={`${config.name}天文星图明信片`}
                className="mx-auto w-full max-w-[350px] rounded-2xl shadow-2xl ring-1 ring-sky-300/30"
              />
            ) : (
              <div className="flex items-center justify-center py-12 text-xs text-sky-200">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {rendering ? '正在绘制专属星座星图...' : '准备中...'}
              </div>
            )}

            <div className="mt-4 flex gap-2">
              {cardPng && (
                <button
                  onClick={() => {
                    const a = document.createElement('a');
                    a.href = cardPng;
                    a.download = `星屿专属星座-${config.name}.png`;
                    a.click();
                    onToast('✦ 天文星图明信片已保存');
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-500 py-2.5 text-xs font-bold text-white shadow-gold"
                >
                  <Download className="h-3.5 w-3.5" />
                  下载 PNG
                </button>
              )}
              <button
                onClick={handleCopyText}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2.5 text-xs font-semibold text-sky-100 ring-1 ring-sky-300/30 hover:bg-white/15"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? '已复制文案' : '复制朋友圈文案'}
              </button>
            </div>

            {/* Offscreen High-Res Star Chart DOM for PNG Render */}
            <div className="pointer-events-none fixed -left-[9999px] top-0">
              <div
                ref={cardRef}
                style={{
                  width: 380,
                  background:
                    'radial-gradient(circle at 50% 22%, #172554 0%, #070e26 55%, #020510 100%)',
                }}
                className="overflow-hidden rounded-3xl border border-amber-200/35 p-5 text-white"
              >
                <div className="flex items-center justify-between text-[10px] tracking-widest text-sky-200/70">
                  <span>STARRY ATLAS · 天文足迹星图</span>
                  <span>NO.{world.code}</span>
                </div>

                <div className="mt-3 text-center">
                  <div className="text-2xl font-black tracking-wider text-amber-200">
                    ✦ {config.name} ✦
                  </div>
                  <div className="mt-0.5 text-[11px] text-sky-200/80">
                    《{world.name}》· {stars.length} 颗主星 · {uniqueCities} 座世界城市
                  </div>
                </div>

                {/* SVG Star Constellation Geometry */}
                <div className="theme-poster-dark relative mt-3 overflow-hidden rounded-2xl border border-sky-300/20 bg-[#030714]/90 p-2">
                  <svg viewBox="0 0 320 230" className="h-52 w-full">
                    {/* Subtle celestial coordinate rings */}
                    <circle
                      cx="160"
                      cy="115"
                      r="96"
                      fill="none"
                      stroke="rgba(125,211,252,0.12)"
                      strokeDasharray="3 4"
                    />
                    <circle
                      cx="160"
                      cy="115"
                      r="56"
                      fill="none"
                      stroke="rgba(125,211,252,0.09)"
                    />
                    <line x1="160" y1="8" x2="160" y2="222" stroke="rgba(125,211,252,0.07)" />
                    <line x1="12" y1="115" x2="308" y2="115" stroke="rgba(125,211,252,0.07)" />

                    {/* Decorative background dust stars */}
                    {Array.from({ length: 34 }).map((_, i) => (
                      <circle
                        key={`bg-${i}`}
                        cx={(i * 97 + 23) % 310 + 5}
                        cy={(i * 59 + 17) % 218 + 6}
                        r={(i % 3) * 0.4 + 0.5}
                        fill={i % 4 === 0 ? '#fde68a' : '#bae6fd'}
                        opacity={0.35 + (i % 4) * 0.12}
                      />
                    ))}

                    {/* Constellation Edges */}
                    {svgChart.edges.map(([u, v], i) => {
                      const a = svgChart.nodes[u];
                      const b = svgChart.nodes[v];
                      if (!a || !b) return null;
                      return (
                        <g key={`edge-${i}`}>
                          <line
                            x1={a.x}
                            y1={a.y}
                            x2={b.x}
                            y2={b.y}
                            stroke="rgba(56,189,248,0.28)"
                            strokeWidth="4"
                          />
                          <line
                            x1={a.x}
                            y1={a.y}
                            x2={b.x}
                            y2={b.y}
                            stroke="#fde68a"
                            strokeWidth="1.4"
                            strokeDasharray={config.linkStyle === 'mst' ? '4 2' : undefined}
                            opacity="0.9"
                          />
                        </g>
                      );
                    })}

                    {/* Constellation Star Nodes */}
                    {svgChart.nodes.map((n) => (
                      <g key={n.id}>
                        <circle cx={n.x} cy={n.y} r={7 + n.mag * 2} fill="rgba(253,224,71,0.18)" />
                        <circle
                          cx={n.x}
                          cy={n.y}
                          r={3 + n.mag * 0.7}
                          fill="#fffbeb"
                          stroke="#fde047"
                          strokeWidth="1.2"
                        />
                        <text
                          x={n.x}
                          y={n.y - 9}
                          textAnchor="middle"
                          fill="#e0f2fe"
                          fontSize="9"
                          fontWeight="600"
                        >
                          {n.label}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>

                {/* Footer QR + Poetic Caption */}
                <div className="mt-3.5 flex items-center justify-between rounded-2xl bg-white/[0.06] p-3">
                  <div className="pr-2">
                    <div className="text-xs font-bold text-amber-200">
                      每一段走过的路，都在世界夜空连成了星座
                    </div>
                    <div className="mt-1 text-[10px] text-sky-200/75">
                      扫码进入《{world.name}》· 一起点亮下一颗星
                    </div>
                  </div>
                  {qrUrl && (
                    <img
                      src={qrUrl}
                      alt="星图二维码"
                      className="h-14 w-14 shrink-0 rounded-xl bg-white p-1"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
