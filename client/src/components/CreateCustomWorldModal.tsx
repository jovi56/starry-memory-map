import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Globe2,
  Lock,
  Search,
  Shield,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { getWorldTemplateConfig, WORLD_TEMPLATES } from '../data/viralTemplates';
import type { CustomWorldPrivacy, FriendItem, World, WorldTemplateKey } from '../types';
import { UserAvatar } from './UserAvatar';

interface CreateCustomWorldModalProps {
  onClose: () => void;
  onCreated: (world: World) => void;
  onToast: (msg: string) => void;
}

const CUSTOM_PRIVACY_OPTIONS: {
  value: CustomWorldPrivacy;
  label: string;
  desc: string;
  icon: React.ReactNode;
}[] = [
  {
    value: 'public',
    label: '全部人开放',
    desc: '可发布到广场，或凭 ID 码与链接直接进入',
    icon: <Globe2 className="h-3.5 w-3.5 text-sky-300" />,
  },
  {
    value: 'friends',
    label: '仅好友可见',
    desc: '仅你的星旅好友可加入并查看',
    icon: <Users className="h-3.5 w-3.5 text-indigo-300" />,
  },
  {
    value: 'mutual_friends',
    label: '仅共同好友',
    desc: '仅与你有共同好友的好友可进入',
    icon: <UserCheck className="h-3.5 w-3.5 text-violet-300" />,
  },
  {
    value: 'selected_friends',
    label: '部分好友可见',
    desc: '手动勾选指定好友进入共建',
    icon: <Check className="h-3.5 w-3.5 text-emerald-300" />,
  },
  {
    value: 'private',
    label: '仅自己可见',
    desc: '完全私密，他人无法进入',
    icon: <Lock className="h-3.5 w-3.5 text-amber-300" />,
  },
];

export function CreateCustomWorldModal({
  onClose,
  onCreated,
  onToast,
}: CreateCustomWorldModalProps) {
  const [worldTemplate, setWorldTemplate] = useState<WorldTemplateKey>('graduation');
  const [worldName, setWorldName] = useState(WORLD_TEMPLATES[0].defaultName);
  const [worldDesc, setWorldDesc] = useState(WORLD_TEMPLATES[0].defaultDesc);
  const [worldPrivacy, setWorldPrivacy] = useState<CustomWorldPrivacy>('public');
  const [shareToPlaza, setShareToPlaza] = useState(true);
  const [selectedFriendIds, setSelectedFriendIds] = useState<number[]>([]);
  const [myFriends, setMyFriends] = useState<FriendItem[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [friendSearch, setFriendSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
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
  }, []);

  const filteredFriends = useMemo(() => {
    const q = friendSearch.trim().toLowerCase();
    if (!q) return myFriends;
    return myFriends.filter(
      (f) => f.nickname.toLowerCase().includes(q) || f.uid.toLowerCase().includes(q)
    );
  }, [myFriends, friendSearch]);

  const handleSelectTemplate = (tplKey: WorldTemplateKey) => {
    setWorldTemplate(tplKey);
    const cfg = getWorldTemplateConfig(tplKey);
    if (cfg.defaultName) setWorldName(cfg.defaultName);
    else setWorldName('');
    setWorldDesc(cfg.defaultDesc);
  };

  const handlePrivacySelect = (p: CustomWorldPrivacy) => {
    setWorldPrivacy(p);
    if (p !== 'public') {
      setShareToPlaza(false);
    }
  };

  const handleTogglePlaza = () => {
    setShareToPlaza((prev) => {
      const next = !prev;
      if (next) setWorldPrivacy('public');
      return next;
    });
  };

  const toggleFriend = (id: number) => {
    setSelectedFriendIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!worldName.trim()) return;
    setSubmitting(true);
    try {
      const { world } = await api.createCustomWorld({
        name: worldName.trim(),
        description: worldDesc.trim(),
        template: worldTemplate,
        privacy: shareToPlaza ? 'public' : worldPrivacy,
        allowedUserIds: worldPrivacy === 'selected_friends' ? selectedFriendIds : undefined,
        shareToPlaza,
        plazaTagline: worldDesc.trim(),
      });
      onToast(
        shareToPlaza
          ? `已创建「${world.name}」并同步发布到卡片广场（ID ${world.code}）✨`
          : `已创建自定义世界「${world.name}」（ID ${world.code}）✨`
      );
      onCreated(world);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '创建失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-panel max-h-[88vh] w-full max-w-md overflow-y-auto rounded-3xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-300" />
            <h3 className="text-base font-semibold text-white">创建自定义共建世界</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="关闭创建世界弹窗"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-amber-200">
              选择主题模板（一键带氛围）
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
                    <div className="mt-0.5 truncate text-[10px] text-slate-400">{tpl.shortTag}</div>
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
              placeholder="例如：川西追星公路、我们的私藏小店地图"
              className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-2 text-sm text-white outline-none focus:border-sky-400/60"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">世界简介 / 广场推荐语（选填）</label>
            <textarea
              rows={2}
              maxLength={140}
              value={worldDesc}
              onChange={(e) => setWorldDesc(e.target.value)}
              placeholder="写一句有画面感的介绍，让大家刷到卡片就想进来探索..."
              className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-2 text-sm text-white outline-none focus:border-sky-400/60"
            />
          </div>

          {/* Publish to Plaza Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-300/30 bg-amber-500/10 px-3.5 py-2.5">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-100">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                同时分享到主页卡片广场
              </div>
              <div className="mt-0.5 text-[11px] text-slate-300">
                开启后所有人都能在广场刷到你的世界卡片并进来探索
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={shareToPlaza}
              onClick={handleTogglePlaza}
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                shareToPlaza ? 'bg-amber-400' : 'bg-slate-600'
              }`}
            >
              <span
                className={`absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  shareToPlaza ? 'translate-x-[1.375rem]' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* Custom World Privacy Selector */}
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-sky-200">
              <Shield className="h-3.5 w-3.5 text-sky-300" />
              访问权限设置
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {CUSTOM_PRIVACY_OPTIONS.map((opt) => {
                const active = worldPrivacy === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handlePrivacySelect(opt.value)}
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
                  暂无好友，创建后可随时在「权限」中补充名单
                </div>
              ) : (
                <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                  {filteredFriends.map((f) => {
                    const checked = selectedFriendIds.includes(f.id);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => toggleFriend(f.id)}
                        className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left transition ${
                          checked
                            ? 'bg-emerald-500/20 ring-1 ring-emerald-400/45'
                            : 'bg-cosmos-950/60 hover:bg-white/5'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <UserAvatar
                            nickname={f.nickname}
                            avatarColor={f.avatarColor}
                            avatarUrl={f.avatarUrl}
                            className="h-6 w-6"
                            textClassName="text-[10px] font-bold"
                          />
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
            className="w-full rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 py-2.5 text-sm font-semibold text-white shadow-star hover:brightness-110 disabled:opacity-50"
          >
            {submitting
              ? '创建中...'
              : shareToPlaza
                ? '创建、发布广场并进入地图'
                : '创建并进入世界地图'}
          </button>
        </form>
      </div>
    </div>
  );
}
