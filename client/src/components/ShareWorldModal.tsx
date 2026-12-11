import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Globe2,
  Image as ImageIcon,
  PlusCircle,
  Search,
  Send,
  Share2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { FriendItem, User, World } from '../types';
import { UserAvatar } from './UserAvatar';

interface ShareWorldModalProps {
  currentUser: User;
  /** Pre-selected custom world; if null, lets user choose from myCustomWorlds */
  initialWorld: World | null;
  myCustomWorlds: World[];
  initialTab?: 'plaza' | 'friends' | 'link';
  onClose: () => void;
  onWorldUpdated: (world: World) => void;
  onOpenCreateWorld?: () => void;
  onOpenPosterModal?: (world: World) => void;
  onToast: (msg: string) => void;
}

export function ShareWorldModal({
  currentUser,
  initialWorld,
  myCustomWorlds,
  initialTab,
  onClose,
  onWorldUpdated,
  onOpenCreateWorld,
  onOpenPosterModal,
  onToast,
}: ShareWorldModalProps) {
  const [selectedWorld, setSelectedWorld] = useState<World | null>(
    initialWorld || myCustomWorlds[0] || null
  );
  const isOwner = Boolean(selectedWorld && selectedWorld.ownerId === currentUser.id);
  const [tab, setTab] = useState<'plaza' | 'friends' | 'link'>(
    initialTab || (isOwner ? 'plaza' : 'friends')
  );

  // Plaza publish form state
  const [shareToPlaza, setShareToPlaza] = useState<boolean>(
    Boolean(selectedWorld?.shareToPlaza)
  );
  const [plazaTagline, setPlazaTagline] = useState<string>(
    selectedWorld?.plazaTagline || selectedWorld?.description || ''
  );
  const [savingPlaza, setSavingPlaza] = useState(false);

  // Friend share state
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [friendSearch, setFriendSearch] = useState('');
  const [selectedFriendIds, setSelectedFriendIds] = useState<number[]>([]);
  const [shareNote, setShareNote] = useState('');
  const [sendingFriends, setSendingFriends] = useState(false);

  useEffect(() => {
    if (!selectedWorld) return;
    setShareToPlaza(Boolean(selectedWorld.shareToPlaza));
    setPlazaTagline(selectedWorld.plazaTagline || selectedWorld.description || '');
    if (selectedWorld.ownerId !== currentUser.id && tab === 'plaza') {
      setTab('friends');
    }
  }, [selectedWorld, currentUser.id, tab]);

  useEffect(() => {
    let alive = true;
    setLoadingFriends(true);
    api
      .getFriends()
      .then((res) => {
        if (alive) setFriends(res.friends || []);
      })
      .catch(() => {
        if (alive) setFriends([]);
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
    if (!q) return friends;
    return friends.filter(
      (f) => f.nickname.toLowerCase().includes(q) || f.uid.toLowerCase().includes(q)
    );
  }, [friends, friendSearch]);

  const toggleFriend = (id: number) => {
    setSelectedFriendIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSavePlaza = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorld || !isOwner) return;
    setSavingPlaza(true);
    try {
      const res = await api.updateWorldPlaza(selectedWorld.id, {
        shareToPlaza,
        plazaTagline: plazaTagline.trim(),
      });
      setSelectedWorld(res.world);
      onWorldUpdated(res.world);
      onToast(
        shareToPlaza
          ? `已将「${res.world.name}」发布到主页卡片广场 ✨`
          : `已将「${res.world.name}」从广场撤回`
      );
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : '保存广场状态失败');
    } finally {
      setSavingPlaza(false);
    }
  };

  const handleSendToFriends = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorld || selectedFriendIds.length === 0) return;
    setSendingFriends(true);
    try {
      const res = await api.shareWorldToFriends(selectedWorld.id, {
        friendIds: selectedFriendIds,
        note: shareNote.trim(),
      });
      onToast(`已将「${selectedWorld.name}」私信分享给 ${res.sharedCount} 位好友 ✨`);
      setSelectedFriendIds([]);
      setShareNote('');
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : '分享给好友失败');
    } finally {
      setSendingFriends(false);
    }
  };

  const handleCopyInvite = () => {
    if (!selectedWorld) return;
    const url = `${window.location.origin}/?world=${selectedWorld.code}`;
    const text = `✨ 邀请你加入我的星空共建地图「${selectedWorld.name}」！扫码或点链接直接看，还能一起点亮地图和约伴 👉 ${url} （世界码：${selectedWorld.code}）`;
    navigator.clipboard?.writeText(text).catch(() => {});
    onToast('已复制自定义世界邀请文案与直达链接 ✨');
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
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/30">
              <Share2 className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-base font-semibold text-white">分享自定义世界</h3>
              <p className="text-[11px] text-slate-400">
                可发布到主页卡片广场，或私信直发给好友
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="关闭分享弹窗"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* World Selector when user has multiple custom worlds and no fixed world was locked */}
        {!initialWorld && (
          <div className="mb-4">
            <div className="mb-1.5 flex items-center justify-between text-xs text-slate-300">
              <span>选择要分享的自定义世界</span>
              {onOpenCreateWorld && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCreateWorld();
                  }}
                  className="flex items-center gap-1 text-[11px] font-medium text-sky-300 hover:underline"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  新建世界
                </button>
              )}
            </div>
            {myCustomWorlds.length === 0 ? (
              <div className="rounded-2xl border border-sky-400/20 bg-cosmos-950/60 p-4 text-center">
                <p className="text-xs text-slate-300">你还没有创建或加入自定义世界</p>
                {onOpenCreateWorld && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCreateWorld();
                    }}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-star"
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    去创建第一个自定义世界
                  </button>
                )}
              </div>
            ) : (
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {myCustomWorlds.map((w) => {
                  const active = selectedWorld?.id === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setSelectedWorld(w)}
                      className={`shrink-0 rounded-2xl border px-3 py-2 text-left transition ${
                        active
                          ? 'border-sky-300/60 bg-sky-500/20 text-white ring-1 ring-sky-300/40'
                          : 'border-sky-400/15 bg-cosmos-950/60 text-slate-300 hover:border-sky-400/35'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        <span className="max-w-[130px] truncate">{w.name}</span>
                        {w.shareToPlaza && (
                          <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[9px] text-amber-200">
                            广场中
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        ID {w.code} · {w.litCities}城
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {selectedWorld && (
          <>
            {/* Selected World Summary Pill */}
            <div className="mb-3.5 flex items-center justify-between rounded-2xl border border-white/10 bg-cosmos-950/65 px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span className="truncate text-sm font-semibold text-white">
                    {selectedWorld.name}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  ID 码 {selectedWorld.code} · {selectedWorld.memberCount}人共建 ·{' '}
                  {selectedWorld.visitedCount + selectedWorld.wishlistCount}个坐标
                </div>
              </div>
              {selectedWorld.shareToPlaza && (
                <span className="shrink-0 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-medium text-emerald-200 ring-1 ring-emerald-400/35">
                  已在广场展示
                </span>
              )}
            </div>

            {/* Mode Switch Tabs */}
            <div className="mb-4 grid grid-cols-3 gap-1 rounded-2xl bg-cosmos-950/75 p-1">
              {isOwner && (
                <button
                  type="button"
                  onClick={() => setTab('plaza')}
                  className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition ${
                    tab === 'plaza'
                      ? 'bg-amber-400/20 text-amber-100 ring-1 ring-amber-300/45'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Globe2 className="h-3.5 w-3.5" />
                  发布广场
                </button>
              )}
              <button
                type="button"
                onClick={() => setTab('friends')}
                className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition ${
                  !isOwner ? 'col-span-2' : ''
                } ${
                  tab === 'friends'
                    ? 'bg-sky-500/25 text-white ring-1 ring-sky-300/45'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                发给好友
              </button>
              <button
                type="button"
                onClick={() => setTab('link')}
                className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition ${
                  tab === 'link'
                    ? 'bg-indigo-500/25 text-white ring-1 ring-indigo-300/45'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Copy className="h-3.5 w-3.5" />
                链接/海报
              </button>
            </div>

            {/* Tab 1: Publish to Plaza */}
            {tab === 'plaza' && isOwner && (
              <form onSubmit={handleSavePlaza} className="space-y-3.5">
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-300/25 bg-amber-500/10 px-3.5 py-3">
                  <div>
                    <div className="text-xs font-semibold text-white">
                      公开展示到主页卡片广场
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-300">
                      开启后所有人都可在广场刷到并加入探索该世界
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={shareToPlaza}
                    onClick={() => setShareToPlaza((v) => !v)}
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

                <div>
                  <label className="mb-1 block text-xs text-slate-300">
                    广场卡片推荐语（展示在卡片正文里）
                  </label>
                  <textarea
                    rows={3}
                    maxLength={120}
                    value={plazaTagline}
                    onChange={(e) => setPlazaTagline(e.target.value)}
                    placeholder="写一句有画面感的介绍，让大家刷到卡片就想点进来逛逛..."
                    className="w-full rounded-2xl border border-sky-400/20 bg-cosmos-950/80 px-3.5 py-2.5 text-xs leading-relaxed text-white outline-none focus:border-sky-400/60"
                  />
                  <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                    <span>
                      {shareToPlaza
                        ? '发布到广场时，世界权限将自动设为「全部人开放」'
                        : '撤回后不会删除世界与标注，仅不再出现在公共广场'}
                    </span>
                    <span>{plazaTagline.length}/120</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingPlaza}
                  className="w-full rounded-2xl bg-gradient-to-r from-amber-500 to-sky-500 py-2.5 text-sm font-semibold text-white shadow-gold transition hover:brightness-110 disabled:opacity-50"
                >
                  {savingPlaza
                    ? '保存中...'
                    : shareToPlaza
                      ? '✨ 发布并展示到卡片广场'
                      : '保存设置（从广场撤回）'}
                </button>
              </form>
            )}

            {/* Tab 2: Share to Friends via DM */}
            {tab === 'friends' && (
              <form onSubmit={handleSendToFriends} className="space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>选择接收好友（已选 {selectedFriendIds.length} 人）</span>
                  {friends.length > 0 && (
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setSelectedFriendIds(friends.map((f) => f.id))}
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

                {friends.length >= 4 && (
                  <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-cosmos-950/75 px-3 py-1.5">
                    <Search className="h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={friendSearch}
                      onChange={(e) => setFriendSearch(e.target.value)}
                      placeholder="搜索好友昵称或 UID..."
                      className="flex-1 bg-transparent text-xs text-white placeholder-slate-500 outline-none"
                    />
                  </div>
                )}

                {loadingFriends ? (
                  <div className="py-5 text-center text-xs text-slate-400">加载好友中...</div>
                ) : friends.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-cosmos-950/60 py-6 text-center text-xs text-slate-400">
                    还没有星旅好友，可先切换「链接/海报」复制邀请码发给微信好友
                  </div>
                ) : (
                  <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                    {filteredFriends.map((f) => {
                      const checked = selectedFriendIds.includes(f.id);
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => toggleFriend(f.id)}
                          className={`flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left transition ${
                            checked
                              ? 'bg-sky-500/20 ring-1 ring-sky-300/50'
                              : 'bg-cosmos-950/60 hover:bg-white/5'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <UserAvatar
                              nickname={f.nickname}
                              avatarColor={f.avatarColor}
                              avatarUrl={f.avatarUrl}
                              className="h-8 w-8"
                              textClassName="text-xs font-bold"
                            />
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-white">
                                {f.nickname}
                              </div>
                              <div className="text-[10px] text-slate-400">UID {f.uid}</div>
                            </div>
                          </div>
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              checked
                                ? 'border-sky-300 bg-sky-400 text-cosmos-950'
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

                <div>
                  <input
                    type="text"
                    maxLength={120}
                    value={shareNote}
                    onChange={(e) => setShareNote(e.target.value)}
                    placeholder="捎一句话（选填），例如：快来帮我补上你去过的城市！"
                    className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400/60"
                  />
                </div>

                <button
                  type="submit"
                  disabled={sendingFriends || selectedFriendIds.length === 0}
                  className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-500 py-2.5 text-sm font-semibold text-white shadow-star transition hover:brightness-110 disabled:opacity-45"
                >
                  <Send className="h-4 w-4" />
                  {sendingFriends
                    ? '发送中...'
                    : `私信分享给好友${selectedFriendIds.length > 0 ? ` (${selectedFriendIds.length})` : ''}`}
                </button>
              </form>
            )}

            {/* Tab 3: Copy Link & Poster */}
            {tab === 'link' && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-sky-400/20 bg-cosmos-950/70 p-3.5 text-center">
                  <div className="text-[11px] text-slate-400">自定义世界 6 位专属 ID 码</div>
                  <div className="mt-1 font-mono text-2xl font-bold tracking-[0.22em] text-amber-200">
                    {selectedWorld.code}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    好友在广场或搜索框输入 ID 码即可直达共建
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-500 py-2.5 text-sm font-semibold text-white shadow-star hover:brightness-110"
                >
                  <Copy className="h-4 w-4" />
                  复制邀请文案 + 微信直达链接
                </button>

                {onOpenPosterModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPosterModal(selectedWorld);
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-amber-300/35 bg-amber-400/15 py-2.5 text-sm font-semibold text-amber-100 hover:bg-amber-400/25"
                  >
                    <ImageIcon className="h-4 w-4" />
                    生成朋友圈分享海报卡片
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
