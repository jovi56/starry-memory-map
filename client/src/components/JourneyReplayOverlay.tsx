import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Marker, ReplayRenderState, World } from '../types';
import { computeTravelPersona } from '../data/viralTemplates';
import { CosmicAmbientPad, playConstellationChord, playStarChime } from '../utils/starSound';

interface JourneyReplayOverlayProps {
  world: World;
  markers: Marker[];
  onRenderStateChange: (state: ReplayRenderState | null) => void;
  onOpenPoster: () => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const SPEED_OPTIONS = [
  { value: 0.75, label: '慢赏' },
  { value: 1.0, label: '标准' },
  { value: 1.6, label: '5秒速览' },
];

function parseDateWeight(m: Marker): number {
  const raw = (m.visitedAt || m.createdAt || '').trim();
  if (!raw) return m.id;
  const normalized = raw.replace(/[.年/]/g, '-').replace(/月/g, '-').replace(/日/g, '');
  const parts = normalized.split('-').filter(Boolean);
  if (parts.length >= 1) {
    const y = Number(parts[0]);
    const mo = parts.length >= 2 ? Number(parts[1]) : 1;
    const d = parts.length >= 3 ? Number(parts[2]) : 1;
    if (!Number.isNaN(y) && y > 1900) {
      return new Date(y, Math.max(0, mo - 1), Math.max(1, d)).getTime();
    }
  }
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? m.id : parsed;
}

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function formatStopDate(m: Marker): string {
  if (m.visitedAt && m.visitedAt.trim()) return m.visitedAt.trim();
  if (m.createdAt) return m.createdAt.slice(0, 10);
  return '星光时刻';
}

export function JourneyReplayOverlay({
  world,
  markers,
  onRenderStateChange,
  onOpenPoster,
  onClose,
  onToast,
}: JourneyReplayOverlayProps) {
  // Prefer visited stops in chronological order; gracefully fall back to wishlist if none visited
  const { stops, isWishlistOnly } = useMemo(() => {
    const visited = markers.filter((m) => m.status === 'visited');
    const source = visited.length > 0 ? visited : markers;
    const sorted = [...source].sort((a, b) => {
      const diff = parseDateWeight(a) - parseDateWeight(b);
      return diff !== 0 ? diff : a.id - b.id;
    });
    return { stops: sorted, isWishlistOnly: visited.length === 0 };
  }, [markers]);

  const cumulativeKm = useMemo(() => {
    const arr: number[] = [0];
    for (let i = 1; i < stops.length; i++) {
      arr.push(arr[i - 1] + haversineKm(stops[i - 1], stops[i]));
    }
    return arr;
  }, [stops]);

  const totalKm = useMemo(
    () => Math.round(cumulativeKm[cumulativeKm.length - 1] || 0),
    [cumulativeKm]
  );

  const uniqueCitiesCount = useMemo(
    () => new Set(stops.map((s) => s.city)).size,
    [stops]
  );

  const persona = useMemo(
    () => computeTravelPersona(markers),
    [markers]
  );

  // Auto-select speed so multi-stop journeys feel crisp (around 6-10s by default)
  const [speed, setSpeed] = useState<number>(() => (stops.length >= 6 ? 1.6 : 1.0));
  const [playing, setPlaying] = useState(true);
  const [cleanMode, setCleanMode] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [segmentProgress, setSegmentProgress] = useState(1);
  const [completed, setCompleted] = useState(false);

  const ambientPadRef = useRef<CosmicAmbientPad | null>(null);
  const lastChimeStopRef = useRef<number>(-1);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const rafRef = useRef<number | null>(null);
  const stateRef = useRef({
    index: 0,
    elapsedInStop: 0,
    completed: false,
  });
  const speedRef = useRef(speed);
  speedRef.current = speed;

  // Notify parent map whenever render state updates
  useEffect(() => {
    if (stops.length === 0) return;
    onRenderStateChange({
      active: true,
      stops,
      currentIndex,
      segmentProgress,
      completed,
    });
  }, [stops, currentIndex, segmentProgress, completed, onRenderStateChange]);

  // Manage optional cosmic ambient pad + pentatonic arrival chimes
  useEffect(() => {
    if (!ambientPadRef.current) {
      ambientPadRef.current = new CosmicAmbientPad();
    }
    if (soundEnabled && playing && !completed) {
      ambientPadRef.current.start();
    } else {
      ambientPadRef.current.stop();
    }
    return () => {
      ambientPadRef.current?.stop();
    };
  }, [soundEnabled, playing, completed]);

  useEffect(() => {
    if (!soundEnabledRef.current || stops.length === 0) return;
    if (completed) {
      playConstellationChord(0.13);
      return;
    }
    if (segmentProgress >= 0.85 && lastChimeStopRef.current !== currentIndex) {
      lastChimeStopRef.current = currentIndex;
      playStarChime(currentIndex, 0.14);
    }
  }, [currentIndex, segmentProgress, completed, stops.length]);

  // Clear replay layers on unmount
  useEffect(() => {
    return () => {
      ambientPadRef.current?.stop();
      onRenderStateChange(null);
    };
  }, [onRenderStateChange]);

  // Core 60fps meteor flight & stop dwell animation loop
  useEffect(() => {
    if (!playing || completed || stops.length === 0) return;

    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(80, now - lastTs) * speedRef.current;
      lastTs = now;

      const cur = stateRef.current;
      if (cur.completed) return;

      const isFirst = cur.index === 0;
      const flightMs = isFirst ? 0 : 950;
      const dwellMs = stops.length === 1 ? 2200 : 1200;
      const stopDuration = flightMs + dwellMs;

      cur.elapsedInStop += dt;

      if (cur.elapsedInStop >= stopDuration) {
        if (cur.index + 1 < stops.length) {
          cur.index += 1;
          cur.elapsedInStop = 0;
          setCurrentIndex(cur.index);
          setSegmentProgress(0);
        } else {
          cur.completed = true;
          setSegmentProgress(1);
          setCompleted(true);
          setPlaying(false);
          return;
        }
      } else {
        const prog = flightMs === 0 ? 1 : Math.min(1, cur.elapsedInStop / flightMs);
        setSegmentProgress(prog);
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, completed, stops.length]);

  const handleRestart = () => {
    lastChimeStopRef.current = -1;
    stateRef.current = { index: 0, elapsedInStop: 0, completed: false };
    setCurrentIndex(0);
    setSegmentProgress(1);
    setCompleted(false);
    setPlaying(true);
    if (soundEnabled) playStarChime(0, 0.14);
  };

  const handleJumpToStop = (idx: number) => {
    stateRef.current = { index: idx, elapsedInStop: idx === 0 ? 0 : 950, completed: false };
    setCurrentIndex(idx);
    setSegmentProgress(1);
    setCompleted(false);
  };

  const handleCopyMomentsCopy = async () => {
    const shareUrl =
      world.type === 'custom'
        ? `${window.location.origin}/?world=${world.code}`
        : `${window.location.origin}/?uid=${world.owner?.uid || ''}`;
    const cityPreview = Array.from(new Set(stops.map((s) => s.city.replace(/市|地区|自治州/g, ''))))
      .slice(0, 5)
      .join(' → ');
    const text =
      totalKm > 0
        ? `✨ 在《${world.name}》点亮了 ${uniqueCitiesCount} 座城、跨越 ${totalKm.toLocaleString()} km（${cityPreview}）！\n点开看看我们的足迹星轨，顺便测测我们重合了几个城市 👇\n${shareUrl}`
        : `✨ 我在《${world.name}》点亮了 ${uniqueCitiesCount} 座城的星光坐标（${cityPreview}）！\n来点亮你去过的城市，或帮我补一颗星 👇\n${shareUrl}`;
    try {
      await navigator.clipboard.writeText(text);
      onToast('已复制星轨回放朋友圈文案 + 链接 ✨');
    } catch {
      onToast(`请复制链接分享：${shareUrl}`);
    }
  };

  if (stops.length === 0) {
    return null;
  }

  const activeStop = stops[Math.min(currentIndex, stops.length - 1)];
  const prevKm = currentIndex > 0 ? cumulativeKm[currentIndex - 1] : 0;
  const currKm = cumulativeKm[currentIndex] || 0;
  const liveKm = Math.round(
    completed ? totalKm : prevKm + (currKm - prevKm) * segmentProgress
  );
  const litSoFar = new Set(stops.slice(0, currentIndex + 1).map((s) => s.city)).size;
  const displayQuote =
    activeStop.highlightQuote ||
    activeStop.note ||
    `在 ${activeStop.city}${activeStop.town ? `·${activeStop.town}` : ''} 留下一颗闪亮的星`;
  const beenCount = activeStop.reactions?.beenHereCount || 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Cinema Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="glass-panel pointer-events-auto max-w-[78vw] rounded-2xl border border-amber-300/35 px-3.5 py-2.5 shadow-2xl">
          <div className="flex items-center gap-1.5 text-xs font-bold text-white sm:text-sm">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300 animate-twinkle" />
            <span className="truncate">《{world.name}》· {isWishlistOnly ? '星愿航线' : '足迹星轨'}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-sky-200/90">
            <span className="rounded-full bg-amber-400/15 px-2 py-0.5 font-medium text-amber-200 ring-1 ring-amber-300/30">
              {litSoFar} / {uniqueCitiesCount} 城
            </span>
            {totalKm > 0 && (
              <span className="rounded-full bg-sky-400/15 px-2 py-0.5 font-mono font-semibold text-sky-200 ring-1 ring-sky-300/30">
                {liveKm.toLocaleString()} km
              </span>
            )}
            <span className="text-slate-300">
              第 {Math.min(currentIndex + 1, stops.length)}/{stops.length} 站
            </span>
          </div>
        </div>

        {/* Right Top Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            onClick={() => {
              setSoundEnabled((v) => {
                const next = !v;
                if (next) playStarChime(currentIndex, 0.14);
                return next;
              });
            }}
            title={soundEnabled ? '关闭星铃音效' : '开启八音盒星铃音效'}
            className={`glass-pill flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
              soundEnabled
                ? 'border-amber-300/45 bg-amber-400/15 text-amber-100'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-amber-300" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{soundEnabled ? '星铃音' : '静音'}</span>
          </button>
          <button
            onClick={() => setCleanMode((v) => !v)}
            title={cleanMode ? '显示控制栏' : '纯净录屏模式（适合发朋友圈/小红书）'}
            className={`glass-pill flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              cleanMode
                ? 'border-amber-300/50 bg-amber-400/20 text-amber-100'
                : 'text-sky-100 hover:border-sky-300/50 hover:text-white'
            }`}
          >
            {cleanMode ? <Eye className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5 text-amber-300" />}
            <span className="hidden sm:inline">{cleanMode ? '恢复控制' : '纯净录屏'}</span>
          </button>
          <button
            onClick={onClose}
            title="退出星轨回放"
            className="glass-pill flex h-8 w-8 items-center justify-center rounded-full text-slate-200 transition hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom Area: Floating Memory Subtitle Card OR Grand Finale Card + Playback Bar */}
      <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-2.5 pb-2">
        {completed ? (
          /* Grand Finale Constellation Summary Card */
          <div className="glass-panel replay-card-in pointer-events-auto w-full rounded-3xl border border-amber-300/40 p-4 text-center shadow-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-[11px] font-medium text-amber-200 ring-1 ring-amber-300/35">
              <span>{persona.badge}</span>
              <span>{persona.title}</span>
            </div>
            <h3 className="mt-2 text-base font-bold text-white">
              《{world.name}》星轨点亮完成 ✨
            </h3>
            <p className="mt-1 text-xs text-slate-300">
              {totalKm > 0
                ? `跨越 ${totalKm.toLocaleString()} 公里山海，在 ${uniqueCitiesCount} 座城市留下 ${stops.length} 处星光记忆`
                : `在 ${uniqueCitiesCount} 座城市点亮了 ${stops.length} 处独家星光记忆`}
            </p>

            {!cleanMode && (
              <div className="mt-3.5 grid grid-cols-3 gap-2">
                <button
                  onClick={handleRestart}
                  className="flex items-center justify-center gap-1 rounded-xl border border-sky-300/25 bg-cosmos-900/75 py-2 text-xs font-medium text-sky-100 hover:bg-sky-500/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  重播星轨
                </button>
                <button
                  onClick={() => {
                    onClose();
                    onOpenPoster();
                  }}
                  className="flex items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-amber-500 to-sky-500 py-2 text-xs font-semibold text-white shadow-gold hover:brightness-110"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  生成海报
                </button>
                <button
                  onClick={handleCopyMomentsCopy}
                  className="flex items-center justify-center gap-1 rounded-xl border border-amber-300/35 bg-amber-400/15 py-2 text-xs font-medium text-amber-100 hover:bg-amber-400/25"
                >
                  <Copy className="h-3.5 w-3.5" />
                  复制文案
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Active Stop Floating Memory Quote Card */
          <div
            key={activeStop.id}
            className="glass-panel replay-card-in pointer-events-auto flex w-full items-center gap-3 rounded-2xl border border-sky-300/30 p-3 shadow-2xl"
          >
            {activeStop.coverImage ? (
              <img
                src={activeStop.coverImage}
                alt={activeStop.placeName}
                className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-amber-300/40"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-gradient-to-br from-amber-400/25 to-sky-500/25 text-amber-200 ring-1 ring-amber-300/35">
                <span className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
                  STOP
                </span>
                <span className="text-base font-bold leading-none">
                  {String(currentIndex + 1).padStart(2, '0')}
                </span>
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate text-sm font-bold text-white">
                  {activeStop.city}
                  {activeStop.town ? ` · ${activeStop.town}` : ''}
                </span>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-amber-200">
                  {formatStopDate(activeStop)}
                </span>
                {beenCount > 0 && (
                  <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[10px] text-amber-200">
                    ✨ {beenCount}人也去过
                  </span>
                )}
              </div>
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-sky-100/90">
                “{displayQuote}”
                {activeStop.highlightAuthor && (
                  <span className="ml-1.5 text-[10px] text-slate-400">
                    — {activeStop.highlightAuthor}
                  </span>
                )}
              </p>
            </div>
          </div>
        )}

        {/* Playback Controls Bar (Hidden in Clean Recording Mode) */}
        {!cleanMode && (
          <div className="glass-pill pointer-events-auto flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  if (completed) {
                    handleRestart();
                  } else {
                    setPlaying((p) => !p);
                  }
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-r from-amber-500 to-sky-500 text-white shadow-gold hover:brightness-110"
                title={playing ? '暂停' : '播放'}
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[1px]" />}
              </button>
              <button
                onClick={handleRestart}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white"
                title="重新播放"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Interactive Station Timeline Dots */}
            <div className="flex flex-1 items-center justify-center gap-1.5 overflow-x-auto px-1">
              {stops.map((st, i) => {
                const isPast = i < currentIndex || completed;
                const isCurr = i === currentIndex && !completed;
                return (
                  <button
                    key={st.id}
                    onClick={() => handleJumpToStop(i)}
                    title={`${i + 1}. ${st.city}${st.town ? `·${st.town}` : ''}`}
                    className={`h-2 rounded-full transition-all ${
                      isCurr
                        ? 'w-6 bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.9)]'
                        : isPast
                          ? 'w-2 bg-amber-400/75 hover:bg-amber-300'
                          : 'w-2 bg-slate-500/60 hover:bg-slate-300'
                    }`}
                  />
                );
              })}
            </div>

            {/* Speed Switcher */}
            <div className="flex shrink-0 items-center gap-1 rounded-full bg-cosmos-950/75 p-0.5 text-[10px]">
              {SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setSpeed(opt.value)}
                  className={`rounded-full px-2 py-1 font-medium transition ${
                    speed === opt.value
                      ? 'bg-sky-500/35 text-white ring-1 ring-sky-300/50'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {cleanMode && (
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-cosmos-950/60 px-3 py-1 text-[10px] text-slate-300 backdrop-blur-sm">
            <EyeOff className="h-3 w-3 text-amber-300" />
            <span>星屿记忆地图 · 纯净录屏画幅（点击右上角恢复控制）</span>
          </div>
        )}
      </div>
    </div>
  );
}
