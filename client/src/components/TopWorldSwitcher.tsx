import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  Globe2,
  Hash,
  Lock,
  MapPin,
  PlusCircle,
  Search,
  Share2,
  Shield,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { CustomWorldPrivacy, FriendItem, User, World, WorldTemplateKey } from '../types';
import type { MapRegionMode } from './ChinaStarMap';
import { api } from '../api/client';
import { WORLD_TEMPLATES, getWorldTemplateConfig } from '../data/viralTemplates';

const CUSTOM_PRIVACY_OPTIONS: {
  value: CustomWorldPrivacy;
  label: string;
  shortLabel: string;
  desc: string;
  icon: React.ReactNode;
}[] = [
  {
    value: 'public',
    label: '对全部人开放',
    shortLabel: '公开',
    desc: '任何人通过 ID 码或分享链接均可浏览与加入共建',
    icon: <Globe2 className="h-3.5 w-3.5 text-sky-300" />,
  },
  {
    value: 'friends',
    label: '仅好友可见',
    shortLabel: '仅好友',
    desc: '只有你的好友才能加入或查看该自定义世界',
    icon: <Users className="h-3.5 w-3.5 text-amber-300" />,
  },
  {
    value: 'selected_friends',
    label: '部分好友可见',
    shortLabel: '部分好友',
    desc: '仅允许下方勾选的指定好友进入，自动加入共建',
    icon: <UserCheck className="h-3.5 w-3.5 text-emerald-300" />,
  },
  {
    value: 'mutual_friends',
    label: '仅共同好友可见',
    shortLabel: '共同好友',
    desc: '仅与你互为好友且有至少 1 位共同好友的熟人可见',
    icon: <Shield className="h-3.5 w-3.5 text-violet-300" />,
  },
  {
    value: 'private',
    label: '仅自己可见',
    shortLabel: '仅自己',
    desc: '私密主题地图，仅创建者本人可访问和编辑',
    icon: <Lock className="h-3.5 w-3.5 text-rose-300" />,
  },
];

function getPrivacyShortBadge(privacy?: CustomWorldPrivacy, allowedCount?: number) {
  switch (privacy) {
    case 'friends':
      return { text: '仅好友', cls: 'bg-amber-500/15 text-amber-200 ring-amber-400/30' };
    case 'selected_friends':
      return {
        text: `部分好友${allowedCount ? `(${allowedCount})` : ''}`,
        cls: 'bg-emerald-500/15 text-emerald-200 ring-emerald-400/30',
      };
    case 'mutual_friends':
      return { text: '共同好友', cls: 'bg-violet-500/15 text-violet-200 ring-violet-400/30' };
    case 'private':
      return { text: '仅自己', cls: 'bg-rose-500/15 text-rose-200 ring-rose-400/30' };
    default:
      return { text: '公开', cls: 'bg-sky-500/15 text-sky-200 ring-sky-400/30' };
  }
}

interface TopWorldSwitcherProps {
  currentUser: User;
  activeWorld: World | null;
  myMainWorld: World | null;
  customWorlds: World[];
  mapRegion: MapRegionMode;
  onChangeMapRegion: (region: MapRegionMode) => void;
  onBackToPlaza?: () => void;
  onOpenCreateWorld?: () => void;
  onOpenShareWorld?: (world: World, initialTab?: 'plaza' | 'friends' | 'link') => void;
  onSelectWorld: (world: World) => void;
  onWorldsChanged: (newActive?: World) => void;
  onOpenCardModal: () => void;
  onToast: (msg: string) => void;
}

