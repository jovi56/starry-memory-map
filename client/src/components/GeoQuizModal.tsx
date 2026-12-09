import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import QRCode from 'qrcode';
import { toPng } from 'html-to-image';
import {
  Award,
  Check,
  Compass,
  Copy,
  Crosshair,
  Download,
  HelpCircle,
  Loader2,
  MapPin,
  RefreshCw,
  Share2,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  QuizLeaderboardEntry,
  QuizQuestion,
  QuizRoundCheckResult,
  User,
  World,
} from '../types';
import type { MapRegionMode } from './ChinaStarMap';
import { gcj02ToWgs84, wgs84ToGcj02 } from '../utils/coordTransform';

interface GeoQuizModalProps {
  world: World;
  currentUser: User | null;
  mapRegion?: MapRegionMode;
  shareCode?: string;
  onClose: () => void;
  onRequireAuth?: (hint: string) => void;
  onToast: (msg: string) => void;
}

interface CompletedRoundRecord {
  question: QuizQuestion;
  guessLng: number;
  guessLat: number;
  usedHint: boolean;
  result: QuizRoundCheckResult;
}

type QuizPhase = 'loading' | 'intro' | 'playing' | 'result';

function getScoreBadgeColor(score: number) {
  if (score >= 900) return 'text-emerald-300 bg-emerald-400/15 ring-emerald-300/40';
  if (score >= 650) return 'text-amber-200 bg-amber-400/15 ring-amber-300/40';
  if (score >= 350) return 'text-sky-200 bg-sky-400/15 ring-sky-300/40';
  return 'text-rose-200 bg-rose-400/15 ring-rose-300/40';
}

function getRankMedal(rank: number) {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return `#${rank}`;
}

