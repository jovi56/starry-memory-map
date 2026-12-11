import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Compass,
  Globe2,
  Hash,
  Heart,
  Info,
  MapPin,
  Palette,
  Plus,
  Search,
  Share2,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { getWorldTemplateConfig } from '../data/viralTemplates';
import type { PlazaWorldCard, User, World } from '../types';
import { useAppTheme } from '../utils/theme';
import { getThemeToastMessage, ThemeSwitcher } from './ThemeSwitcher';
import { UserAvatar } from './UserAvatar';

interface HomePlazaViewProps {
  currentUser: User;
  myMainWorld: World | null;
  customWorlds: World[];
  refreshKey: number;
  onEnterMainWorld: () => void;
  onEnterPlazaWorld: (card: PlazaWorldCard) => void;
  onOpenShareWorld: (world: World | null, initialTab?: 'plaza' | 'friends' | 'link') => void;
  onOpenCreateWorld: () => void;
  onJoinByCode: (code: string) => void;
  onToast: (msg: string) => void;
}

function formatRelativeTime(isoLike?: string): string {
  if (!isoLike) return '刚刚';
  const normalized = isoLike.includes('T') ? isoLike : isoLike.replace(' ', 'T');
  const parsed = Date.parse(normalized);
  if (Number.isNaN(parsed)) return isoLike.slice(5, 16);
  const diffSec = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
  if (diffSec < 60) return '刚刚';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}分钟前`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}小时前`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay}天前`;
  return isoLike.slice(0, 10);
}

const CARD_PALETTES: Record<string, { bg: string; glow: string; chip: string }> = {
  'nebula-gold': {
    bg: 'linear-gradient(165deg, #4b3e33 0%, #3a312b 48%, #25201d 100%)',
    glow: 'radial-gradient(circle at 78% 18%, rgba(251, 191, 36, 0.34), transparent 56%)',
    chip: 'border-amber-200/25 bg-amber-300/15 text-amber-100',
  },
  'aurora-violet': {
    bg: 'linear-gradient(165deg, #2d2647 0%, #241f3a 48%, #181527 100%)',
    glow: 'radial-gradient(circle at 80% 18%, rgba(167, 139, 250, 0.35), transparent 56%)',
    chip: 'border-violet-200/25 bg-violet-300/15 text-violet-100',
  },
  'deep-cyan': {
    bg: 'linear-gradient(165deg, #1b3b4b 0%, #162e3d 50%, #101f2b 100%)',
    glow: 'radial-gradient(circle at 76% 18%, rgba(56, 189, 248, 0.36), transparent 56%)',
    chip: 'border-sky-200/25 bg-sky-300/15 text-sky-100',
  },
  'sunset-coral': {
    bg: 'linear-gradient(165deg, #4f3139 0%, #3c262f 50%, #241920 100%)',
    glow: 'radial-gradient(circle at 80% 18%, rgba(251, 146, 60, 0.36), transparent 56%)',
    chip: 'border-rose-200/25 bg-rose-300/15 text-rose-100',
  },
  'nebula-blue': {
    bg: 'linear-gradient(165deg, #1f2e4d 0%, #18233c 50%, #111829 100%)',
    glow: 'radial-gradient(circle at 78% 16%, rgba(96, 197, 255, 0.34), transparent 56%)',
    chip: 'border-sky-200/25 bg-sky-300/15 text-sky-100',
  },
};

function getCardPalette(coverTheme?: string, template?: string) {
  if (coverTheme && CARD_PALETTES[coverTheme]) return CARD_PALETTES[coverTheme];
  if (template === 'graduation') return CARD_PALETTES['nebula-gold'];
  if (template === 'treasure') return CARD_PALETTES['deep-cyan'];
  if (template === 'couple') return CARD_PALETTES['sunset-coral'];
  if (template === 'wishlist_pool') return CARD_PALETTES['aurora-violet'];
  return CARD_PALETTES['nebula-blue'];
}

function getMainPrivacyLabel(privacy?: string) {
  if (privacy === 'public') return '全部人可见';
  if (privacy === 'mutual_friends') return '仅共同好友';
  if (privacy === 'private') return '仅自己可见';
  return '好友可见';
}

export function HomePlazaView({
  currentUser,
  myMainWorld,
  customWorlds,
  refreshKey,
  onEnterMainWorld,
  onEnterPlazaWorld,
  onOpenShareWorld,
  onOpenCreateWorld,
  onJoinByCode,
  onToast,
}: HomePlazaViewProps) {
  const { theme: activeThemeMeta } = useAppTheme();

  const [plazaTab, setPlazaTab] = useState<'all' | 'friends' | 'mine'>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [themeOpen, setThemeOpen] = useState(false);
  const [openInfoWorldId, setOpenInfoWorldId] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [myMainCard, setMyMainCard] = useState<PlazaWorldCard | null>(null);
  const [cards, setCards] = useState<PlazaWorldCard[]>([]);
  const [pendingFriendUids, setPendingFriendUids] = useState<Record<string, boolean>>({});
  const [failedImgs, setFailedImgs] = useState<Record<string, boolean>>({});
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const markImgFailed = useCallback((src: string) => {
    if (!src) return;
    setFailedImgs((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  }, []);

  const loadPlaza = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getPlazaWorlds({
        tab: plazaTab,
        q: searchQuery.trim() || undefined,
      });
      setMyMainCard(res.myMainCard || null);
      setCards(res.worlds || []);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '加载广场卡片失败');
    } finally {
      setLoading(false);
    }
  }, [plazaTab, searchQuery, onToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadPlaza();
    }, searchQuery.trim() ? 220 : 0);
    return () => window.clearTimeout(timer);
  }, [loadPlaza, refreshKey, searchQuery]);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 60);
    }
  }, [searchOpen]);

  const handleToggleLike = async (e: React.MouseEvent, card: PlazaWorldCard) => {
    e.stopPropagation();
    const optimisticLiked = !card.likedByMe;
    const optimisticCount = Math.max(0, (card.likeCount || 0) + (optimisticLiked ? 1 : -1));
    setCards((prev) =>
      prev.map((item) =>
        item.id === card.id
          ? { ...item, likedByMe: optimisticLiked, likeCount: optimisticCount }
          : item
      )
    );
    try {
      const res = await api.toggleWorldLike(card.id);
      setCards((prev) =>
        prev.map((item) =>
          item.id === card.id
            ? { ...item, likedByMe: res.liked, likeCount: res.likeCount }
            : item
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : '操作失败');
      loadPlaza();
    }
  };

  const handleQuickAddFriend = async (e: React.MouseEvent, uid: string, nickname: string) => {
    e.stopPropagation();
    if (!uid || pendingFriendUids[uid]) return;
    setPendingFriendUids((prev) => ({ ...prev, [uid]: true }));
    try {
      await api.sendFriendRequest(uid);
      setCards((prev) =>
        prev.map((c) =>
          c.owner?.uid === uid ? { ...c, friendStatus: 'outgoing' } : c
        )
      );
      onToast(`已向 ${nickname} 发送星旅好友申请 ✨`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '发送好友申请失败');
    } finally {
      setPendingFriendUids((prev) => ({ ...prev, [uid]: false }));
    }
  };

  const handleCopyWorldCode = (e: React.MouseEvent, card: PlazaWorldCard) => {
    e.stopPropagation();
    setOpenInfoWorldId(null);
    const url = `${window.location.origin}/?world=${card.code}`;
    const text = `✨ 在星屿卡片广场发现一个超棒的共建世界「${card.name}」！点进来一起探索 👉 ${url} （世界码：${card.code}）`;
    navigator.clipboard?.writeText(text).catch(() => {});
    onToast(`已复制「${card.name}」邀请链接（ID ${card.code}）✨`);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (/^\d{6}$/.test(trimmed)) {
      onJoinByCode(trimmed);
    }
  };

  const mainStats = myMainCard || myMainWorld;
  const mainValidPhotos = (myMainCard?.previewPhotos || []).filter((src) => src && !failedImgs[src]);
  const mainBackdropCandidate = currentUser.coverUrl || mainValidPhotos[0] || '';
  const mainBackdropPhoto =
    mainBackdropCandidate && !failedImgs[mainBackdropCandidate] ? mainBackdropCandidate : '';
  const showMainHeroCard = !searchQuery.trim() && plazaTab !== 'friends';

  return (
    <div
      className="relative z-10 h-full w-full overflow-y-auto pb-24"
      onClick={() => {
        if (openInfoWorldId !== null) setOpenInfoWorldId(null);
        if (themeOpen) setThemeOpen(false);
      }}
    >
      {/* Top Sticky Plaza Header (Reference Tara-style layout) */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-cosmos-950/75 px-4 pb-3 pt-3.5 backdrop-blur-xl">
        <div className="mx-auto max-w-xl">
          <div className="relative flex items-center justify-between gap-2">
            {/* Left Bold Editorial Title */}
            <div className="flex items-baseline gap-2.5">
              <h1 className="text-[1.45rem] font-bold tracking-tight text-white">推荐</h1>
              <span className="hidden text-xs text-slate-400 sm:inline">星屿卡片广场</span>
            </div>

            {/* Center Brand Pill (opens quick theme switcher) */}
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setThemeOpen((v) => !v)}
                aria-label="切换页面风格主题"
                className="glass-pill celestial-transition flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold text-white hover:border-sky-300/50"
              >
                <span
                  className="theme-preserve-white flex h-6 w-6 items-center justify-center rounded-full text-xs shadow-sm"
                  style={{
                    background: `linear-gradient(135deg, ${activeThemeMeta.preview.accent}, ${activeThemeMeta.preview.accent2})`,
                  }}
                >
                  ✦
                </span>
                <span>星屿</span>
                <Palette className="h-3.5 w-3.5 text-sky-300" />
              </button>

              {themeOpen && (
                <div className="absolute left-1/2 top-12 z-50 -translate-x-1/2 rounded-2xl bg-cosmos-900 shadow-2xl">
                  <ThemeSwitcher
                    variant="popover"
                    onSelect={(opt) => {
                      setThemeOpen(false);
                      onToast(getThemeToastMessage(opt.key));
                    }}
                    onClose={() => setThemeOpen(false)}
                  />
                </div>
              )}
            </div>

            {/* Right Quick Actions: Search & Publish/Share */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSearchOpen((v) => !v)}
                aria-label="搜索广场世界或ID码"
                className={`glass-pill flex h-9 w-9 items-center justify-center rounded-full transition ${
                  searchOpen || searchQuery.trim()
                    ? 'border-sky-300/60 bg-sky-500/20 text-sky-200'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => onOpenShareWorld(null, 'plaza')}
                className="flex h-9 items-center gap-1 rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 px-3 text-xs font-semibold text-white shadow-star transition hover:brightness-110"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">发布世界</span>
              </button>
            </div>
          </div>

          {/* Sub-navigation Pills: 推荐广场 | 好友分享 | 我的自定义 */}
          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { key: 'all', label: '广场推荐' },
                  { key: 'friends', label: '好友分享' },
                  { key: 'mine', label: `我的世界 (${customWorlds.length})` },
                ] as const
              ).map((item) => {
                const active = plazaTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setPlazaTab(item.key)}
                    className={`celestial-transition rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                      active
                        ? 'bg-sky-500/25 text-white ring-1 ring-sky-300/45'
                        : 'bg-white/[0.05] text-slate-400 hover:bg-white/[0.1] hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={onOpenCreateWorld}
              className="text-xs font-medium text-amber-300 hover:text-amber-200"
            >
              + 建新世界
            </button>
          </div>

          {/* Collapsible Search & 6-Digit Code Join Bar */}
          {searchOpen && (
            <form onSubmit={handleSearchSubmit} className="mt-2.5 flex items-center gap-2">
              <div className="flex flex-1 items-center gap-2 rounded-2xl border border-sky-400/25 bg-cosmos-900/90 px-3.5 py-2">
                <Search className="h-4 w-4 shrink-0 text-sky-300" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索广场世界、城市、作者或输入 6 位世界码..."
                  className="flex-1 bg-transparent text-xs text-white placeholder-slate-400 outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {/^\d{6}$/.test(searchQuery.trim()) && (
                <button
                  type="submit"
                  className="flex shrink-0 items-center gap-1 rounded-2xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white shadow-gold"
                >
                  <Hash className="h-3.5 w-3.5" />
                  直达加入
                </button>
              )}
            </form>
          )}
        </div>
      </header>

      {/* Vertical Feed Stream */}
      <main className="mx-auto max-w-xl space-y-6 px-4 pt-4">
        {/* TOP FIRST CARD: Enter My Main World Hero Card */}
        {showMainHeroCard && (
          <section aria-label="我的主世界入口卡片">
            {/* Author Row above Hero Card */}
            <div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <UserAvatar
                  nickname={currentUser.nickname}
                  avatarColor={currentUser.avatarColor}
                  avatarUrl={currentUser.avatarUrl}
                  className="h-11 w-11 ring-2 ring-sky-300/35"
                  textClassName="text-sm font-bold"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[15px] font-semibold text-white">
                      {currentUser.nickname}
                    </span>
                    <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-medium text-sky-200 ring-1 ring-sky-400/30">
                      我的主世界
                    </span>
                  </div>
                  <div className="text-xs text-slate-400">
                    星屿号 {currentUser.uid} · {getMainPrivacyLabel(currentUser.mainWorldPrivacy)}
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-slate-300">
                个人星图
              </span>
            </div>

            {/* Hero Editorial Card */}
            <div
              role="button"
              tabIndex={0}
              onClick={onEnterMainWorld}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onEnterMainWorld();
                }
              }}
              className="plaza-card theme-poster-dark celestial-transition group cursor-pointer hover:scale-[1.005]"
              style={{
                background: 'linear-gradient(160deg, #1b2d52 0%, #13203d 52%, #0c1429 100%)',
              }}
            >
              {/* Atmospheric Cover / Star Constellation Backdrop */}
              {mainBackdropPhoto ? (
                <>
                  <img
                    src={mainBackdropPhoto}
                    alt=""
                    aria-hidden="true"
                    onError={() => markImgFailed(mainBackdropPhoto)}
                    className="pointer-events-none absolute inset-x-0 top-0 h-52 w-full object-cover opacity-55 blur-[1.5px] transition duration-500 group-hover:scale-105"
                  />
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(12,20,41,0.28) 0%, rgba(16,28,54,0.82) 45%, rgba(12,20,41,0.96) 100%)',
                    }}
                  />
                </>
              ) : (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(circle at 82% 18%, rgba(251, 191, 36, 0.28), transparent 46%), radial-gradient(circle at 18% 24%, rgba(56, 189, 248, 0.28), transparent 52%)',
                  }}
                />
              )}

              {/* Decorative subtle constellation lines */}
              <svg
                className="pointer-events-none absolute right-3 top-3 h-28 w-44 opacity-40"
                viewBox="0 0 180 110"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M16 74 L58 46 L104 58 L142 22 L166 42"
                  stroke="rgba(186,230,253,0.55)"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
                <circle cx="16" cy="74" r="3" fill="#7dd3fc" />
                <circle cx="58" cy="46" r="4" fill="#fde047" />
                <circle cx="104" cy="58" r="3" fill="#7dd3fc" />
                <circle cx="142" cy="22" r="4.5" fill="#fbbf24" />
                <circle cx="166" cy="42" r="2.5" fill="#bae6fd" />
              </svg>

              <div className="relative z-10 p-5 pt-7">
                {/* Top Right Mini Tag */}
                <div className="mb-6 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/25 bg-sky-400/15 px-3 py-1 text-[11px] font-semibold text-sky-100 backdrop-blur-md">
                    <Globe2 className="h-3.5 w-3.5 text-amber-300" />
                    专属星空版图
                  </span>
                  <span className="rounded-full bg-black/30 px-2.5 py-1 text-[11px] font-medium text-amber-200 backdrop-blur-md">
                    点亮 {mainStats?.litCities ?? 0} 座城
                  </span>
                </div>

                {/* Editorial Slash Headline */}
                <div className="flex items-center gap-2">
                  <span className="text-xl font-light text-amber-300/90">/</span>
                  <h2 className="truncate text-lg font-bold tracking-tight text-white">
                    {mainStats?.name || `${currentUser.nickname}的主世界`}
                  </h2>
                </div>

                {/* Dashed Timeline Body */}
                <div className="ml-1.5 mt-3 border-l-[1.5px] border-dashed border-white/25 pl-4">
                  <p className="line-clamp-2 text-[14px] leading-relaxed text-slate-100/90">
                    {currentUser.bio ||
                      myMainCard?.latestMemory?.content ||
                      '点击进入你的主世界星空地图，点亮去过的城镇街道、珍藏旅途照片与心愿坐标 ✨'}
                  </p>

                  {/* Photo Thumbnails OR Recent Lit Cities Strip */}
                  {mainValidPhotos.length > 0 ? (
                    <div className="mt-3.5 flex items-center gap-2.5 overflow-x-auto pb-1">
                      {mainValidPhotos.slice(0, 3).map((src, idx) => (
                        <img
                          key={`${src}-${idx}`}
                          src={src}
                          alt="回忆预览"
                          onError={() => markImgFailed(src)}
                          className="h-20 w-20 shrink-0 rounded-2xl object-cover ring-1 ring-white/20 shadow-lg"
                        />
                      ))}
                    </div>
                  ) : (
                    myMainCard &&
                    myMainCard.previewCities.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {myMainCard.previewCities.slice(0, 4).map((p) => (
                          <span
                            key={p.id}
                            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.08] px-2.5 py-1.5 text-xs text-slate-100 backdrop-blur-sm"
                          >
                            <MapPin
                              className={`h-3 w-3 ${
                                p.status === 'visited' ? 'text-amber-300' : 'text-sky-300'
                              }`}
                            />
                            <span className="max-w-[115px] truncate">
                              {p.town ? `${p.city.replace(/市$/, '')}·${p.town.split('·')[0]}` : p.city}
                            </span>
                          </span>
                        ))}
                      </div>
                    )
                  )}

                  <div className="mt-3 text-xs text-slate-300/80">
                    {mainStats?.visitedCount ?? 0} 处已点亮 · {mainStats?.wishlistCount ?? 0} 个想去 ·{' '}
                    {myMainCard?.memoryCount ?? 0} 条回忆
                  </div>
                </div>

                {/* Bottom Dual Pill Actions (Reference-style) */}
                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEnterMainWorld();
                    }}
                    className="plaza-card-pill flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2.5 text-[13px] font-semibold text-white transition sm:text-sm"
                  >
                    <Compass className="h-4 w-4 shrink-0 text-amber-300" />
                    <span className="truncate">进入我的主世界 ...</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenShareWorld(null, 'plaza');
                    }}
                    className="plaza-card-pill flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2.5 text-[13px] font-medium text-sky-100 transition sm:text-sm"
                  >
                    <Sparkles className="h-4 w-4 shrink-0 text-sky-300" />
                    <span>分享世界</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Section Divider Label */}
        <div className="flex items-center justify-between px-1 pt-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>
              {plazaTab === 'mine'
                ? '我参与的自定义世界'
                : plazaTab === 'friends'
                  ? '好友分享到广场的世界'
                  : '广场上的自定义世界'}
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            {loading ? '正在刷新...' : `${cards.length} 个世界`}
          </span>
        </div>

        {/* Feed Cards List */}
        {loading && cards.length === 0 ? (
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-72 animate-pulse rounded-[28px] border border-white/10 bg-cosmos-900/60"
              />
            ))}
          </div>
        ) : cards.length === 0 ? (
          <div className="glass-panel rounded-3xl px-5 py-10 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-sky-500/15 text-sky-300">
              <Globe2 className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-white">
              {searchQuery.trim()
                ? '没有找到匹配的广场世界'
                : plazaTab === 'friends'
                  ? '好友们还没有发布自定义世界到广场'
                  : plazaTab === 'mine'
                    ? '你还没有创建或加入自定义世界'
                    : '广场暂时还没有分享的世界'}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {searchQuery.trim()
                ? '试试换个城市名、世界名称，或输入 6 位数字世界码直接加入'
                : '创建一个专属自定义世界，选择发布到广场或分享给好友一起点亮！'}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onOpenCreateWorld}
                className="rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-star"
              >
                + 创建自定义世界
              </button>
              {plazaTab !== 'all' && (
                <button
                  type="button"
                  onClick={() => setPlazaTab('all')}
                  className="rounded-full bg-white/10 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/15"
                >
                  去逛广场推荐
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-7">
            {cards.map((card) => {
              const palette = getCardPalette(card.coverTheme, card.template);
              const tpl = getWorldTemplateConfig(card.template);
              const cardValidPhotos = (card.previewPhotos || []).filter(
                (src) => src && !failedImgs[src]
              );
              const coverCandidate = card.plazaCoverUrl || cardValidPhotos[0] || '';
              const coverImg =
                coverCandidate && !failedImgs[coverCandidate] ? coverCandidate : '';
              const owner = card.owner;
              const isInfoOpen = openInfoWorldId === card.id;
              const totalSpots = (card.visitedCount || 0) + (card.wishlistCount || 0);
              const storyCopy =
                card.plazaTagline ||
                card.latestMemory?.content ||
                card.description ||
                '点击进入这个自定义世界，查看大家点亮的城镇故事与旅行心愿 ✨';

              return (
                <article key={card.id} className="relative">
                  {/* Author Header Row (Tara Reference Layout) */}
                  <div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="relative shrink-0">
                        <UserAvatar
                          nickname={owner?.nickname || '旅人'}
                          avatarColor={owner?.avatarColor}
                          avatarUrl={owner?.avatarUrl}
                          className="h-11 w-11 ring-1 ring-white/15"
                          textClassName="text-sm font-bold"
                        />
                        {/* Quick Add Friend (+) badge on avatar bottom-right for non-friends */}
                        {owner && card.friendStatus === 'none' && (
                          <button
                            type="button"
                            onClick={(e) => handleQuickAddFriend(e, owner.uid, owner.nickname)}
                            title={`添加 ${owner.nickname} 为好友`}
                            aria-label={`添加 ${owner.nickname} 为好友`}
                            className="theme-preserve-white absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-sky-500 text-white shadow-md ring-2 ring-cosmos-950 transition hover:scale-110 hover:bg-sky-400"
                          >
                            <Plus className="h-3.5 w-3.5 stroke-[2.8]" />
                          </button>
                        )}
                        {card.friendStatus === 'outgoing' && (
                          <span
                            title="已发送好友申请"
                            className="theme-preserve-white absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-sky-500 text-white shadow ring-2 ring-cosmos-950"
                          >
                            <Check className="h-3 w-3 stroke-[2.8]" />
                          </span>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[15px] font-semibold text-white">
                            {owner?.nickname || '星屿旅人'}
                          </span>
                          {card.isSelf && (
                            <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-medium text-amber-200">
                              我创建的
                            </span>
                          )}
                          {plazaTab === 'mine' && !card.shareToPlaza && (
                            <span className="rounded-full bg-slate-500/25 px-2 py-0.5 text-[10px] text-slate-300">
                              未上广场
                            </span>
                          )}
                        </div>
                        <div className="truncate text-xs text-slate-400">
                          {card.isSelf
                            ? card.shareToPlaza
                              ? '已分享到广场 · 所有人可刷到'
                              : '仅内部共建 · 可随时发布到广场'
                            : card.isFriend
                              ? '你的星旅好友'
                              : card.friendStatus === 'outgoing'
                                ? '已发好友申请 · 广场旅人'
                                : `广场星旅人 · UID ${owner?.uid || ''}`}
                        </div>
                      </div>
                    </div>

                    {/* Right Timestamp + Info Menu Trigger */}
                    <div
                      className="relative flex shrink-0 items-center gap-1.5 text-xs text-slate-400"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span>{formatRelativeTime(card.activityTime)}</span>
                      <button
                        type="button"
                        onClick={() => setOpenInfoWorldId(isInfoOpen ? null : card.id)}
                        aria-label="世界更多操作"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white"
                      >
                        <Info className="h-4 w-4" />
                      </button>

                      {isInfoOpen && (
                        <div className="glass-panel absolute right-0 top-9 z-40 w-44 rounded-2xl p-1.5 text-xs shadow-2xl">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenInfoWorldId(null);
                              onOpenShareWorld(card, card.isSelf ? 'plaza' : 'friends');
                            }}
                            className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-slate-100 hover:bg-white/10"
                          >
                            <Share2 className="h-3.5 w-3.5 text-sky-300" />
                            {card.isSelf ? '广场发布 / 分享好友' : '分享给好友'}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleCopyWorldCode(e, card)}
                            className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-slate-100 hover:bg-white/10"
                          >
                            <Hash className="h-3.5 w-3.5 text-amber-300" />
                            复制世界码 {card.code}
                          </button>
                          {owner && card.friendStatus === 'none' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                setOpenInfoWorldId(null);
                                handleQuickAddFriend(e, owner.uid, owner.nickname);
                              }}
                              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-slate-100 hover:bg-white/10"
                            >
                              <UserPlus className="h-3.5 w-3.5 text-emerald-300" />
                              加 {owner.nickname} 好友
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Editorial Plaza Card Body */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onEnterPlazaWorld(card)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onEnterPlazaWorld(card);
                      }
                    }}
                    className="plaza-card theme-poster-dark celestial-transition group cursor-pointer hover:scale-[1.004]"
                    style={{ background: palette.bg }}
                  >
                    {/* Upper Visual Atmospheric Backdrop */}
                    {coverImg ? (
                      <>
                        <img
                          src={coverImg}
                          alt=""
                          aria-hidden="true"
                          onError={() => markImgFailed(coverImg)}
                          className="pointer-events-none absolute inset-x-0 top-0 h-48 w-full object-cover opacity-50 blur-[2px] transition duration-500 group-hover:scale-105"
                        />
                        <div
                          className="pointer-events-none absolute inset-0"
                          style={{
                            background:
                              'linear-gradient(180deg, rgba(16,14,18,0.18) 0%, rgba(30,26,28,0.82) 44%, rgba(26,22,22,0.96) 100%)',
                          }}
                        />
                      </>
                    ) : (
                      <div
                        className="pointer-events-none absolute inset-0"
                        style={{ background: palette.glow }}
                      />
                    )}

                    {/* Delicate coordinate arc accent in top-right */}
                    <svg
                      className="pointer-events-none absolute right-2 top-2 h-24 w-40 opacity-35"
                      viewBox="0 0 160 96"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M12 66 Q58 20 100 44 T148 24"
                        stroke="rgba(255,255,255,0.45)"
                        strokeWidth="1.2"
                        strokeDasharray="3 3"
                      />
                      <circle cx="12" cy="66" r="2.8" fill="#fef08a" />
                      <circle cx="78" cy="36" r="3.5" fill="#fde047" />
                      <circle cx="148" cy="24" r="3.2" fill="#7dd3fc" />
                    </svg>

                    <div className="relative z-10 p-5 pt-6">
                      {/* Card Top Tag Row */}
                      <div className="mb-5 flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium backdrop-blur-md ${palette.chip}`}
                        >
                          <span>{tpl.icon}</span>
                          <span>{tpl.shortTag}</span>
                        </span>
                        <span className="rounded-full bg-black/30 px-2.5 py-1 font-mono text-[11px] text-white/85 backdrop-blur-md">
                          ID {card.code}
                        </span>
                      </div>

                      {/* Editorial Slash Title (/ 胡言乱语 style) */}
                      <div className="flex items-center gap-2">
                        <span className="text-xl font-light text-white/75">/</span>
                        <h3 className="truncate text-[1.15rem] font-bold tracking-tight text-white">
                          {card.name}
                        </h3>
                      </div>

                      {/* Dashed Vertical Timeline Section */}
                      <div className="ml-1.5 mt-3 border-l-[1.5px] border-dashed border-white/25 pl-4">
                        <p className="line-clamp-3 text-[14px] leading-relaxed text-white/90">
                          {storyCopy}
                        </p>

                        {/* Rounded Square Photo Thumbnails (when memories have photos) */}
                        {cardValidPhotos.length > 0 && (
                          <div className="mt-3.5 flex items-center gap-2.5 overflow-x-auto pb-1">
                            {cardValidPhotos.slice(0, 3).map((src, idx) => (
                              <img
                                key={`${src}-${idx}`}
                                src={src}
                                alt={`${card.name} 预览图`}
                                onError={() => markImgFailed(src)}
                                className="h-24 w-24 shrink-0 rounded-2xl object-cover ring-1 ring-white/20 shadow-lg"
                              />
                            ))}
                          </div>
                        )}

                        {/* Frosted City-Footprint Mini Tiles */}
                        {card.previewCities.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {card.previewCities.slice(0, 3).map((spot) => (
                              <div
                                key={spot.id}
                                className="flex max-w-[165px] items-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.09] px-3 py-2 text-xs text-white/95 backdrop-blur-sm"
                              >
                                <MapPin
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    spot.status === 'visited' ? 'text-amber-300' : 'text-sky-300'
                                  }`}
                                />
                                <span className="truncate">
                                  {spot.town
                                    ? `${spot.city.replace(/市$/, '')}·${spot.town.split('·')[0]}`
                                    : spot.city}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Status Count Caption ("2个状态" style) */}
                        <div className="mt-3 flex items-center gap-2 text-xs text-white/65">
                          <span>{totalSpots} 个坐标点</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {card.memberCount} 人共建
                          </span>
                          {card.memoryCount > 0 && (
                            <>
                              <span>·</span>
                              <span>{card.memoryCount} 条回忆</span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Bottom Dual Pill Bar (Reference-style) */}
                      <div className="mt-4 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEnterPlazaWorld(card);
                          }}
                          className="plaza-card-pill flex min-w-0 flex-1 items-center gap-2 rounded-full px-4 py-2.5 text-left text-[13px] font-medium text-white/95 transition"
                        >
                          <Compass className="h-4 w-4 shrink-0 text-amber-300" />
                          <span className="truncate">
                            {card.isMember
                              ? '进入这个世界继续探索 ...'
                              : `加入 ${owner?.nickname || 'TA'} 的世界一起点亮 ...`}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleToggleLike(e, card)}
                          aria-label={card.likedByMe ? '取消心动' : '心动点赞'}
                          className={`plaza-card-pill flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2.5 text-[13px] font-semibold transition ${
                            card.likedByMe
                              ? 'border-rose-300/45 bg-rose-500/30 text-rose-100'
                              : 'text-white/90'
                          }`}
                        >
                          <Heart
                            className={`h-4 w-4 ${
                              card.likedByMe ? 'fill-rose-400 text-rose-300' : 'text-white/80'
                            }`}
                          />
                          <span>心动</span>
                          <span className="tabular-nums">{card.likeCount || 0}</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenShareWorld(card, card.isSelf ? 'plaza' : 'friends');
                          }}
                          title="分享到广场或好友"
                          aria-label="分享这个世界"
                          className="plaza-card-pill flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition"
                        >
                          <Share2 className="h-4 w-4 text-white" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
