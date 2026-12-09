import React, { useState } from 'react';
import {
  ChevronDown,
  Copy,
  Globe2,
  Hash,
  MapPin,
  PlusCircle,
  Share2,
  Sparkles,
  Users,
  ArrowLeft,
  X,
} from 'lucide-react';
import type { User, World, WorldTemplateKey } from '../types';
import type { MapRegionMode } from './ChinaStarMap';
import { api } from '../api/client';
import { WORLD_TEMPLATES, getWorldTemplateConfig } from '../data/viralTemplates';

interface TopWorldSwitcherProps {
  currentUser: User;
  activeWorld: World | null;
  myMainWorld: World | null;
  customWorlds: World[];
  mapRegion: MapRegionMode;
  onChangeMapRegion: (region: MapRegionMode) => void;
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
  onSelectWorld,
  onWorldsChanged,
  onOpenCardModal,
  onToast,
}: TopWorldSwitcherProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'join' | null>(null);
  const [worldTemplate, setWorldTemplate] = useState<WorldTemplateKey>('graduation');
  const [worldName, setWorldName] = useState(WORLD_TEMPLATES[0].defaultName);
  const [worldDesc, setWorldDesc] = useState(WORLD_TEMPLATES[0].defaultDesc);
  const [joinCode, setJoinCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isMainTab = activeWorld?.type === 'main';
  const isVisitingOtherMain =
    activeWorld?.type === 'main' && activeWorld.ownerId !== currentUser.id;
  const activeTemplateCfg = getWorldTemplateConfig(activeWorld?.template);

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
      });
      setModalMode(null);
      setWorldTemplate('graduation');
      setWorldName(WORLD_TEMPLATES[0].defaultName);
      setWorldDesc(WORLD_TEMPLATES[0].defaultDesc);
      onToast(`已创建共建世界「${world.name}」，ID 码：${world.code} ✨`);
      onWorldsChanged(world);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '创建失败');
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
        <div className="pointer-events-auto flex w-full max-w-xl items-center justify-between gap-2">
          {/* Core Two-Button Switcher: 主世界 | 自定义世界 */}
          <div className="glass-pill relative flex items-center rounded-full p-1">
            <button
              onClick={() => {
                setDropdownOpen(false);
                if (myMainWorld) onSelectWorld(myMainWorld);
              }}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition sm:px-4 sm:text-sm ${
                isMainTab && !isVisitingOtherMain
                  ? 'bg-gradient-to-r from-sky-500/40 to-indigo-500/40 text-white ring-1 ring-sky-300/50 shadow-star'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Globe2 className="h-3.5 w-3.5 text-sky-300" />
              主世界
            </button>

            <button
              onClick={() => setDropdownOpen((v) => !v)}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition sm:px-4 sm:text-sm ${
                !isMainTab
                  ? 'bg-gradient-to-r from-amber-500/35 to-indigo-500/40 text-amber-100 ring-1 ring-amber-300/50 shadow-gold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span className="max-w-[110px] truncate sm:max-w-[160px]">
                {!isMainTab && activeWorld ? activeWorld.name : '自定义世界'}
              </span>
              <ChevronDown className={`h-3.5 w-3.5 transition ${dropdownOpen ? 'rotate-180' : ''}`} />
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
                      return (
                        <button
                          key={w.id}
                          onClick={() => {
                            onSelectWorld(w);
                            setDropdownOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition ${
                            active
                              ? 'bg-sky-500/20 ring-1 ring-sky-400/45'
                              : 'hover:bg-sky-400/10'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-white">{w.name}</div>
                            <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-400">
                              <span className="text-amber-300/90">ID: {w.code}</span>
                              <span>· {w.memberCount}人共建</span>
                              <span>· {w.litCities}城点亮</span>
                            </div>
                          </div>
                          {active && (
                            <span className="ml-2 shrink-0 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] text-amber-200">
                              当前
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-sky-300/15 pt-2">
                  <button
                    onClick={() => {
                      setDropdownOpen(false);
                      setModalMode('create');
                    }}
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

          {/* Right Action Pills: Share World Code + Generate City Card */}
          <div className="flex items-center gap-1.5">
            {activeWorld && (
              <button
                onClick={handleCopyCode}
                title={activeWorld.type === 'custom' ? `复制世界ID: ${activeWorld.code}` : '复制我的UID'}
                className="glass-pill flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs text-sky-200 transition hover:border-sky-300/50 hover:text-white"
              >
                <Copy className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {activeWorld.type === 'custom' ? `ID:${activeWorld.code}` : `UID:${currentUser.uid}`}
                </span>
              </button>
            )}
            <button
              onClick={onOpenCardModal}
              title="生成城市记忆分享卡片"
              className="glass-pill flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium text-amber-200 transition hover:border-amber-300/50 hover:bg-amber-400/15"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">记忆卡片</span>
            </button>
          </div>
        </div>

        {/* Second Row directly under 主世界: [国内 | 国际] Toggle + Active World Stats */}
        <div className="pointer-events-auto mt-2 flex w-full max-w-xl flex-wrap items-center justify-between gap-2">
          {/* Domestic China / International Switcher Pill */}
          <div
            className="glass-pill flex items-center rounded-full p-0.5 text-[11px]"
            role="group"
            aria-label="切换国内与国际地图"
          >
            <button
              type="button"
              onClick={() => onChangeMapRegion('china')}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold transition ${
                mapRegion === 'china'
                  ? 'bg-gradient-to-r from-sky-500/45 to-indigo-500/45 text-white ring-1 ring-sky-300/55 shadow-star'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <MapPin className="h-3 w-3 text-sky-300" />
              国内
            </button>
            <button
              type="button"
              onClick={() => onChangeMapRegion('world')}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold transition ${
                mapRegion === 'world'
                  ? 'bg-gradient-to-r from-amber-500/40 to-sky-500/45 text-amber-100 ring-1 ring-amber-300/55 shadow-gold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Globe2 className="h-3 w-3 text-amber-300" />
              国际
            </button>
          </div>

          {activeWorld && (
            isVisitingOtherMain ? (
              <div className="glass-pill flex items-center gap-2 rounded-full border-amber-300/35 px-3 py-1 text-xs text-amber-100">
                <span>正在浏览 {activeWorld.owner?.nickname} 的主世界</span>
                <button
                  onClick={() => myMainWorld && onSelectWorld(myMainWorld)}
                  className="flex items-center gap-1 rounded-full bg-sky-500/30 px-2 py-0.5 text-[11px] text-white hover:bg-sky-500/50"
                >
                  <ArrowLeft className="h-3 w-3" />
                  返回我的主世界
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-full bg-cosmos-950/65 px-3 py-1 text-[11px] text-slate-300 ring-1 ring-sky-400/15 backdrop-blur-md">
                <span className="flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-amber-300" />
                  已点亮 <strong className="text-amber-200">{activeWorld.litCities}</strong> 城 /{' '}
                  {activeWorld.visitedCount} 处
                </span>
                <span className="text-slate-600">|</span>
                <span>想去 {activeWorld.wishlistCount}</span>
                {activeWorld.type === 'custom' && (
                  <>
                    <span className="hidden text-slate-600 sm:inline">|</span>
                    <span className="hidden items-center gap-1 text-sky-300 sm:flex">
                      <Users className="h-3 w-3" />
                      {activeWorld.memberCount}人共建
                    </span>
                  </>
                )}
              </div>
            )
          )}
        </div>

        {activeWorld && activeWorld.type === 'custom' && activeTemplateCfg.bannerPrompt && (
          <div className="pointer-events-auto mt-1.5 max-w-md truncate rounded-full border border-amber-300/25 bg-cosmos-950/75 px-3 py-0.5 text-[11px] text-amber-100/90 backdrop-blur-md">
            {activeTemplateCfg.bannerPrompt}
          </div>
        )}
      </div>

      {/* Create / Join Custom World Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-sm rounded-3xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">
                {modalMode === 'create' ? '创建自定义共建世界' : '通过 ID 码加入世界'}
              </h3>
              <button
                onClick={() => setModalMode(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalMode === 'create' ? (
              <form onSubmit={handleCreateWorld} className="space-y-3">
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
                <p className="text-[11px] text-slate-400">
                  创建后自动生成 6 位世界码与免登录分享链接，好友扫码即可看图、举手约伴并接力点亮！
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 py-2.5 text-sm font-semibold text-white shadow-star hover:brightness-110 disabled:opacity-50"
                >
                  {submitting ? '创建中...' : '创建并进入共建'}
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