export function GeoQuizModal({
  world,
  currentUser,
  mapRegion = 'china',
  shareCode,
  onClose,
  onRequireAuth,
  onToast,
}: GeoQuizModalProps) {
  const isChinaQuiz = mapRegion === 'china';
  const [phase, setPhase] = useState<QuizPhase>('loading');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [maxScore, setMaxScore] = useState(5000);
  const [leaderboard, setLeaderboard] = useState<QuizLeaderboardEntry[]>([]);

  // Active gameplay state
  const [roundIdx, setRoundIdx] = useState(0);
  const [guessCoord, setGuessCoord] = useState<{ lng: number; lat: number } | null>(null);
  const [usedHint, setUsedHint] = useState(false);
  const [checking, setChecking] = useState(false);
  const [roundResult, setRoundResult] = useState<QuizRoundCheckResult | null>(null);
  const [history, setHistory] = useState<CompletedRoundRecord[]>([]);
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);

  // Result & submission state
  const [guestName, setGuestName] = useState(currentUser?.nickname || '');
  const [submitting, setSubmitting] = useState(false);
  const [submittedAttempt, setSubmittedAttempt] = useState<
    (QuizLeaderboardEntry & { totalPlayers: number }) | null
  >(null);

  // Shareable Challenge Poster state
  const [showPoster, setShowPoster] = useState(false);
  const [qrUrl, setQrUrl] = useState('');
  const [posterPng, setPosterPng] = useState<string | null>(null);
  const [renderingPoster, setRenderingPoster] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const posterRef = useRef<HTMLDivElement | null>(null);
  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pinLayerRef = useRef<L.LayerGroup | null>(null);
  const lockedRef = useRef(false);

  const effectiveShareCode = shareCode || (world.type === 'custom' ? world.code : undefined);
  const currentQuestion = questions[roundIdx] || null;
  const totalScore = useMemo(
    () => history.reduce((acc, r) => acc + r.result.score, 0),
    [history]
  );
  const avgDistKm = useMemo(() => {
    if (history.length === 0) return 0;
    const sum = history.reduce((acc, r) => acc + r.result.distanceKm, 0);
    return Number((sum / history.length).toFixed(1));
  }, [history]);

  const challengeShareUrl = useMemo(() => {
    const base = window.location.origin;
    if (world.type === 'custom') {
      return `${base}/?world=${encodeURIComponent(world.code)}&quiz=1`;
    }
    const uid = world.owner?.uid || currentUser?.uid || '';
    return uid ? `${base}/?uid=${encodeURIComponent(uid)}&quiz=1` : `${base}/?quiz=1`;
  }, [world, currentUser]);

  const loadQuizSession = useCallback(async () => {
    setPhase('loading');
    setErrorMsg(null);
    setRoundIdx(0);
    setGuessCoord(null);
    setUsedHint(false);
    setRoundResult(null);
    setHistory([]);
    setSubmittedAttempt(null);
    setShowPoster(false);
    setPosterPng(null);

    try {
      const res = await api.startWorldQuiz(world.id, effectiveShareCode, 5);
      setQuestions(res.questions);
      setMaxScore(res.maxScore);
      setLeaderboard(res.leaderboard);
      setPhase('intro');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '无法加载地理挑战');
      setPhase('intro');
    }
  }, [world.id, effectiveShareCode]);

  useEffect(() => {
    loadQuizSession();
  }, [loadQuizSession]);

  // Generate QR code for challenge URL
  useEffect(() => {
    QRCode.toDataURL(challengeShareUrl, {
      width: 140,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrUrl)
      .catch(() => setQrUrl(''));
  }, [challengeShareUrl]);

  // Keep lockedRef synced so clicks don't move pin after round is revealed
  lockedRef.current = Boolean(roundResult) || checking;

  // Initialize Leaflet map when entering playing phase
  useEffect(() => {
    if (phase !== 'playing') {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        pinLayerRef.current = null;
      }
      return;
    }

    const el = mapDivRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: isChinaQuiz ? [35.4, 104.2] : [22, 105],
      zoom: isChinaQuiz ? 4 : 2,
      minZoom: isChinaQuiz ? 3 : 2,
      maxZoom: 16,
      maxBounds: L.latLngBounds(
        [-85, -1800],
        [85, 1800]
      ),
      maxBoundsViscosity: 0.75,
      worldCopyJump: !isChinaQuiz,
      zoomControl: false,
      attributionControl: false,
    });

    if (isChinaQuiz) {
      L.tileLayer(
        'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}',
        {
          subdomains: ['1', '2', '3', '4'],
          maxZoom: 18,
        }
      ).addTo(map);
    } else {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 18,
          maxNativeZoom: 18,
        }
      ).addTo(map);
    }

    const layer = L.layerGroup().addTo(map);
    pinLayerRef.current = layer;

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (lockedRef.current) return;
      const wrapped = e.latlng.wrap();
      const [wgsLng, wgsLat] = isChinaQuiz
        ? gcj02ToWgs84(wrapped.lng, wrapped.lat)
        : [wrapped.lng, wrapped.lat];
      setGuessCoord({
        lng: Number(wgsLng.toFixed(6)),
        lat: Number(wgsLat.toFixed(6)),
      });
    });

    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 120);

    return () => {
      map.remove();
      mapRef.current = null;
      pinLayerRef.current = null;
    };
  }, [phase, isChinaQuiz]);

  // Render guess pin, real answer pin, and connecting dashed geodesic arc
  useEffect(() => {
    const map = mapRef.current;
    const layer = pinLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    let guessLatLng: [number, number] | null = null;
    if (guessCoord) {
      if (isChinaQuiz) {
        const [gLng, gLat] = wgs84ToGcj02(guessCoord.lng, guessCoord.lat);
        guessLatLng = [gLat, gLng];
      } else {
        guessLatLng = [guessCoord.lat, guessCoord.lng];
      }
      const guessIcon = L.divIcon({
        className: 'leaflet-div-icon',
        html: `
          <div style="position:relative;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;">
            <div style="position:absolute;bottom:calc(100% + 6px);white-space:nowrap;padding:2px 8px;border-radius:9999px;font-size:11px;font-weight:700;background:rgba(14,165,233,0.95);color:#fff;border:1px solid #bae6fd;box-shadow:0 4px 12px rgba(14,165,233,0.6);">
              📍 我的猜测
            </div>
            <div style="width:16px;height:16px;border-radius:9999px;background:#38bdf8;border:3px solid #ffffff;box-shadow:0 0 16px rgba(56,189,248,1);"></div>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      L.marker(guessLatLng, { icon: guessIcon, zIndexOffset: 500 }).addTo(layer);
    }

    if (roundResult && guessLatLng) {
      let ansLatLng: [number, number];
      if (isChinaQuiz) {
        const [aLng, aLat] = wgs84ToGcj02(roundResult.answer.lng, roundResult.answer.lat);
        ansLatLng = [aLat, aLng];
      } else {
        ansLatLng = [roundResult.answer.lat, roundResult.answer.lng];
      }

      // Connecting glowing dashed arc line
      L.polyline([guessLatLng, ansLatLng], {
        color: '#f59e0b',
        weight: 6,
        opacity: 0.25,
        interactive: false,
      }).addTo(layer);
      L.polyline([guessLatLng, ansLatLng], {
        color: '#fde68a',
        weight: 2.5,
        dashArray: '7 7',
        opacity: 0.95,
        interactive: false,
      }).addTo(layer);

      const safePlace = roundResult.answer.placeName
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      const ansIcon = L.divIcon({
        className: 'leaflet-div-icon',
        html: `
          <div style="position:relative;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;">
            <div style="position:absolute;bottom:calc(100% + 7px);white-space:nowrap;padding:3px 10px;border-radius:9999px;font-size:11px;font-weight:700;background:linear-gradient(135deg,#f59e0b,#ea580c);color:#fff;border:1px solid #fef3c7;box-shadow:0 4px 16px rgba(245,158,11,0.75);">
              ⭐ ${safePlace}
            </div>
            <div style="position:relative;width:20px;height:20px;display:flex;align-items:center;justify-content:center;">
              <span style="position:absolute;inset:-8px;border-radius:9999px;background:rgba(251,191,36,0.35);animation:pulseRing 2s infinite;"></span>
              <span style="width:14px;height:14px;border-radius:9999px;background:#fef08a;border:2.5px solid #ffffff;box-shadow:0 0 18px rgba(251,191,36,1);"></span>
            </div>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      L.marker(ansLatLng, { icon: ansIcon, zIndexOffset: 900 }).addTo(layer);

      const bounds = L.latLngBounds([guessLatLng, ansLatLng]);
      map.fitBounds(bounds, { padding: [55, 55], maxZoom: 11, animate: true, duration: 0.75 });
    }
  }, [guessCoord, roundResult, isChinaQuiz]);

  const handleConfirmGuess = async () => {
    if (!currentQuestion || !guessCoord || checking || roundResult) return;
    setChecking(true);
    try {
      const res = await api.checkQuizRound(world.id, {
        markerId: currentQuestion.markerId,
        guessLng: guessCoord.lng,
        guessLat: guessCoord.lat,
        usedHint,
        shareCode: effectiveShareCode,
      });
      setRoundResult(res);
      setHistory((prev) => [
        ...prev,
        {
          question: currentQuestion,
          guessLng: guessCoord.lng,
          guessLat: guessCoord.lat,
          usedHint,
          result: res,
        },
      ]);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '校验猜测失败');
    } finally {
      setChecking(false);
    }
  };

  const submitScoresToBoard = useCallback(
    async (records: CompletedRoundRecord[], nameOverride?: string) => {
      if (records.length === 0 || submitting) return;
      setSubmitting(true);
      try {
        const res = await api.submitQuizAttempt(world.id, {
          playerName: nameOverride || currentUser?.nickname || guestName.trim() || '神秘星旅人',
          avatarColor: currentUser?.avatarColor,
          shareCode: effectiveShareCode,
          guesses: records.map((r) => ({
            markerId: r.question.markerId,
            guessLng: r.guessLng,
            guessLat: r.guessLat,
            usedHint: r.usedHint,
          })),
        });
        setSubmittedAttempt(res.attempt);
        setLeaderboard(res.leaderboard);
        onToast(`🏆 战绩已上榜！当前第 ${res.attempt.rank} 名`);
      } catch (err) {
        onToast(err instanceof Error ? err.message : '提交排行榜失败');
      } finally {
        setSubmitting(false);
      }
    },
    [world.id, currentUser, guestName, effectiveShareCode, submitting, onToast]
  );

  const handleNextRound = () => {
    if (roundIdx + 1 < questions.length) {
      setRoundIdx((i) => i + 1);
      setGuessCoord(null);
      setUsedHint(false);
      setRoundResult(null);
      mapRef.current?.flyTo(isChinaQuiz ? [35.4, 104.2] : [22, 105], isChinaQuiz ? 4 : 2, { duration: 0.6 });
    } else {
      setPhase('result');
      // Auto-submit for logged-in users or if guest already entered a name
      if (currentUser || guestName.trim()) {
        submitScoresToBoard(history);
      }
    }
  };

  // Render PNG poster when user opens poster preview
  useEffect(() => {
    if (!showPoster || !posterRef.current) return;
    setRenderingPoster(true);
    const timer = setTimeout(async () => {
      try {
        if (!posterRef.current) return;
        const png = await toPng(posterRef.current, {
          pixelRatio: 2,
          cacheBust: true,
          backgroundColor: '#050b1f',
        });
        setPosterPng(png);
      } catch {
        setPosterPng(null);
      } finally {
        setRenderingPoster(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [showPoster, submittedAttempt, qrUrl]);

  const handleCopyChallenge = async () => {
    const scoreText =
      phase === 'result'
        ? `我在《${world.name}》地理挑战里拿了 ${totalScore}/${maxScore} 分（平均误差 ${avgDistKm} km），获评「${
            submittedAttempt?.title || '星空挑战者'
          }」！`
        : `我把《${world.name}》的真实足迹藏进世界星空地图了，敢来猜猜这是哪儿吗？`;
    const fullCopy = `${scoreText}\n点击直接开猜上榜 👉 ${challengeShareUrl}`;
    try {
      await navigator.clipboard.writeText(fullCopy);
      setCopiedLink(true);
      onToast('🎯 挑战链接与朋友圈文案已复制！快发群里考考好友');
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      onToast(`复制失败，请手动分享链接：${challengeShareUrl}`);
    }
  };

  const handleDownloadPoster = () => {
    if (!posterPng) return;
    const a = document.createElement('a');
    a.href = posterPng;
    a.download = `星屿地理挑战-${world.name}-${totalScore}分.png`;
    a.click();
    onToast('战绩海报已保存 ✨');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-cosmos-950/85 p-2 backdrop-blur-md sm:p-4">
      <div className="glass-panel relative flex h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-sky-300/30 shadow-2xl">
        {/* Top Bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-sky-300/15 bg-cosmos-950/75 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-indigo-500 text-cosmos-950 shadow-gold">
              <Compass className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                <span className="truncate">猜猜这是哪儿 · 星屿地理挑战</span>
                {phase === 'playing' && (
                  <span className="shrink-0 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200 ring-1 ring-amber-300/40">
                    第 {roundIdx + 1}/{questions.length} 题
                  </span>
                )}
              </div>
              <div className="truncate text-[11px] text-sky-200/75">
                题库来自《{world.name}》真实足迹 · 误差越小分数越高
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {phase === 'playing' && (
              <div className="rounded-full bg-cosmos-900/90 px-2.5 py-1 text-xs font-bold text-amber-300 ring-1 ring-amber-300/30">
                {totalScore} 分
              </div>
            )}
            <button
              onClick={handleCopyChallenge}
              title="复制挑战链接发群里"
              className="flex items-center gap-1 rounded-full bg-sky-400/15 px-2.5 py-1.5 text-[11px] font-medium text-sky-200 ring-1 ring-sky-300/30 hover:bg-sky-400/25"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Share2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{copiedLink ? '已复制' : '考考好友'}</span>
            </button>
            <button
              onClick={onClose}
              className="rounded-full bg-white/10 p-1.5 text-slate-300 hover:bg-white/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Phase 0: Loading */}
        {phase === 'loading' && (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-sky-200">
            <Loader2 className="h-7 w-7 animate-spin text-amber-300" />
            <div className="text-sm">正在从《{world.name}》抽取神秘坐标线索...</div>
          </div>
        )}

        {/* Phase 1: Intro Lobby & Leaderboard */}
        {phase === 'intro' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {errorMsg ? (
              <div className="mx-auto max-w-md rounded-2xl bg-rose-500/10 p-6 text-center ring-1 ring-rose-400/30">
                <div className="text-sm font-semibold text-rose-200">{errorMsg}</div>
                <p className="mt-2 text-xs text-slate-400">
                  先在地图上点亮至少 2 个地点（也可以用「📸 相册一键点亮」快速导入），就能生成专属地理挑战题库！
                </p>
                <button
                  onClick={onClose}
                  className="mt-4 rounded-xl bg-white/10 px-4 py-2 text-xs text-white hover:bg-white/20"
                >
                  返回地图去点亮
                </button>
              </div>
            ) : (
              <div className="mx-auto max-w-xl space-y-5">
                {/* Hero Banner */}
                <div className="relative overflow-hidden rounded-3xl border border-amber-300/30 bg-gradient-to-br from-indigo-950/90 via-cosmos-900/95 to-sky-950/90 p-5 text-center shadow-star">
                  <div className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-3 py-1 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-300/35">
                    <Sparkles className="h-3.5 w-3.5" />
                    熟人版全球 GeoGuessr · 满分为 {maxScore} 分
                  </div>
                  <h3 className="mt-3 text-xl font-bold text-white">
                    你有多了解《{world.name}》的足迹？
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    系统已自动隐藏地名，保留回忆金句、照片与时间线索。共{' '}
                    <span className="font-bold text-amber-200">{questions.length} 题</span>
                    ，在世界星空地图上扎针猜位置，误差 ≤10km 直接拿 1000 满分！
                  </p>

                  {!currentUser && (
                    <div className="mx-auto mt-4 max-w-xs">
                      <input
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        maxLength={16}
                        placeholder="填个昵称冲上排行榜（选填）"
                        className="w-full rounded-xl bg-cosmos-950/80 px-3.5 py-2 text-center text-xs text-white placeholder-slate-400 ring-1 ring-sky-300/25 focus:outline-none focus:ring-amber-300/60"
                      />
                    </div>
                  )}

                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      onClick={() => setPhase('playing')}
                      className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-indigo-500 px-7 py-3 text-sm font-bold text-white shadow-gold transition hover:scale-[1.02] hover:brightness-110"
                    >
                      <Crosshair className="h-4 w-4" />
                      立即开猜 ({questions.length} 题)
                    </button>
                    <button
                      onClick={handleCopyChallenge}
                      className="flex items-center gap-1.5 rounded-2xl bg-white/10 px-4 py-3 text-xs font-semibold text-sky-100 ring-1 ring-sky-300/25 hover:bg-white/15"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      发群里考考大家
                    </button>
                  </div>
                </div>

                {/* Live Leaderboard */}
                <div className="rounded-3xl bg-cosmos-950/70 p-4 ring-1 ring-sky-300/15">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                      <Trophy className="h-4 w-4 text-amber-300" />
                      最懂 TA 排行榜
                    </div>
                    <span className="text-[11px] text-slate-400">
                      共 {leaderboard.length} 次挑战记录
                    </span>
                  </div>

                  {leaderboard.length === 0 ? (
                    <div className="rounded-2xl bg-white/5 py-6 text-center text-xs text-slate-400">
                      还没有人挑战过这个世界，快来抢占榜一宝座 👑
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {leaderboard.slice(0, 8).map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-2 rounded-2xl bg-white/[0.04] px-3 py-2 ring-1 ring-white/5"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="w-6 text-center text-xs font-bold text-amber-200">
                              {getRankMedal(entry.rank)}
                            </span>
                            <div
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                              style={{ background: entry.avatarColor }}
                            >
                              {entry.playerName.slice(0, 1)}
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-white">
                                {entry.playerName}
                              </div>
                              <div className="truncate text-[10px] text-slate-400">
                                {entry.title} · 平均误差 {entry.avgDistanceKm} km
                              </div>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="text-sm font-bold text-amber-300">
                              {entry.score}
                            </div>
                            <div className="text-[10px] text-slate-500">/{entry.maxScore}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Phase 2: Active GeoGuessr Gameplay */}
        {phase === 'playing' && currentQuestion && (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Top Clue Card */}
            <div className="shrink-0 border-b border-sky-300/15 bg-cosmos-900/80 px-3.5 py-2.5 sm:px-4">
              <div className="flex items-start gap-3">
                {currentQuestion.photoUrl ? (
                  <button
                    onClick={() => setZoomPhoto(currentQuestion.photoUrl)}
                    className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-xl ring-1 ring-amber-300/40 sm:h-20 sm:w-20"
                    title="点击查看大图线索"
                  >
                    <img
                      src={currentQuestion.photoUrl}
                      alt="地点照片线索"
                      className="h-full w-full object-cover transition group-hover:scale-105"
                    />
                    <span className="absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-center text-[9px] text-white">
                      放大线索
                    </span>
                  </button>
                ) : (
                  <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-gradient-to-br from-indigo-900/90 to-cosmos-950 text-amber-300 ring-1 ring-sky-300/25 sm:h-16 sm:w-16">
                    <MapPin className="h-5 w-5" />
                    <span className="mt-0.5 text-[9px] text-sky-200">神秘坐标</span>
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="rounded-full bg-sky-400/15 px-2 py-0.5 font-medium text-sky-200">
                      {currentQuestion.authorNickname} 的
                      {currentQuestion.status === 'visited' ? '足迹回忆' : '想去愿望'}
                    </span>
                    {currentQuestion.monthHint && (
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-slate-300">
                        🗓 {currentQuestion.monthHint}
                      </span>
                    )}
                    {currentQuestion.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-indigo-400/15 px-2 py-0.5 text-indigo-200"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>

                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-100 sm:text-sm">
                    “{roundResult ? roundResult.answer.quote || currentQuestion.redactedQuote : currentQuestion.redactedQuote}”
                  </p>

                  {/* Optional Province Hint */}
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    {usedHint ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-200 ring-1 ring-amber-300/35">
                        💡 提示：{currentQuestion.hintText}（本题 -150 分）
                      </span>
                    ) : !roundResult ? (
                      <button
                        onClick={() => setUsedHint(true)}
                        className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-0.5 text-[11px] text-slate-300 ring-1 ring-white/10 hover:bg-amber-400/15 hover:text-amber-200"
                      >
                        <HelpCircle className="h-3 w-3" />
                        偷看省份提示 (-150分)
                      </button>
                    ) : (
                      <span className="text-[11px] text-amber-200">
                        ⭐ 真实坐标：{roundResult.answer.province} · {roundResult.answer.placeName}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Starry China Map */}
            <div className="relative min-h-0 flex-1">
              <div
                ref={mapDivRef}
                className="starry-leaflet-container map-theme-starry h-full w-full"
              />

              {/* Subtle floating instruction when no pin placed */}
              {!guessCoord && !roundResult && (
                <div className="pointer-events-none absolute inset-x-0 top-3 z-[500] flex justify-center px-3">
                  <div className="glass-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-sky-100">
                    👆 点击世界地图任意位置扎下你的猜测坐标（可双指/滚轮放大）
                  </div>
                </div>
              )}

              {/* Round Reveal Banner Overlay */}
              {roundResult && (
                <div className="absolute inset-x-3 bottom-3 z-[600] mx-auto max-w-lg">
                  <div className="glass-panel rounded-2xl border border-amber-300/40 p-3.5 shadow-2xl">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${getScoreBadgeColor(
                              roundResult.score
                            )}`}
                          >
                            +{roundResult.score} 分
                          </span>
                          <span className="text-xs font-semibold text-white">
                            误差 {roundResult.distanceKm} km
                          </span>
                        </div>
                        <div className="mt-1 truncate text-xs text-amber-200">
                          ⭐ 揭晓：{roundResult.answer.province} · {roundResult.answer.placeName}
                        </div>
                      </div>
                      <button
                        onClick={handleNextRound}
                        className="shrink-0 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-500 px-4 py-2 text-xs font-bold text-white shadow-gold hover:brightness-110"
                      >
                        {roundIdx + 1 < questions.length ? '下一题 →' : '查看战绩 🏆'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Confirm Guess Action Bar */}
              {!roundResult && (
                <div className="absolute inset-x-3 bottom-3 z-[600] flex justify-center">
                  <button
                    disabled={!guessCoord || checking}
                    onClick={handleConfirmGuess}
                    className="flex w-full max-w-sm items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 via-indigo-500 to-amber-500 py-3 text-sm font-bold text-white shadow-star transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {checking ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        正在测算星图误差...
                      </>
                    ) : guessCoord ? (
                      <>
                        <Crosshair className="h-4 w-4" />
                        锁定猜测！（{guessCoord.lng.toFixed(2)}°E, {guessCoord.lat.toFixed(2)}°N）
                      </>
                    ) : (
                      '请先点击地图扎下猜测坐标'
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Phase 3: Final Score, Persistent Leaderboard & Shareable Poster */}
        {phase === 'result' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            <div className="mx-auto max-w-xl space-y-4">
              {/* Score Summary Card */}
              <div className="rounded-3xl border border-amber-300/35 bg-gradient-to-br from-indigo-950/90 via-cosmos-900 to-cosmos-950 p-5 text-center shadow-star">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-200 ring-1 ring-amber-300/35">
                  <Award className="h-3.5 w-3.5" />
                  {submittedAttempt?.title ||
                    (totalScore / maxScore >= 0.75
                      ? '✨ 默契星旅人 · 懂你没商量'
                      : '🧭 星空同频挑战者')}
                </div>

                <div className="mt-3 flex items-baseline justify-center gap-1.5">
                  <span className="bg-gradient-to-r from-amber-200 via-yellow-300 to-sky-300 bg-clip-text text-5xl font-black text-transparent">
                    {totalScore}
                  </span>
                  <span className="text-sm font-semibold text-slate-400">/ {maxScore}</span>
                </div>

                <div className="mt-2 flex items-center justify-center gap-4 text-xs text-sky-200/85">
                  <span>平均误差 {avgDistKm} km</span>
                  {submittedAttempt && (
                    <span className="font-bold text-amber-300">
                      🏆 榜单第 {submittedAttempt.rank} / {submittedAttempt.totalPlayers} 名
                    </span>
                  )}
                </div>

                {/* Guest nickname submit box if not yet submitted */}
                {!submittedAttempt && (
                  <div className="mx-auto mt-4 flex max-w-sm gap-2">
                    <input
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      maxLength={16}
                      placeholder="输入你的昵称登记到排行榜"
                      className="flex-1 rounded-xl bg-cosmos-950/85 px-3 py-2 text-xs text-white placeholder-slate-400 ring-1 ring-sky-300/30 focus:outline-none focus:ring-amber-300"
                    />
                    <button
                      disabled={submitting}
                      onClick={() => submitScoresToBoard(history, guestName.trim() || '神秘星旅人')}
                      className="shrink-0 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-cosmos-950 hover:bg-amber-400 disabled:opacity-50"
                    >
                      {submitting ? '提交中...' : '登记上榜'}
                    </button>
                  </div>
                )}

                {/* Action buttons */}
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  <button
                    onClick={() => setShowPoster((v) => !v)}
                    className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-500 px-4 py-2.5 text-xs font-bold text-white shadow-gold hover:brightness-110"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {showPoster ? '收起战绩海报' : '生成朋友圈战绩海报'}
                  </button>
                  <button
                    onClick={handleCopyChallenge}
                    className="flex items-center gap-1.5 rounded-xl bg-sky-500/20 px-4 py-2.5 text-xs font-semibold text-sky-100 ring-1 ring-sky-300/35 hover:bg-sky-500/30"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    复制挑战链接
                  </button>
                  <button
                    onClick={loadQuizSession}
                    className="flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-medium text-slate-200 hover:bg-white/15"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    再来一局
                  </button>
                </div>
              </div>

              {/* Shareable WeChat Poster Section */}
              {showPoster && (
                <div className="rounded-3xl bg-cosmos-950/80 p-4 ring-1 ring-amber-300/30">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="text-xs font-semibold text-amber-200">
                      📱 微信内可直接长按下方图片保存发朋友圈
                    </div>
                    {posterPng && (
                      <button
                        onClick={handleDownloadPoster}
                        className="flex items-center gap-1 rounded-full bg-amber-400/20 px-3 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-400/30"
                      >
                        <Download className="h-3 w-3" />
                        下载 PNG
                      </button>
                    )}
                  </div>

                  {posterPng ? (
                    <img
                      src={posterPng}
                      alt="星屿地理挑战战绩海报"
                      className="mx-auto w-full max-w-[340px] rounded-2xl shadow-2xl ring-1 ring-sky-300/25"
                    />
                  ) : (
                    <div className="flex items-center justify-center py-8 text-xs text-sky-200">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {renderingPoster ? '正在渲染高清星图海报...' : '准备中...'}
                    </div>
                  )}

                  {/* Offscreen / DOM Poster Template Source */}
                  <div className="pointer-events-none fixed -left-[9999px] top-0">
                    <div
                      ref={posterRef}
                      style={{
                        width: 380,
                        background:
                          'radial-gradient(circle at 20% 10%, #1e3a8a 0%, #09132e 52%, #040814 100%)',
                      }}
                      className="overflow-hidden rounded-3xl border border-amber-300/40 p-5 text-white"
                    >
                      <div className="flex items-center justify-between text-[11px] text-sky-200/80">
                        <span>✦ 星屿记忆地图 · 地理挑战赛</span>
                        <span>《{world.name}》</span>
                      </div>
                      <div className="mt-4 text-center">
                        <div className="inline-block rounded-full bg-amber-400/20 px-3 py-1 text-[11px] font-bold text-amber-200">
                          {submittedAttempt?.title || '✨ 星空地理挑战者'}
                        </div>
                        <div className="mt-2 text-5xl font-black text-amber-300">
                          {totalScore}
                          <span className="ml-1 text-base font-medium text-slate-400">
                            /{maxScore}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-sky-200">
                          挑战者：{submittedAttempt?.playerName || currentUser?.nickname || guestName || '神秘星旅人'} · 平均误差 {avgDistKm} km
                          {submittedAttempt ? ` · 第 ${submittedAttempt.rank} 名` : ''}
                        </div>
                      </div>

                      <div className="mt-4 space-y-1.5 rounded-2xl bg-black/35 p-3">
                        {history.map((h, i) => (
                          <div
                            key={h.question.markerId}
                            className="flex items-center justify-between text-[11px]"
                          >
                            <span className="truncate text-slate-200">
                              {i + 1}. {h.result.answer.placeName}
                            </span>
                            <span className="shrink-0 font-semibold text-amber-200">
                              +{h.result.score} ({h.result.distanceKm}km)
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 flex items-center justify-between rounded-2xl bg-white/10 p-3">
                        <div className="pr-2">
                          <div className="text-xs font-bold text-white">扫码来猜猜这是哪儿</div>
                          <div className="mt-0.5 text-[10px] text-sky-200/80">
                            敢不敢来刷榜，看看谁最懂我的旅行轨迹？
                          </div>
                        </div>
                        {qrUrl && (
                          <img
                            src={qrUrl}
                            alt="挑战二维码"
                            className="h-16 w-16 shrink-0 rounded-xl bg-white p-1"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Round-by-Round Breakdown */}
              <div className="rounded-3xl bg-cosmos-950/70 p-4 ring-1 ring-sky-300/15">
                <div className="mb-2.5 text-xs font-bold text-white">本局 5 题复盘</div>
                <div className="space-y-2">
                  {history.map((h, i) => (
                    <div
                      key={h.question.markerId}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-white/[0.04] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-white">
                          {i + 1}. {h.result.answer.province} · {h.result.answer.placeName}
                        </div>
                        <div className="truncate text-[11px] text-slate-400">
                          误差 {h.result.distanceKm} km {h.usedHint ? '· 用过省份提示' : ''}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${getScoreBadgeColor(
                          h.result.score
                        )}`}
                      >
                        +{h.result.score}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Updated World Leaderboard */}
              <div className="rounded-3xl bg-cosmos-950/70 p-4 ring-1 ring-sky-300/15">
                <div className="mb-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <Trophy className="h-4 w-4 text-amber-300" />
                    《{world.name}》最懂 TA 排行榜
                  </div>
                  {!currentUser && onRequireAuth && (
                    <button
                      onClick={() =>
                        onRequireAuth(
                          `1 秒取个昵称即可加入《${world.name}》共建地图，并生成你自己的地理挑战题库 ✨`
                        )
                      }
                      className="text-[11px] font-semibold text-amber-300 hover:underline"
                    >
                      我也来出题 →
                    </button>
                  )}
                </div>
                <div className="space-y-1.5">
                  {leaderboard.slice(0, 10).map((entry) => {
                    const isMine = submittedAttempt && entry.id === submittedAttempt.id;
                    return (
                      <div
                        key={entry.id}
                        className={`flex items-center justify-between gap-2 rounded-2xl px-3 py-2 ${
                          isMine
                            ? 'bg-amber-400/15 ring-1 ring-amber-300/45'
                            : 'bg-white/[0.04] ring-1 ring-white/5'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="w-6 text-center text-xs font-bold text-amber-200">
                            {getRankMedal(entry.rank)}
                          </span>
                          <div
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                            style={{ background: entry.avatarColor }}
                          >
                            {entry.playerName.slice(0, 1)}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-white">
                              {entry.playerName}{' '}
                              {isMine && (
                                <span className="ml-1 rounded bg-amber-400/30 px-1.5 py-0.5 text-[9px] text-amber-100">
                                  本次
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[10px] text-slate-400">
                              {entry.title} · 平均误差 {entry.avgDistanceKm} km
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-sm font-bold text-amber-300">{entry.score}</div>
                          <div className="text-[10px] text-slate-500">/{entry.maxScore}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Fullscreen Photo Clue Zoom Lightbox */}
      {zoomPhoto && (
        <div
          onClick={() => setZoomPhoto(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
        >
          <img
            src={zoomPhoto}
            alt="放大线索图"
            className="max-h-[85vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
          />
          <button
            onClick={() => setZoomPhoto(null)}
            className="fixed right-5 top-5 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  );
}