export function TopWorldSwitcher({
  currentUser,
  activeWorld,
  myMainWorld,
  customWorlds,
  mapRegion,
  onChangeMapRegion,
  onBackToPlaza,
  onOpenCreateWorld,
  onOpenShareWorld,
  onSelectWorld,
  onWorldsChanged,
  onOpenCardModal,
  onToast,
}: TopWorldSwitcherProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'join' | 'privacy' | null>(null);
  const [worldTemplate, setWorldTemplate] = useState<WorldTemplateKey>('graduation');
  const [worldName, setWorldName] = useState(WORLD_TEMPLATES[0].defaultName);
  const [worldDesc, setWorldDesc] = useState(WORLD_TEMPLATES[0].defaultDesc);
  const [worldPrivacy, setWorldPrivacy] = useState<CustomWorldPrivacy>('public');
  const [selectedFriendIds, setSelectedFriendIds] = useState<number[]>([]);
  const [editingWorld, setEditingWorld] = useState<World | null>(null);
  const [myFriends, setMyFriends] = useState<FriendItem[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [friendSearch, setFriendSearch] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isMainTab = activeWorld?.type === 'main';
  const isVisitingOtherMain =
    activeWorld?.type === 'main' && activeWorld.ownerId !== currentUser.id;
  const activeTemplateCfg = getWorldTemplateConfig(activeWorld?.template);

  useEffect(() => {
    if (modalMode !== 'create' && modalMode !== 'privacy') return;
    let alive = true;
    setLoadingFriends(true);
    api
      .getFriends()
      .then((res) => {
        if (alive) setMyFriends(res.friends || []);
      })
      .catch(() => {
        if (alive) setMyFriends([]);
      })
      .finally(() => {
        if (alive) setLoadingFriends(false);
      });
    return () => {
      alive = false;
    };
  }, [modalMode]);

  const filteredFriends = useMemo(() => {
    const q = friendSearch.trim().toLowerCase();
    if (!q) return myFriends;
    return myFriends.filter(
      (f) => f.nickname.toLowerCase().includes(q) || f.uid.toLowerCase().includes(q)
    );
  }, [myFriends, friendSearch]);

  const toggleSelectedFriend = (friendId: number) => {
    setSelectedFriendIds((prev) =>
      prev.includes(friendId) ? prev.filter((id) => id !== friendId) : [...prev, friendId]
    );
  };

  const openCreateModal = () => {
    setDropdownOpen(false);
    if (onOpenCreateWorld) {
      onOpenCreateWorld();
      return;
    }
    setEditingWorld(null);
    setWorldPrivacy('public');
    setSelectedFriendIds([]);
    setFriendSearch('');
    setModalMode('create');
  };

  const openPrivacyModal = (targetWorld: World) => {
    setDropdownOpen(false);
    setEditingWorld(targetWorld);
    setWorldPrivacy(targetWorld.privacy || 'public');
    setSelectedFriendIds(targetWorld.allowedUserIds || []);
    setFriendSearch('');
    setModalMode('privacy');
  };

  const handleSelectTemplate = (tplKey: WorldTemplateKey) => {
    setWorldTemplate(tplKey);
    const cfg = getWorldTemplateConfig(tplKey);
    if (cfg.defaultName) setWorldName(cfg.defaultName);
    else setWorldName('');
    setWorldDesc(cfg.defaultDesc);
  };

  const handleCopyCode = () => {
    if (!activeWorld) return;
    const url =
      activeWorld.type === 'custom'
        ? `${window.location.origin}/?world=${activeWorld.code}`
        : `${window.location.origin}/?uid=${activeWorld.owner?.uid || currentUser.uid}`;
    const text =
      activeWorld.type === 'custom'
        ? `✨ 邀请你加入我的星空共建地图「${activeWorld.name}」！扫码或点链接直接看，还能一键点亮「我也去过」和举手约伴 👉 ${url} （世界码：${activeWorld.code}）`
        : `✨ 这是我的星屿世界记忆地图，已点亮 ${activeWorld.litCities} 座城！点进来测测我们的足迹重合度 👉 ${url} （UID：${activeWorld.owner?.uid || currentUser.uid}）`;
    navigator.clipboard?.writeText(text).catch(() => {});
    onToast('已复制朋友圈邀请文案 + 直达链接 ✨');
  };

  const handleCreateWorld = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!worldName.trim()) return;
    setSubmitting(true);
    try {
      const { world } = await api.createCustomWorld({
        name: worldName.trim(),
        description: worldDesc.trim(),
        template: worldTemplate,
        privacy: worldPrivacy,
        allowedUserIds: worldPrivacy === 'selected_friends' ? selectedFriendIds : undefined,
      });
      setModalMode(null);
      setWorldTemplate('graduation');
      setWorldName(WORLD_TEMPLATES[0].defaultName);
      setWorldDesc(WORLD_TEMPLATES[0].defaultDesc);
      setWorldPrivacy('public');
      setSelectedFriendIds([]);
      const badge = getPrivacyShortBadge(world.privacy, world.allowedCount);
      onToast(`已创建自定义世界「${world.name}」（${badge.text} · ID 码 ${world.code}）✨`);
      onWorldsChanged(world);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '创建失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveWorldPrivacy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWorld) return;
    setSubmitting(true);
    try {
      const { world } = await api.updateCustomWorldPrivacy(editingWorld.id, {
        privacy: worldPrivacy,
        allowedUserIds: worldPrivacy === 'selected_friends' ? selectedFriendIds : undefined,
      });
      setModalMode(null);
      setEditingWorld(null);
      const badge = getPrivacyShortBadge(world.privacy, world.allowedCount);
      onToast(`已更新「${world.name}」权限为：${badge.text} ✨`);
      onWorldsChanged(activeWorld?.id === world.id ? world : undefined);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '更新权限失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinWorld = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setSubmitting(true);
    try {
      const { world } = await api.joinCustomWorld(joinCode.trim());
      setModalMode(null);
      setJoinCode('');
      onToast(`已进入自定义世界「${world.name}」✨`);
      onWorldsChanged(world);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '加入失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* Top Floating Bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col items-center px-3 pt-3">
        <div className="pointer-events-auto relative z-20 flex w-full max-w-2xl items-center justify-between gap-1.5 sm:gap-2">
          {/* Left: Back to Plaza + Core Two-Button Switcher: 主世界 | 自定义世界 */}
          <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
            {onBackToPlaza && (
              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  onBackToPlaza();
                }}
                title="返回主页卡片广场"
                aria-label="返回主页卡片广场"
                className="glass-pill celestial-transition flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 text-xs font-semibold text-sky-200 hover:border-sky-300/50 hover:text-white sm:px-3 sm:py-2"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                <span>广场</span>
              </button>
            )}

            <div className="glass-pill relative flex min-w-0 items-center rounded-full p-0.5 sm:p-1">
            <button
              onClick={() => {
                setDropdownOpen(false);
                if (myMainWorld) onSelectWorld(myMainWorld);
              }}
              className={`celestial-transition flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-semibold sm:gap-1.5 sm:px-4 sm:text-sm ${
                isMainTab && !isVisitingOtherMain
                  ? 'bg-sky-500/30 text-white ring-1 ring-sky-300/45'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Globe2 className="h-3.5 w-3.5 shrink-0 text-sky-300 sm:h-4 sm:w-4" />
              主世界
            </button>

            <button
              onClick={() => setDropdownOpen((v) => !v)}
              className={`celestial-transition flex min-w-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-semibold sm:gap-1.5 sm:px-4 sm:text-sm ${
                !isMainTab
                  ? 'bg-amber-400/20 text-amber-100 ring-1 ring-amber-300/45'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300 sm:h-4 sm:w-4" />
              <span className="max-w-[70px] truncate sm:max-w-[155px]">
                {!isMainTab && activeWorld ? activeWorld.name : '自定义世界'}
              </span>
              <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 sm:h-4 sm:w-4 ${dropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Dropdown Menu for Custom Worlds */}
            {dropdownOpen && (
              <div className="glass-panel absolute left-0 top-12 z-40 w-72 rounded-2xl p-2 sm:w-80">
                <div className="mb-1.5 flex items-center justify-between px-2 py-1 text-[11px] text-slate-400">
                  <span>我的自定义共建世界（数据完全隔离）</span>
                  <span className="text-sky-300">{customWorlds.length} 个</span>
                </div>

                <div className="max-h-60 space-y-1 overflow-y-auto pr-1">
                  {customWorlds.length === 0 ? (
                    <div className="rounded-xl bg-cosmos-950/60 px-3 py-4 text-center text-xs text-slate-400">
                      还没有加入自定义世界，创建一个或输入 ID 码加入吧！
                    </div>
                  ) : (
                    customWorlds.map((w) => {
                      const active = activeWorld?.id === w.id;
                      const badge = getPrivacyShortBadge(w.privacy, w.allowedCount);
                      const isOwner = w.ownerId === currentUser.id;
                      return (
                        <div
                          key={w.id}
                          className={`flex w-full items-center justify-between gap-1 rounded-xl px-2.5 py-2 transition ${
                            active
                              ? 'bg-sky-500/20 ring-1 ring-sky-400/45'
                              : 'hover:bg-sky-400/10'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectWorld(w);
                              setDropdownOpen(false);
                            }}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-semibold text-white">{w.name}</span>
                              <span
                                className={`shrink-0 rounded-full px-1.5 py-0.2 text-[9px] ring-1 ${badge.cls}`}
                              >
                                {badge.text}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-400">
                              <span className="text-amber-300/90">ID: {w.code}</span>
                              <span>· {w.memberCount}人共建</span>
                              <span>· {w.litCities}城点亮</span>
                            </div>
                          </button>
                          <div className="flex shrink-0 items-center gap-1">
                            {isOwner && (
                              <button
                                type="button"
                                title="修改该自定义世界权限"
                                onClick={() => openPrivacyModal(w)}
                                className="flex items-center gap-0.5 rounded-lg bg-white/5 px-1.5 py-1 text-[10px] text-slate-300 hover:bg-sky-500/25 hover:text-white"
                              >
                                <Shield className="h-3 w-3 text-sky-300" />
                                权限
                              </button>
                            )}
                            {active && (
                              <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[10px] text-amber-200">
                                当前
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-sky-300/15 pt-2">
                  <button
                    onClick={openCreateModal}
                    className="flex items-center justify-center gap-1 rounded-xl bg-sky-500/20 py-2 text-xs font-medium text-sky-200 transition hover:bg-sky-500/30"
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    创建新世界
                  </button>
                  <button
                    onClick={() => {
                      setDropdownOpen(false);
                      setModalMode('join');
                    }}
                    className="flex items-center justify-center gap-1 rounded-xl bg-indigo-500/20 py-2 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/30"
                  >
                    <Hash className="h-3.5 w-3.5" />
                    ID 码加入
                  </button>
                </div>
              </div>
            )}
            </div>
          </div>

          {/* Right Action Pills: Compact on mobile, full labels on sm+ */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {activeWorld && activeWorld.type === 'custom' && onOpenShareWorld && (
              <button
                type="button"
                onClick={() =>
                  onOpenShareWorld(
                    activeWorld,
                    activeWorld.ownerId === currentUser.id ? 'plaza' : 'friends'
                  )
                }
                title="分享该自定义世界到广场或好友"
                aria-label="分享自定义世界到广场或好友"
                className={`glass-pill flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 text-xs font-medium transition sm:px-2.5 ${
                  activeWorld.shareToPlaza
                    ? 'border-emerald-300/45 text-emerald-200 hover:text-white'
                    : 'text-sky-200 hover:border-sky-300/50 hover:text-white'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span className="hidden sm:inline">
                  {activeWorld.shareToPlaza ? '已在广场' : '发广场/好友'}
                </span>
              </button>
            )}
            {activeWorld &&
              activeWorld.type === 'custom' &&
              activeWorld.ownerId === currentUser.id && (
                <button
                  type="button"
                  onClick={() => openPrivacyModal(activeWorld)}
                  title="设置当前自定义世界访问权限"
                  aria-label="设置当前自定义世界访问权限"
                  className="glass-pill flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 text-xs text-violet-200 transition hover:border-violet-300/50 hover:text-white sm:px-2.5"
                >
                  <Shield className="h-3.5 w-3.5 shrink-0 text-violet-300" />
                  <span className="hidden md:inline">
                    {getPrivacyShortBadge(activeWorld.privacy, activeWorld.allowedCount).text}
                  </span>
                </button>
              )}
            {activeWorld && (activeWorld.type !== 'custom' || !onOpenShareWorld) && (
              <button
                onClick={handleCopyCode}
                title={activeWorld.type === 'custom' ? `复制世界ID: ${activeWorld.code}` : '复制我的UID'}
                aria-label={activeWorld.type === 'custom' ? '复制世界码' : '复制我的UID'}
                className="glass-pill flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 text-xs text-sky-200 transition hover:border-sky-300/50 hover:text-white sm:px-2.5"
              >
                <Copy className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">
                  {activeWorld.type === 'custom' ? `ID:${activeWorld.code}` : `UID:${currentUser.uid}`}
                </span>
              </button>
            )}
            <button
              onClick={onOpenCardModal}
              title="生成城市记忆分享卡片"
              aria-label="生成城市记忆分享卡片"
              className="glass-pill flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 text-xs font-medium text-amber-200 transition hover:border-amber-300/50 hover:bg-amber-400/15 sm:px-2.5"
            >
              <Share2 className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">记忆卡片</span>
            </button>
          </div>
        </div>

        {/* Second Row directly under 主世界: Single-line [国内 | 国际] Toggle + Compact Stats */}
        <div className="pointer-events-auto relative z-10 mt-1.5 flex w-full max-w-2xl flex-nowrap items-center justify-between gap-1.5 sm:mt-2 sm:gap-2">
          {/* Domestic China / International Switcher Pill */}
          <div
            className="glass-pill flex shrink-0 items-center rounded-full p-0.5 text-xs"
            role="group"
            aria-label="切换国内与国际地图"
          >
            <button
              type="button"
              onClick={() => onChangeMapRegion('china')}
              className={`celestial-transition flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 font-semibold sm:px-3 ${
                mapRegion === 'china'
                  ? 'bg-sky-500/30 text-white ring-1 ring-sky-300/45'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-300" />
              国内
            </button>
            <button
              type="button"
              onClick={() => onChangeMapRegion('world')}
              className={`celestial-transition flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 font-semibold sm:px-3 ${
                mapRegion === 'world'
                  ? 'bg-amber-400/20 text-amber-100 ring-1 ring-amber-300/45'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Globe2 className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              国际
            </button>
          </div>

          {activeWorld && (
            isVisitingOtherMain ? (
              <div className="glass-pill flex min-w-0 items-center gap-1.5 rounded-full border-amber-300/35 px-2.5 py-1 text-xs text-amber-100 sm:gap-2 sm:px-3">
                <span className="truncate">{activeWorld.owner?.nickname} 的主世界</span>
                <button
                  onClick={() => myMainWorld && onSelectWorld(myMainWorld)}
                  className="celestial-transition flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-sky-500/30 px-2 py-0.5 text-[11px] text-white hover:bg-sky-500/50"
                >
                  <ArrowLeft className="h-3 w-3" />
                  返回
                </button>
              </div>
            ) : (
              <div className="flex min-w-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-cosmos-900/80 px-2.5 py-1 text-[11px] text-slate-300 ring-1 ring-white/[0.08] backdrop-blur-md tabular-nums sm:gap-2 sm:px-3 sm:text-xs">
                <span className="flex items-center gap-1">
                  <Sparkles className="h-3 w-3 shrink-0 text-amber-300" />
                  点亮 <strong className="font-semibold text-amber-200">{activeWorld.litCities}</strong> 城
                </span>
                <span className="text-slate-600">·</span>
                <span>{activeWorld.visitedCount} 处</span>
                <span className="hidden text-slate-600 sm:inline">·</span>
                <span className="hidden sm:inline">想去 {activeWorld.wishlistCount}</span>
                {activeWorld.type === 'custom' && (
                  <>
                    <span className="hidden text-slate-600 md:inline">·</span>
                    <span className="hidden items-center gap-1 text-sky-300 md:flex">
                      <Users className="h-3 w-3" />
                      {activeWorld.memberCount}人
                    </span>
                  </>
                )}
              </div>
            )
          )}
        </div>

        {activeWorld && activeWorld.type === 'custom' && activeTemplateCfg.bannerPrompt && (
          <div className="pointer-events-auto mt-1.5 hidden max-w-md truncate rounded-full border border-amber-300/25 bg-cosmos-950/75 px-3 py-0.5 text-[11px] text-amber-100/90 backdrop-blur-md sm:block">
            {activeTemplateCfg.bannerPrompt}
          </div>
        )}
      </div>

      {/* Create / Join / Privacy Custom World Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setModalMode(null)}
        >
          <div
            className="glass-panel max-h-[88vh] w-full max-w-md overflow-y-auto rounded-3xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">
                {modalMode === 'create'
                  ? '创建自定义共建世界'
                  : modalMode === 'privacy'
                    ? `自定义世界权限 · ${editingWorld?.name || ''}`
                    : '通过 ID 码加入世界'}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalMode === 'create' ? (
              <form onSubmit={handleCreateWorld} className="space-y-3.5">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-amber-200">
                    选择朋友圈主题共建模板（一键带氛围）
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {WORLD_TEMPLATES.map((tpl) => {
                      const active = worldTemplate === tpl.key;
                      return (
                        <button
                          key={tpl.key}
                          type="button"
                          onClick={() => handleSelectTemplate(tpl.key)}
                          className={`rounded-xl border p-2 text-left transition ${
                            active
                              ? `bg-gradient-to-br ${tpl.accent} ring-1 ring-white/40`
                              : 'border-sky-400/15 bg-cosmos-950/65 hover:border-sky-400/35'
                          }`}
                        >
                          <div className="flex items-center gap-1 text-xs font-semibold text-white">
                            <span>{tpl.icon}</span>
                            <span className="truncate">{tpl.label}</span>
                          </div>
                          <div className="mt-0.5 truncate text-[10px] text-slate-400">
                            {tpl.shortTag}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-300">世界名称</label>
                  <input
                    type="text"
                    required
                    maxLength={30}
                    value={worldName}
                    onChange={(e) => setWorldName(e.target.value)}
                    placeholder="例如：我们散落在天涯的哪里、川西自驾小分队"
                    className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-2 text-sm text-white outline-none focus:border-sky-400/60"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-300">世界简介与接力引导（选填）</label>
                  <textarea
                    rows={2}
                    maxLength={140}
                    value={worldDesc}
                    onChange={(e) => setWorldDesc(e.target.value)}
                    placeholder="记录只属于这个小圈子的旅行故事..."
                    className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-2 text-sm text-white outline-none focus:border-sky-400/60"
                  />
                </div>

                {/* Custom World Privacy Selector */}
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-sky-200">
                    <Shield className="h-3.5 w-3.5 text-sky-300" />
                    设置该自定义世界访问权限
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CUSTOM_PRIVACY_OPTIONS.map((opt) => {
                      const active = worldPrivacy === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setWorldPrivacy(opt.value)}
                          className={`rounded-xl border p-2 text-left transition ${
                            active
                              ? 'border-sky-300/60 bg-sky-500/20 ring-1 ring-sky-300/40'
                              : 'border-sky-400/15 bg-cosmos-950/65 hover:border-sky-400/35'
                          }`}
                        >
                          <div className="flex items-center gap-1 text-xs font-semibold text-white">
                            {opt.icon}
                            <span className="truncate">{opt.label}</span>
                          </div>
                          <div className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-400">
                            {opt.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Friends Picker when privacy === 'selected_friends' */}
                {worldPrivacy === 'selected_friends' && (
                  <div className="rounded-2xl border border-emerald-400/25 bg-emerald-950/20 p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-emerald-200">
                        勾选可见好友（已选 {selectedFriendIds.length} 人）
                      </span>
                      {myFriends.length > 0 && (
                        <div className="flex items-center gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() => setSelectedFriendIds(myFriends.map((f) => f.id))}
                            className="text-sky-300 hover:underline"
                          >
                            全选
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedFriendIds([])}
                            className="text-slate-400 hover:text-white"
                          >
                            清空
                          </button>
                        </div>
                      )}
                    </div>
                    {myFriends.length >= 4 && (
                      <div className="mb-2 flex items-center gap-1.5 rounded-lg border border-white/10 bg-cosmos-950/70 px-2.5 py-1">
                        <Search className="h-3 w-3 text-slate-400" />
                        <input
                          type="text"
                          value={friendSearch}
                          onChange={(e) => setFriendSearch(e.target.value)}
                          placeholder="搜索好友昵称或 UID..."
                          className="flex-1 bg-transparent text-[11px] text-white placeholder-slate-500 outline-none"
                        />
                      </div>
                    )}
                    {loadingFriends ? (
                      <div className="py-3 text-center text-[11px] text-slate-400">加载好友列表...</div>
                    ) : myFriends.length === 0 ? (
                      <div className="py-3 text-center text-[11px] text-slate-400">
                        暂无好友，创建后添加好友可随时在「权限」中补充名单
                      </div>
                    ) : (
                      <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                        {filteredFriends.map((f) => {
                          const checked = selectedFriendIds.includes(f.id);
                          return (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => toggleSelectedFriend(f.id)}
                              className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left transition ${
                                checked
                                  ? 'bg-emerald-500/20 ring-1 ring-emerald-400/45'
                                  : 'bg-cosmos-950/60 hover:bg-white/5'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span
                                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                                  style={{ background: f.avatarColor }}
                                >
                                  {f.nickname.slice(0, 1)}
                                </span>
                                <span className="truncate text-xs text-white">{f.nickname}</span>
                                <span className="text-[10px] text-slate-400">UID {f.uid}</span>
                              </div>
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                  checked
                                    ? 'border-emerald-300 bg-emerald-400 text-cosmos-950'
                                    : 'border-slate-500'
                                }`}
                              >
                                {checked && <Check className="h-3 w-3" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <p className="text-[11px] text-slate-400">
                  {worldPrivacy === 'public'
                    ? '创建后自动生成 6 位世界码与免登录分享链接，好友扫码即可看图、举手约伴并接力点亮！'
                    : worldPrivacy === 'private'
                      ? '仅自己可见：他人即使获取 ID 码或链接也无法进入，随时可在世界「权限」中修改。'
                      : worldPrivacy === 'selected_friends'
                        ? '已勾选的好友将自动加入该世界，未勾选的其他人无法通过 ID 码或链接进入。'
                        : '仅符合上述条件的好友可通过 ID 码或分享链接进入共建，创建后也可随时调整权限。'}
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 py-2.5 text-sm font-semibold text-white shadow-star hover:brightness-110 disabled:opacity-50"
                >
                  {submitting ? '创建中...' : '创建并进入世界'}
                </button>
              </form>
            ) : modalMode === 'privacy' ? (
              <form onSubmit={handleSaveWorldPrivacy} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-1.5">
                  {CUSTOM_PRIVACY_OPTIONS.map((opt) => {
                    const active = worldPrivacy === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setWorldPrivacy(opt.value)}
                        className={`rounded-xl border p-2 text-left transition ${
                          active
                            ? 'border-sky-300/60 bg-sky-500/20 ring-1 ring-sky-300/40'
                            : 'border-sky-400/15 bg-cosmos-950/65 hover:border-sky-400/35'
                        }`}
                      >
                        <div className="flex items-center gap-1 text-xs font-semibold text-white">
                          {opt.icon}
                          <span className="truncate">{opt.label}</span>
                        </div>
                        <div className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-400">
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {worldPrivacy === 'selected_friends' && (
                  <div className="rounded-2xl border border-emerald-400/25 bg-emerald-950/20 p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-emerald-200">
                        勾选可见好友（已选 {selectedFriendIds.length} 人）
                      </span>
                      {myFriends.length > 0 && (
                        <div className="flex items-center gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() => setSelectedFriendIds(myFriends.map((f) => f.id))}
                            className="text-sky-300 hover:underline"
                          >
                            全选
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedFriendIds([])}
                            className="text-slate-400 hover:text-white"
                          >
                            清空
                          </button>
                        </div>
                      )}
                    </div>
                    {loadingFriends ? (
                      <div className="py-3 text-center text-[11px] text-slate-400">加载好友列表...</div>
                    ) : myFriends.length === 0 ? (
                      <div className="py-3 text-center text-[11px] text-slate-400">
                        你还没有添加好友，添加好友后可勾选允许进入的好友名单
                      </div>
                    ) : (
                      <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                        {filteredFriends.map((f) => {
                          const checked = selectedFriendIds.includes(f.id);
                          return (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => toggleSelectedFriend(f.id)}
                              className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left transition ${
                                checked
                                  ? 'bg-emerald-500/20 ring-1 ring-emerald-400/45'
                                  : 'bg-cosmos-950/60 hover:bg-white/5'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span
                                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                                  style={{ background: f.avatarColor }}
                                >
                                  {f.nickname.slice(0, 1)}
                                </span>
                                <span className="truncate text-xs text-white">{f.nickname}</span>
                                <span className="text-[10px] text-slate-400">UID {f.uid}</span>
                              </div>
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                  checked
                                    ? 'border-emerald-300 bg-emerald-400 text-cosmos-950'
                                    : 'border-slate-500'
                                }`}
                              >
                                {checked && <Check className="h-3 w-3" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-gradient-to-r from-violet-500 to-sky-500 py-2.5 text-sm font-semibold text-white shadow-star hover:brightness-110 disabled:opacity-50"
                >
                  {submitting ? '保存中...' : '保存世界权限设置'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleJoinWorld} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">输入 6 位自定义世界 ID 码</label>
                  <input
                    type="text"
                    required
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    placeholder="例如内置演示世界：884210 或 662026"
                    className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-2 text-sm text-white outline-none focus:border-sky-400/60"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-indigo-500 py-2.5 text-sm font-semibold text-white shadow-star hover:brightness-110 disabled:opacity-50"
                >
                  {submitting ? '加入中...' : '立即加入该世界'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
