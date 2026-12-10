import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Crosshair,
  ExternalLink,
  Loader2,
  Search,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { Marker, SearchUserResult, User } from '../types';
import { resolveUserBadge } from '../utils/userBadge';
import { UserAvatar } from './UserAvatar';
import { UserStarBadge } from './UserStarBadge';

export interface ContributorSummary {
  id: number;
  uid: string;
  nickname: string;
  avatarColor: string;
  avatarUrl?: string;
  markerIcon?: string;
  markerColor?: string;
  visitedCount: number;
  wishlistCount: number;
  totalCount: number;
}

interface UserMarkerFilterPopoverProps {
  markers: Marker[];
  currentUser: User | null;
  selectedUserIds: number[];
  onChangeSelectedUserIds: (ids: number[]) => void;
  onFocusUserMarkers: (userId: number) => void;
  onVisitUserWorld?: (uid: string) => void;
  onClose: () => void;
}

export function UserMarkerFilterPopover({
  markers,
  currentUser,
  selectedUserIds,
  onChangeSelectedUserIds,
  onFocusUserMarkers,
  onVisitUserWorld,
  onClose,
}: UserMarkerFilterPopoverProps) {
  const [query, setQuery] = useState('');
  const [remoteUsers, setRemoteUsers] = useState<SearchUserResult[]>([]);
  const [searchingRemote, setSearchingRemote] = useState(false);

  const contributors = useMemo<ContributorSummary[]>(() => {
    const map = new Map<number, ContributorSummary>();
    for (const m of markers) {
      const c = m.creator;
      let entry = map.get(c.id);
      if (!entry) {
        entry = {
          id: c.id,
          uid: c.uid,
          nickname: c.nickname,
          avatarColor: c.avatarColor,
          avatarUrl: c.avatarUrl,
          markerIcon: c.markerIcon,
          markerColor: c.markerColor,
          visitedCount: 0,
          wishlistCount: 0,
          totalCount: 0,
        };
        map.set(c.id, entry);
      }
      entry.totalCount += 1;
      if (m.status === 'visited') entry.visitedCount += 1;
      else entry.wishlistCount += 1;
    }
    return Array.from(map.values()).sort((a, b) => {
      if (currentUser && a.id === currentUser.id) return -1;
      if (currentUser && b.id === currentUser.id) return 1;
      return b.totalCount - a.totalCount;
    });
  }, [markers, currentUser]);

  const contributorIdSet = useMemo(() => new Set(contributors.map((c) => c.id)), [contributors]);

  const filteredContributors = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contributors;
    return contributors.filter(
      (c) =>
        c.nickname.toLowerCase().includes(q) ||
        c.uid.toLowerCase().includes(q) ||
        resolveUserBadge(c).iconLabel.toLowerCase().includes(q)
    );
  }, [contributors, query]);

  // Live search platform users when query is typed so users can also jump to another user's main world
  useEffect(() => {
    const clean = query.trim();
    if (!clean || !currentUser) {
      setRemoteUsers([]);
      setSearchingRemote(false);
      return;
    }
    let cancelled = false;
    setSearchingRemote(true);
    const timer = setTimeout(() => {
      api
        .searchUsers(clean)
        .then((res) => {
          if (!cancelled) {
            setRemoteUsers((res.users || []).filter((u) => !contributorIdSet.has(u.id)));
          }
        })
        .catch(() => {
          if (!cancelled) setRemoteUsers([]);
        })
        .finally(() => {
          if (!cancelled) setSearchingRemote(false);
        });
    }, 240);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, currentUser, contributorIdSet]);

  const toggleUser = (userId: number) => {
    if (selectedUserIds.includes(userId)) {
      onChangeSelectedUserIds(selectedUserIds.filter((id) => id !== userId));
    } else {
      onChangeSelectedUserIds([...selectedUserIds, userId]);
    }
  };

  const myContributor = currentUser ? contributors.find((c) => c.id === currentUser.id) : null;
  const isOnlyMine =
    Boolean(currentUser) &&
    selectedUserIds.length === 1 &&
    selectedUserIds[0] === currentUser?.id;

  return (
    <div className="glass-panel pointer-events-auto flex max-h-[62vh] w-[min(calc(100vw-1.5rem),21.5rem)] flex-col overflow-hidden rounded-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.08] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-sky-300" />
          <span className="text-xs font-semibold text-white">按用户筛选标记</span>
          <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-200">
            {contributors.length} 位点亮者
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭用户筛选面板"
          className="rounded-full p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Search bar */}
      <div className="border-b border-white/[0.06] px-3 py-2.5">
        <div className="flex items-center gap-2 rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-2.5 py-1.5 focus-within:border-sky-300/60">
          <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索昵称 / UID / 星标形状..."
            className="w-full bg-transparent text-xs text-white placeholder-slate-500 outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded-full p-0.5 text-slate-400 hover:text-white"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Quick actions */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeSelectedUserIds([])}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
              selectedUserIds.length === 0
                ? 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-300/50'
                : 'bg-white/[0.05] text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            全部用户 ({markers.length})
          </button>
          {myContributor && (
            <button
              type="button"
              onClick={() =>
                onChangeSelectedUserIds(isOnlyMine ? [] : [myContributor.id])
              }
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                isOnlyMine
                  ? 'bg-amber-400/25 text-amber-100 ring-1 ring-amber-300/55'
                  : 'bg-white/[0.05] text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <UserCheck className="h-3 w-3 text-amber-300" />
              只看我的 ({myContributor.totalCount})
            </button>
          )}
          {selectedUserIds.length > 0 && (
            <button
              type="button"
              onClick={() => onChangeSelectedUserIds([])}
              className="ml-auto text-[11px] text-sky-300 hover:text-sky-200"
            >
              重置筛选
            </button>
          )}
        </div>
      </div>

      {/* Contributors List */}
      <div className="flex-1 overflow-y-auto px-2 py-2">
        {filteredContributors.length === 0 ? (
          <div className="px-3 py-5 text-center text-xs text-slate-400">
            {contributors.length === 0
              ? '当前世界还没有任何星标，快去点亮第一颗星吧 ✨'
              : '本世界内未找到匹配该关键词的点亮者'}
          </div>
        ) : (
          <div className="space-y-1">
            {filteredContributors.map((c) => {
              const checked = selectedUserIds.includes(c.id);
              const badge = resolveUserBadge(c);
              const isMe = currentUser?.id === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => toggleUser(c.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleUser(c.id);
                    }
                  }}
                  className={`celestial-transition flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${
                    checked
                      ? 'border-sky-300/50 bg-sky-500/15'
                      : 'border-transparent bg-white/[0.025] hover:border-white/10 hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="relative shrink-0">
                      <UserAvatar
                        nickname={c.nickname}
                        avatarColor={c.avatarColor}
                        avatarUrl={c.avatarUrl}
                        className="h-9 w-9 ring-1 ring-white/15"
                        textClassName="text-xs font-bold"
                      />
                      <span className="absolute -bottom-1 -right-1">
                        <UserStarBadge
                          user={c}
                          size="xs"
                          title={`专属星标：${badge.iconLabel}`}
                        />
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-white">
                          {c.nickname}
                        </span>
                        {isMe && (
                          <span className="rounded bg-amber-400/20 px-1 py-0.2 text-[10px] font-medium text-amber-200">
                            我
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                        <span>UID {c.uid}</span>
                        <span>·</span>
                        <span style={{ color: badge.markerColor }}>{badge.iconLabel}</span>
                        <span>·</span>
                        <span className="text-slate-300">
                          {c.visitedCount} 已亮{c.wishlistCount > 0 ? ` / ${c.wishlistCount} 想去` : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      title={`定位到 ${c.nickname} 的星标`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onChangeSelectedUserIds([c.id]);
                        onFocusUserMarkers(c.id);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-sky-400/15 hover:text-sky-200"
                    >
                      <Crosshair className="h-3.5 w-3.5" />
                    </button>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border transition ${
                        checked
                          ? 'border-sky-300 bg-sky-400 text-cosmos-950'
                          : 'border-slate-600 bg-cosmos-950/60 text-transparent'
                      }`}
                    >
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Remote user search results (users not yet in this world) */}
        {query.trim() && currentUser && (searchingRemote || remoteUsers.length > 0) && (
          <div className="mt-2.5 border-t border-white/[0.08] pt-2">
            <div className="mb-1.5 flex items-center justify-between px-1 text-[10px] font-medium text-slate-400">
              <span className="flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-sky-300" />
                其他匹配星友（本世界暂无标记）
              </span>
              {searchingRemote && <Loader2 className="h-3 w-3 animate-spin text-sky-300" />}
            </div>
            <div className="space-y-1">
              {remoteUsers.slice(0, 4).map((u) => {
                const badge = resolveUserBadge(u);
                return (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-2.5 py-1.5"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <UserAvatar
                        nickname={u.nickname}
                        avatarColor={u.avatarColor}
                        avatarUrl={u.avatarUrl}
                        className="h-7 w-7"
                        textClassName="text-xs font-bold"
                      />
                      <UserStarBadge user={u} size="xs" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-slate-200">
                          {u.nickname}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          UID {u.uid} · {badge.iconLabel}
                        </div>
                      </div>
                    </div>
                    {onVisitUserWorld && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onVisitUserWorld(u.uid);
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-500/20 px-2.5 py-1 text-[10px] font-medium text-sky-200 ring-1 ring-sky-400/35 hover:bg-sky-500/30"
                      >
                        进主世界
                        <ExternalLink className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer hint */}
      <div className="flex items-center justify-between border-t border-white/[0.06] bg-cosmos-950/50 px-3.5 py-2 text-[10px] text-slate-400">
        <span>支持多选对比不同星友的专属标识</span>
        {selectedUserIds.length > 0 && (
          <span className="font-semibold text-sky-300">已选 {selectedUserIds.length} 人</span>
        )}
      </div>
    </div>
  );
}
