import React, { useEffect, useState } from 'react';
import {
  Check,
  EyeOff,
  Globe2,
  Lock,
  MessageCircle,
  Search,
  Sparkles,
  UserCircle2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { FriendItem, FriendRequestItem, SearchUserResult, User } from '../types';
import { FriendProfileModal } from './FriendProfileModal';
import { UserAvatar } from './UserAvatar';

interface FriendsTabProps {
  currentUser: User;
  onVisitMainWorld: (uid: string) => void;
  onStartDm: (peer: User) => void;
  onFriendCountChanged: () => void;
  onToast: (msg: string) => void;
}

export function FriendsTab({
  onVisitMainWorld,
  onStartDm,
  onFriendCountChanged,
  onToast,
}: FriendsTabProps) {
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [requests, setRequests] = useState<FriendRequestItem[]>([]);
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState<SearchUserResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [profileUid, setProfileUid] = useState<string | null>(null);

  const loadFriends = async () => {
    try {
      const res = await api.getFriends();
      setFriends(res.friends);
      setRequests(res.incomingRequests);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadFriends();
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchText.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const res = await api.searchUsers(searchText.trim());
      setSearchResults(res.users);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '搜索失败');
    } finally {
      setSearching(false);
    }
  };

  const handleSendRequest = async (uid: string) => {
    try {
      const res = await api.sendFriendRequest(uid);
      onToast(res.message);
      const updated = await api.searchUsers(searchText.trim());
      setSearchResults(updated.users);
      await loadFriends();
      onFriendCountChanged();
    } catch (err) {
      onToast(err instanceof Error ? err.message : '发送申请失败');
    }
  };

  const handleRespond = async (requestId: number, action: 'accept' | 'reject') => {
    try {
      await api.respondFriendRequest(requestId, action);
      onToast(action === 'accept' ? '已同意好友申请 ✨' : '已忽略该申请');
      await loadFriends();
      onFriendCountChanged();
    } catch (err) {
      onToast(err instanceof Error ? err.message : '处理失败');
    }
  };

  return (
    <div className="relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col overflow-y-auto px-4 pb-24 pt-6">
      <div className="mb-4">
        <h2 className="text-xl font-bold text-white">星旅好友</h2>
        <p className="mt-0.5 text-xs text-slate-400">
          通过 UID 查找并添加好友，访问对方的主世界并为 TA 点亮足迹
        </p>
      </div>

      {/* UID Search Bar */}
      <form onSubmit={handleSearch} className="glass-pill mb-5 flex items-center gap-2 rounded-2xl px-3.5 py-2">
        <Search className="h-4 w-4 text-sky-300" />
        <input
          type="text"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="输入好友 UID（如 100001 / 100002）或昵称查找..."
          className="flex-1 bg-transparent text-sm text-white placeholder-slate-500 outline-none"
        />
        <button
          type="submit"
          disabled={searching}
          className="rounded-xl bg-sky-500/25 px-3 py-1 text-xs font-medium text-sky-100 hover:bg-sky-500/40"
        >
          {searching ? '查找中' : '查找'}
        </button>
      </form>

      {/* Search Results */}
      {searchResults.length > 0 && (
        <div className="glass-panel mb-5 rounded-3xl p-4">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
            <span>查找结果</span>
            <button onClick={() => setSearchResults([])} className="text-sky-300 hover:underline">
              收起
            </button>
          </div>
          <div className="space-y-2.5">
            {searchResults.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-2xl bg-cosmos-950/65 p-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <UserAvatar
                    nickname={u.nickname}
                    avatarColor={u.avatarColor}
                    avatarUrl={u.avatarUrl}
                    className="h-10 w-10"
                    textClassName="text-sm font-bold"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white">
                      {u.nickname}
                      <span className="ml-2 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-normal text-sky-300">
                        UID {u.uid}
                      </span>
                    </div>
                    <div className="truncate text-xs text-slate-400">{u.bio || '星屿探索者'}</div>
                  </div>
                </div>
                <div className="ml-2 flex shrink-0 items-center gap-1.5">
                  <button
                    onClick={() => setProfileUid(u.uid)}
                    className="rounded-xl bg-white/10 px-2.5 py-1.5 text-xs text-slate-100 hover:bg-white/15"
                  >
                    主页
                  </button>
                  <button
                    onClick={() => onVisitMainWorld(u.uid)}
                    className="rounded-xl bg-indigo-500/25 px-2.5 py-1.5 text-xs text-indigo-100 hover:bg-indigo-500/40"
                  >
                    访问主世界
                  </button>
                  {u.friendStatus === 'none' && (
                    <button
                      onClick={() => handleSendRequest(u.uid)}
                      className="flex items-center gap-1 rounded-xl bg-sky-500 px-2.5 py-1.5 text-xs font-medium text-white"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      加好友
                    </button>
                  )}
                  {u.friendStatus === 'outgoing' && (
                    <span className="text-xs text-amber-300">等待验证</span>
                  )}
                  {u.friendStatus === 'accepted' && (
                    <span className="text-xs text-emerald-300">已是好友</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Incoming Friend Requests */}
      {requests.length > 0 && (
        <div className="glass-panel mb-5 rounded-3xl border-amber-300/30 p-4">
          <h3 className="mb-3 text-xs font-semibold text-amber-200">
            新的好友申请（{requests.length}）
          </h3>
          <div className="space-y-2.5">
            {requests.map((req) => (
              <div
                key={req.requestId}
                className="flex items-center justify-between rounded-2xl bg-cosmos-950/70 p-3"
              >
                <div className="flex items-center gap-3">
                  <UserAvatar
                    nickname={req.user.nickname}
                    avatarColor={req.user.avatarColor}
                    avatarUrl={req.user.avatarUrl}
                    className="h-9 w-9"
                    textClassName="text-xs font-bold"
                  />
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {req.user.nickname}{' '}
                      <span className="text-[11px] font-normal text-sky-300">UID {req.user.uid}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">请求添加你为星旅好友</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleRespond(req.requestId, 'accept')}
                    className="flex items-center gap-1 rounded-xl bg-emerald-500/25 px-3 py-1.5 text-xs font-medium text-emerald-200 ring-1 ring-emerald-400/40 hover:bg-emerald-500/40"
                  >
                    <Check className="h-3.5 w-3.5" />
                    同意
                  </button>
                  <button
                    onClick={() => handleRespond(req.requestId, 'reject')}
                    className="rounded-xl bg-white/5 p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Friends List */}
      <div className="glass-panel flex-1 rounded-3xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">我的好友（{friends.length}）</h3>
          <span className="text-[11px] text-slate-400">点击好友可查看主页或设置隐私权限</span>
        </div>

        {friends.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            还没有好友，在上方输入 UID（例如 100001、100002）添加吧 ✨
          </div>
        ) : (
          <div className="space-y-2.5">
            {friends.map((f) => (
              <div
                key={f.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-sky-400/15 bg-cosmos-950/60 p-3.5 transition hover:border-sky-300/35 sm:flex-row sm:items-center"
              >
                <button
                  type="button"
                  onClick={() => setProfileUid(f.uid)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <UserAvatar
                    nickname={f.nickname}
                    avatarColor={f.avatarColor}
                    avatarUrl={f.avatarUrl}
                    className="h-11 w-11 shadow-star"
                    textClassName="text-base font-bold"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-white">{f.nickname}</span>
                      <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-300">
                        UID {f.uid}
                      </span>
                      {f.blockedFromMyMainWorld && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-200 ring-1 ring-rose-400/30">
                          <EyeOff className="h-2.5 w-2.5" />
                          不让 TA 看我世界
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-slate-400">{f.bio || '收集旅途中的星光'}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2.5 text-[11px] text-amber-200/85">
                      <span className="flex items-center gap-1">
                        <Sparkles className="h-3 w-3 text-amber-300" />
                        已点亮 {f.litCities} 城 · {f.visitedCount} 处
                      </span>
                      {typeof f.mutualFriendCount === 'number' && (
                        <span className="flex items-center gap-1 text-emerald-300/85">
                          <Users className="h-3 w-3" />
                          共同好友 {f.mutualFriendCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setProfileUid(f.uid)}
                    className="flex items-center justify-center gap-1 rounded-xl bg-white/10 px-2.5 py-2 text-xs font-medium text-sky-100 ring-1 ring-white/10 hover:bg-white/15"
                  >
                    <UserCircle2 className="h-3.5 w-3.5 text-sky-300" />
                    主页
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (f.canVisitTheirMainWorld === false) {
                        onToast(f.visitDenyReason || '对方已设置隐私权限，暂无法进入主世界');
                        return;
                      }
                      onVisitMainWorld(f.uid);
                    }}
                    className={`flex flex-1 items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-medium transition sm:flex-none ${
                      f.canVisitTheirMainWorld === false
                        ? 'bg-white/5 text-slate-400 ring-1 ring-white/10 hover:bg-white/10'
                        : 'bg-gradient-to-r from-sky-500/30 to-indigo-500/30 text-sky-100 ring-1 ring-sky-400/35 hover:brightness-110'
                    }`}
                  >
                    {f.canVisitTheirMainWorld === false ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : (
                      <Globe2 className="h-3.5 w-3.5" />
                    )}
                    主世界
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartDm(f)}
                    className="flex items-center justify-center gap-1 rounded-xl bg-white/5 px-2.5 py-2 text-xs text-slate-200 ring-1 ring-white/10 hover:bg-white/10"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    私信
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {profileUid && (
        <FriendProfileModal
          uid={profileUid}
          onClose={() => setProfileUid(null)}
          onVisitMainWorld={onVisitMainWorld}
          onStartDm={onStartDm}
          onBlockChanged={(userId, blocked) => {
            setFriends((prev) =>
              prev.map((item) =>
                item.id === userId ? { ...item, blockedFromMyMainWorld: blocked } : item
              )
            );
          }}
          onToast={onToast}
        />
      )}
    </div>
  );
}
