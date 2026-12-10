import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  EyeOff,
  Globe,
  Loader2,
  Lock,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import type { FriendItem, MarkerVisibility } from '../types';
import { UserAvatar } from './UserAvatar';
import { UserStarBadge } from './UserStarBadge';

interface MarkerPrivacySelectorProps {
  visibility: MarkerVisibility;
  selectedFriendIds: number[];
  onChangeVisibility: (v: MarkerVisibility) => void;
  onChangeSelectedFriendIds: (ids: number[]) => void;
  compact?: boolean;
}

const PRIVACY_ITEMS: {
  value: MarkerVisibility;
  label: string;
  desc: string;
  tone: string;
  activeClass: string;
  icon: React.ReactNode;
}[] = [
  {
    value: 'public',
    label: '所有人可见',
    desc: '可进入此世界的用户都能看到',
    tone: 'text-sky-300',
    activeClass: 'border-sky-300/60 bg-sky-500/20 text-sky-100',
    icon: <Globe className="h-3.5 w-3.5" />,
  },
  {
    value: 'friends',
    label: '仅好友可见',
    desc: '仅与你互为好友的人可见',
    tone: 'text-amber-300',
    activeClass: 'border-amber-300/60 bg-amber-400/20 text-amber-100',
    icon: <Users className="h-3.5 w-3.5" />,
  },
  {
    value: 'selected_friends',
    label: '部分好友可见',
    desc: '仅勾选的指定好友可见',
    tone: 'text-emerald-300',
    activeClass: 'border-emerald-300/60 bg-emerald-500/20 text-emerald-100',
    icon: <UserCheck className="h-3.5 w-3.5" />,
  },
  {
    value: 'exclude_friends',
    label: '不让谁看',
    desc: '隐藏给勾选的好友，其他人可见',
    tone: 'text-rose-300',
    activeClass: 'border-rose-300/60 bg-rose-500/20 text-rose-100',
    icon: <EyeOff className="h-3.5 w-3.5" />,
  },
  {
    value: 'private',
    label: '仅自己可见',
    desc: '私密星标，仅自己可见',
    tone: 'text-violet-300',
    activeClass: 'border-violet-300/60 bg-violet-500/20 text-violet-100',
    icon: <Lock className="h-3.5 w-3.5" />,
  },
];

export function MarkerPrivacySelector({
  visibility,
  selectedFriendIds,
  onChangeVisibility,
  onChangeSelectedFriendIds,
  compact = false,
}: MarkerPrivacySelectorProps) {
  const needsFriendPicker = visibility === 'selected_friends' || visibility === 'exclude_friends';
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!needsFriendPicker || loadedOnce) return;
    let active = true;
    setLoadingFriends(true);
    api
      .getFriends()
      .then((res) => {
        if (active) {
          setFriends(res.friends || []);
          setLoadedOnce(true);
        }
      })
      .catch(() => {
        if (active) setFriends([]);
      })
      .finally(() => {
        if (active) setLoadingFriends(false);
      });
    return () => {
      active = false;
    };
  }, [needsFriendPicker, loadedOnce]);

  const filteredFriends = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter(
      (f) => f.nickname.toLowerCase().includes(q) || f.uid.toLowerCase().includes(q)
    );
  }, [friends, search]);

  const toggleFriend = (id: number) => {
    if (selectedFriendIds.includes(id)) {
      onChangeSelectedFriendIds(selectedFriendIds.filter((x) => x !== id));
    } else {
      onChangeSelectedFriendIds([...selectedFriendIds, id]);
    }
  };

  const isExclude = visibility === 'exclude_friends';

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-slate-300">
          谁可以看这个点亮标识（隐私权限）
        </label>
        <span className="text-[10px] text-slate-400">
          {PRIVACY_ITEMS.find((i) => i.value === visibility)?.desc}
        </span>
      </div>

      <div className={`grid gap-1.5 ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'}`}>
        {PRIVACY_ITEMS.map((item) => {
          const active = visibility === item.value;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => onChangeVisibility(item.value)}
              className={`celestial-transition flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-left text-xs font-medium ${
                active
                  ? item.activeClass
                  : 'border-white/10 bg-cosmos-950/65 text-slate-300 hover:border-sky-400/30 hover:text-white'
              }`}
            >
              <span className={active ? '' : item.tone}>{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {needsFriendPicker && (
        <div
          className={`rounded-2xl border p-3 ${
            isExclude
              ? 'border-rose-400/30 bg-rose-500/[0.06]'
              : 'border-emerald-400/30 bg-emerald-500/[0.06]'
          }`}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span
              className={`text-xs font-semibold ${
                isExclude ? 'text-rose-200' : 'text-emerald-200'
              }`}
            >
              {isExclude ? '选择不让谁看到此标记' : '选择可看到此标记的好友'}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                isExclude
                  ? 'bg-rose-500/20 text-rose-100'
                  : 'bg-emerald-500/20 text-emerald-100'
              }`}
            >
              已选 {selectedFriendIds.length} 人
            </span>
          </div>

          {friends.length > 4 && (
            <div className="mb-2 flex items-center gap-1.5 rounded-xl border border-white/10 bg-cosmos-950/80 px-2.5 py-1.5">
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索好友昵称或 UID..."
                className="w-full bg-transparent text-xs text-white placeholder-slate-500 outline-none"
              />
            </div>
          )}

          {loadingFriends ? (
            <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-300" />
              加载好友列表...
            </div>
          ) : friends.length === 0 ? (
            <div className="py-3 text-center text-xs text-slate-400">
              你还没有已添加的好友，请先在「好友」页添加好友，或改用「所有人可见 / 仅自己可见」
            </div>
          ) : (
            <div className="max-h-36 space-y-1 overflow-y-auto pr-0.5">
              {filteredFriends.map((f) => {
                const checked = selectedFriendIds.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => toggleFriend(f.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left transition ${
                      checked
                        ? isExclude
                          ? 'border-rose-400/50 bg-rose-500/20'
                          : 'border-emerald-400/50 bg-emerald-500/20'
                        : 'border-transparent bg-cosmos-950/55 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <UserAvatar
                        nickname={f.nickname}
                        avatarColor={f.avatarColor}
                        avatarUrl={f.avatarUrl}
                        className="h-7 w-7"
                        textClassName="text-xs font-bold"
                      />
                      <UserStarBadge user={f} size="xs" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-white">{f.nickname}</div>
                        <div className="text-[10px] text-slate-400">UID {f.uid}</div>
                      </div>
                    </div>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        checked
                          ? isExclude
                            ? 'border-rose-300 bg-rose-400 text-cosmos-950'
                            : 'border-emerald-300 bg-emerald-400 text-cosmos-950'
                          : 'border-slate-600 text-transparent'
                      }`}
                    >
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
