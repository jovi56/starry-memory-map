import { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import QRCode from 'qrcode';
import { Check, Copy, Download, HeartHandshake, Plus, RefreshCw, Sparkles, X } from 'lucide-react';
import type { Marker, User, World } from '../types';
import {
  POPULAR_CHINA_CITIES,
  computeFootprintOverlap,
  normalizeCityShort,
  projectChinaPoint,
} from '../data/viralTemplates';

interface OverlapCompareModalProps {
  world: World;
  markers: Marker[];
  currentUser: User | null;
  myVisitedCities: string[];
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function OverlapCompareModal({
  world,
  markers,
  currentUser,
  myVisitedCities,
  onClose,
  onToast,
}: OverlapCompareModalProps) {
  const hostName = world.owner?.nickname || world.name;

  const hostVisitedMarkers = useMemo(
    () => markers.filter((m) => m.status === 'visited'),
    [markers]
  );

  const hostCities = useMemo(() => {
    const map = new Map<string, { city: string; lng: number; lat: number }>();
    for (const m of hostVisitedMarkers) {
      const k = normalizeCityShort(m.city);
      if (k && !map.has(k)) {
        map.set(k, { city: m.city, lng: m.lng, lat: m.lat });
      }
    }
    return Array.from(map.values());
  }, [hostVisitedMarkers]);

  const [step, setStep] = useState<'pick' | 'result'>('pick');
  const [myName, setMyName] = useState(currentUser?.nickname || '我');
  const [selectedCities, setSelectedCities] = useState<string[]>(() => {
    const initial = new Set<string>();
    for (const c of myVisitedCities) initial.add(c);
    return Array.from(initial);
  });
  const [customCityInput, setCustomCityInput] = useState('');

  const [qrUrl, setQrUrl] = useState('');
  const [posterImage, setPosterImage] = useState('');
  const [rendering, setRendering] = useState(false);
  const posterRef = useRef<HTMLDivElement | null>(null);

  const selectedKeySet = useMemo(
    () => new Set(selectedCities.map((c) => normalizeCityShort(c))),
    [selectedCities]
  );

  const toggleCity = (city: string) => {
    const key = normalizeCityShort(city);
    setSelectedCities((prev) => {
      const exists = prev.some((c) => normalizeCityShort(c) === key);
      if (exists) return prev.filter((c) => normalizeCityShort(c) !== key);
      return [...prev, city];
    });
  };

  const handleAddCustomCity = () => {
    const clean = customCityInput.trim();
    if (!clean) return;
    const key = normalizeCityShort(clean);
    if (!selectedKeySet.has(key)) {
      setSelectedCities((prev) => [...prev, clean]);
    }
    setCustomCityInput('');
  };

  const overlap = useMemo(
    () =>
      computeFootprintOverlap(
        hostCities.map((h) => h.city),
        selectedCities
      ),
    [hostCities, selectedCities]
  );

  const shareUrl = useMemo(() => {
    const param =
      world.type === 'custom'
        ? `world=${world.code}`
        : `uid=${world.owner?.uid || currentUser?.uid || ''}`;
    return `${window.location.origin}/?${param}`;
  }, [world, currentUser]);

  useEffect(() => {
    QRCode.toDataURL(shareUrl, {
      width: 132,
      margin: 1,
      color: { dark: '#e0f2fe', light: '#060c1f' },
    })
      .then(setQrUrl)
      .catch(() => {});
  }, [shareUrl]);

  // Build plotted dots for dual-color mini constellation SVG
  const mapDots = useMemo(() => {
    const coordLookup = new Map<string, { lng: number; lat: number }>();
    for (const p of POPULAR_CHINA_CITIES) {
      coordLookup.set(normalizeCityShort(p.city), { lng: p.lng, lat: p.lat });
    }
    for (const h of hostCities) {
      coordLookup.set(normalizeCityShort(h.city), { lng: h.lng, lat: h.lat });
    }

    const dots: { label: string; x: number; y: number; kind: 'shared' | 'host' | 'me' }[] = [];
    const pushList = (list: string[], kind: 'shared' | 'host' | 'me') => {
      for (const c of list) {
        const coord = coordLookup.get(normalizeCityShort(c));
        if (!coord) continue;
        const pt = projectChinaPoint(coord.lng, coord.lat);
        dots.push({ label: normalizeCityShort(c), x: pt.x, y: pt.y, kind });
      }
    };
    pushList(overlap.hostOnly, 'host');
    pushList(overlap.myOnly, 'me');
    pushList(overlap.shared, 'shared');
    return dots;
  }, [hostCities, overlap]);

  const sharedDots = mapDots.filter((d) => d.kind === 'shared');

  const renderPosterImage = async () => {
    if (!posterRef.current) return;
    setRendering(true);
    try {
      const dataUrl = await toPng(posterRef.current, {
        cacheBust: true,
        pixelRatio: 2.5,
        backgroundColor: '#040814',
      });
      setPosterImage(dataUrl);
    } catch {
      // fallback to live DOM card
    } finally {
      setRendering(false);
    }
  };

  useEffect(() => {
    if (step !== 'result') return;
    setPosterImage('');
    const t = setTimeout(() => {
      renderPosterImage();
    }, 180);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, qrUrl]);

  const handleCopyMomentsText = () => {
    const sharedText =
      overlap.shared.length > 0
        ? `共同点亮了 ${overlap.shared.slice(0, 4).map(normalizeCityShort).join('、')}`
        : '星轨正准备第一次交汇';
    const nextWish =
      overlap.hostOnly.length > 0
        ? `，准备去打卡 TA 安利的 ${normalizeCityShort(overlap.hostOnly[0])}`
        : '';
    const text = `✨ 测了我和「${hostName}」的星空足迹重合度：${overlap.percent}%（${overlap.bondTitle}）！我们${sharedText}${nextWish}。你也来测测和我的重合度 👉 ${shareUrl}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    onToast('已复制朋友圈文案 + 链接，快去粘贴晒图吧 ✨');
  };

  const handleDownload = async () => {
    let url = posterImage;
    if (!url && posterRef.current) {
      url = await toPng(posterRef.current, {
        cacheBust: true,
        pixelRatio: 2.5,
        backgroundColor: '#040814',
      });
    }
    if (!url) return;
    const a = document.createElement('a');
    a.download = `足迹重合度-${myName}x${hostName}-${overlap.percent}%.png`;
    a.href = url;
    a.click();
    onToast('已保存双人足迹对比海报 ✨');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-md">
      <div className="w-full max-w-md my-auto">
        {step === 'pick' ? (
          <div className="glass-panel rounded-3xl p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                  <HeartHandshake className="h-4 w-4" />
                  10 秒测测你们的足迹羁绊
                </div>
                <h3 className="mt-1 text-base font-bold text-white">
                  测测你和 {hostName} 的足迹重合度
                </h3>
              </div>
              <button
                onClick={onClose}
                className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* My Nickname */}
            <div className="mt-3">
              <label className="mb-1 block text-[11px] text-slate-400">海报上显示你的昵称</label>
              <input
                type="text"
                maxLength={16}
                value={myName}
                onChange={(e) => setMyName(e.target.value)}
                placeholder="输入你的昵称"
                className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-2 text-xs text-white outline-none focus:border-sky-400/60"
              />
            </div>

            {/* Host's Lit Cities (1-tap tick!) */}
            {hostCities.length > 0 && (
              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-amber-200">
                    ① {hostName} 点亮过的城市（勾选你也去过的）
                  </span>
                  <span className="text-[11px] text-slate-400">已中 {overlap.shared.length} 座</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {hostCities.map((h) => {
                    const checked = selectedKeySet.has(normalizeCityShort(h.city));
                    return (
                      <button
                        key={h.city}
                        type="button"
                        onClick={() => toggleCity(h.city)}
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                          checked
                            ? 'bg-gradient-to-r from-amber-500/40 to-orange-500/35 text-amber-100 ring-1 ring-amber-300/60 shadow-gold'
                            : 'bg-cosmos-950/75 text-slate-300 ring-1 ring-sky-400/20 hover:ring-amber-300/40'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3 text-amber-300" />}
                        {normalizeCityShort(h.city)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Popular China Cities */}
            <div className="mt-4">
              <div className="mb-1.5 text-xs font-medium text-sky-200">
                ② 你还去过哪些城市？（选填，用来互相安利）
              </div>
              <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto pr-1">
                {POPULAR_CHINA_CITIES.filter(
                  (p) => !hostCities.some((h) => normalizeCityShort(h.city) === normalizeCityShort(p.city))
                ).map((p) => {
                  const checked = selectedKeySet.has(normalizeCityShort(p.city));
                  return (
                    <button
                      key={p.city}
                      type="button"
                      onClick={() => toggleCity(p.city)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] transition ${
                        checked
                          ? 'bg-indigo-500/35 text-indigo-100 ring-1 ring-indigo-300/60'
                          : 'bg-cosmos-950/65 text-slate-400 ring-1 ring-white/10 hover:text-slate-200'
                      }`}
                    >
                      {checked && <Check className="h-2.5 w-2.5" />}
                      {normalizeCityShort(p.city)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom City Input */}
            <div className="mt-3 flex gap-1.5">
              <input
                type="text"
                value={customCityInput}
                onChange={(e) => setCustomCityInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomCity();
                  }
                }}
                placeholder="没找到？手动输入你去过的城市/古镇..."
                className="flex-1 rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-1.5 text-xs text-white outline-none focus:border-sky-400/50"
              />
              <button
                type="button"
                onClick={handleAddCustomCity}
                className="flex items-center gap-1 rounded-xl bg-sky-500/20 px-3 py-1.5 text-xs text-sky-200 hover:bg-sky-500/35"
              >
                <Plus className="h-3.5 w-3.5" />
                添加
              </button>
            </div>

            {/* Live Teaser & Generate */}
            <div className="mt-4 flex items-center justify-between rounded-2xl bg-cosmos-950/75 px-3.5 py-2.5 ring-1 ring-sky-400/15">
              <div className="text-xs text-slate-300">
                已选 <strong className="text-sky-300">{selectedCities.length}</strong> 城 · 共同点亮{' '}
                <strong className="text-amber-300">{overlap.shared.length}</strong> 城
              </div>
              <div className="text-xs font-bold text-amber-200">实时重合度 {overlap.percent}%</div>
            </div>

            <button
              type="button"
              disabled={selectedCities.length === 0}
              onClick={() => setStep('result')}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-pink-500 to-indigo-500 py-3 text-sm font-semibold text-white shadow-star transition hover:brightness-110 disabled:opacity-40"
            >
              <Sparkles className="h-4 w-4" />
              生成双人足迹重合度海报
            </button>
          </div>
        ) : (
          <div>
            {/* Top Toolbar */}
            <div className="mb-2.5 flex items-center justify-between">
              <button
                onClick={() => setStep('pick')}
                className="flex items-center gap-1 rounded-full border border-sky-400/25 bg-cosmos-900/90 px-3 py-1 text-xs text-sky-200 hover:text-white"
              >
                <RefreshCw className="h-3 w-3" />
                重新勾选城市
              </button>
              <button
                onClick={onClose}
                className="rounded-full bg-white/10 p-1.5 text-slate-200 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Off-screen / Source DOM Poster for html-to-image */}
            <div className={posterImage ? 'pointer-events-none fixed -left-[9999px] top-0 w-[370px]' : ''}>
              <div
                ref={posterRef}
                className="relative overflow-hidden rounded-3xl border border-amber-300/35 p-5 text-white shadow-2xl"
                style={{
                  background:
                    'radial-gradient(circle at 82% 14%, rgba(251, 191, 36, 0.28) 0%, rgba(168, 85, 247, 0.22) 38%, rgba(6, 12, 31, 0.99) 78%)',
                }}
              >
                <div className="flex items-center justify-between text-[11px] text-sky-200/85">
                  <span className="flex items-center gap-1 font-medium">
                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                    星屿足迹重合度报告
                  </span>
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px]">
                    {world.name}
                  </span>
                </div>

                {/* Big Percentage + Bond Title */}
                <div className="mt-4 flex items-end justify-between">
                  <div>
                    <div className="text-xs text-slate-300">
                      <span className="font-semibold text-white">{myName || '我'}</span> ×{' '}
                      <span className="font-semibold text-amber-200">{hostName}</span>
                    </div>
                    <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-300/40">
                      ★ {overlap.bondTitle}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="bg-gradient-to-r from-amber-200 via-pink-200 to-sky-200 bg-clip-text text-4xl font-black leading-none text-transparent">
                      {overlap.percent}%
                    </div>
                    <div className="mt-1 text-[10px] text-slate-400">星轨重合指数</div>
                  </div>
                </div>

                {/* Dual-Color Mini Constellation Map */}
                <div className="mt-4 rounded-2xl border border-sky-300/20 bg-cosmos-950/75 p-2.5">
                  <svg viewBox="0 0 320 190" className="h-36 w-full">
                    <defs>
                      <radialGradient id="ovGlow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#fde047" stopOpacity="0.95" />
                        <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                      </radialGradient>
                    </defs>
                    {/* Subtle Grid & Starry Sky */}
                    <circle cx="48" cy="36" r="1" fill="#94a3b8" opacity="0.4" />
                    <circle cx="268" cy="28" r="1.2" fill="#38bdf8" opacity="0.5" />
                    <circle cx="150" cy="22" r="1" fill="#fff" opacity="0.35" />
                    <circle cx="290" cy="145" r="1" fill="#fbbf24" opacity="0.4" />
                    {/* Subtle world graticule & simplified continent silhouettes */}
                    <line x1="12" y1="95" x2="308" y2="95" stroke="rgba(125,211,252,0.12)" strokeDasharray="3 4" />
                    <line x1="160" y1="12" x2="160" y2="178" stroke="rgba(125,211,252,0.12)" strokeDasharray="3 4" />
                    <g fill="rgba(56,189,248,0.08)" stroke="rgba(125,211,252,0.24)" strokeWidth="0.9">
                      <path d="M26,35 Q56,22 92,39 Q106,58 88,80 Q72,92 88,110 Q108,126 96,158 Q82,168 74,146 Q66,118 58,98 Q38,78 26,35 Z" />
                      <path d="M144,33 Q174,24 196,43 Q188,70 198,96 Q194,135 174,151 Q154,133 148,98 Q136,70 144,33 Z" />
                      <path d="M196,35 Q246,20 292,43 Q296,76 274,100 Q242,110 214,98 Q192,78 196,35 Z" />
                      <path d="M254,125 Q278,119 292,137 Q286,155 262,151 Q248,141 254,125 Z" />
                    </g>
                    {/* Constellation lines between shared cities */}
                    {sharedDots.length >= 2 &&
                      sharedDots.slice(0, -1).map((d, i) => (
                        <line
                          key={i}
                          x1={d.x}
                          y1={d.y * 0.85}
                          x2={sharedDots[i + 1].x}
                          y2={sharedDots[i + 1].y * 0.85}
                          stroke="rgba(251,191,36,0.55)"
                          strokeWidth="1.2"
                          strokeDasharray="3 2"
                        />
                      ))}
                    {/* Plotted Cities */}
                    {mapDots.map((d, idx) => {
                      const cy = d.y * 0.85;
                      if (d.kind === 'shared') {
                        return (
                          <g key={`s-${idx}`}>
                            <circle cx={d.x} cy={cy} r="10" fill="url(#ovGlow)" />
                            <circle cx={d.x} cy={cy} r="3.5" fill="#fef08a" stroke="#fff" strokeWidth="1" />
                            <text x={d.x} y={cy - 6} textAnchor="middle" fill="#fef08a" fontSize="8" fontWeight="700">
                              {d.label}
                            </text>
                          </g>
                        );
                      }
                      const fill = d.kind === 'host' ? '#38bdf8' : '#c084fc';
                      return (
                        <g key={`o-${idx}`}>
                          <circle cx={d.x} cy={cy} r="2.6" fill={fill} opacity="0.88" />
                          <text x={d.x} y={cy - 4.5} textAnchor="middle" fill={fill} fontSize="7" opacity="0.9">
                            {d.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                  <div className="mt-1 flex items-center justify-center gap-3 text-[10px] text-slate-400">
                    <span className="flex items-center gap-1 text-amber-200">
                      <span className="h-2 w-2 rounded-full bg-amber-300" />
                      共同点亮({overlap.shared.length})
                    </span>
                    <span className="flex items-center gap-1 text-sky-300">
                      <span className="h-2 w-2 rounded-full bg-sky-400" />
                      {hostName}去过({overlap.hostOnly.length})
                    </span>
                    <span className="flex items-center gap-1 text-purple-300">
                      <span className="h-2 w-2 rounded-full bg-purple-400" />
                      我去过({overlap.myOnly.length})
                    </span>
                  </div>
                </div>

                {/* Comparison Summary */}
                <p className="mt-3 rounded-xl bg-cosmos-900/70 px-3 py-2 text-[11px] leading-relaxed text-slate-200">
                  “{overlap.bondDesc}”
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
                  <div className="rounded-xl bg-amber-400/10 p-2 ring-1 ring-amber-300/25">
                    <div className="font-semibold text-amber-200">共同点亮</div>
                    <div className="mt-1 text-slate-200">
                      {overlap.shared.length > 0
                        ? overlap.shared.slice(0, 5).map(normalizeCityShort).join(' · ')
                        : '等你一起点亮第一座城'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-sky-400/10 p-2 ring-1 ring-sky-300/25">
                    <div className="font-semibold text-sky-200">下一站互相安利</div>
                    <div className="mt-1 text-slate-200">
                      {overlap.hostOnly.length > 0
                        ? overlap.hostOnly.slice(0, 4).map(normalizeCityShort).join(' · ')
                        : overlap.myOnly.length > 0
                          ? overlap.myOnly.slice(0, 4).map(normalizeCityShort).join(' · ')
                          : '全被你们走遍啦！'}
                    </div>
                  </div>
                </div>

                {/* Footer QR */}
                <div className="mt-4 flex items-center justify-between border-t border-sky-300/15 pt-3">
                  <div>
                    <div className="text-xs font-semibold text-white">扫码测测你和我们的重合度</div>
                    <div className="mt-0.5 text-[10px] text-sky-200/80">
                      {world.type === 'custom'
                        ? `星屿世界码 ${world.code} · 一起共建`
                        : `搜索 UID ${world.owner?.uid || ''} 访问星图`}
                    </div>
                  </div>
                  {qrUrl && (
                    <div className="shrink-0 rounded-xl bg-cosmos-950 p-1 ring-1 ring-sky-400/30">
                      <img src={qrUrl} alt="二维码" className="h-12 w-12 rounded-lg" />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Rendered High-Res PNG for WeChat Long-Press Save */}
            {posterImage && (
              <div className="overflow-hidden rounded-3xl shadow-2xl ring-1 ring-amber-300/30">
                <img
                  src={posterImage}
                  alt="双人足迹重合度海报"
                  className="block w-full select-all"
                />
              </div>
            )}

            <div className="mt-2.5 text-center text-[11px] text-amber-200/90">
              {rendering ? '正在渲染高清微信海报...' : '📱 微信内请直接长按上方海报保存到相册发朋友圈'}
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                onClick={handleCopyMomentsText}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-sky-400/30 bg-cosmos-900/90 py-2.5 text-xs font-semibold text-sky-100 hover:bg-sky-500/20"
              >
                <Copy className="h-3.5 w-3.5" />
                复制朋友圈文案
              </button>
              <button
                onClick={handleDownload}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-500 via-sky-500 to-indigo-500 py-2.5 text-xs font-semibold text-white shadow-star hover:brightness-110"
              >
                <Download className="h-3.5 w-3.5" />
                保存高清 PNG
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
