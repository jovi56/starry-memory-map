import { useEffect, useRef, useState } from 'react';
import { Globe2, MapPin, Search, UserPlus, Users, X, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import type { LocationCandidate, SearchUserResult, World } from '../types';
import type { MapRegionMode } from './ChinaStarMap';
import { UserAvatar } from './UserAvatar';

const TYPE_META: Record<LocationCandidate['type'], { label: string; badgeClass: string }> = {
  street: { label: '街道/道路', badgeClass: 'bg-cyan-500/20 text-cyan-200 ring-cyan-400/35' },
  village: { label: '村落/社区', badgeClass: 'bg-emerald-500/20 text-emerald-200 ring-emerald-400/35' },
  town: { label: '乡镇/街道', badgeClass: 'bg-amber-500/20 text-amber-200 ring-amber-400/35' },
  district: { label: '区/县', badgeClass: 'bg-indigo-500/20 text-indigo-200 ring-indigo-400/35' },
  city: { label: '城市地标', badgeClass: 'bg-sky-500/20 text-sky-200 ring-sky-400/35' },
  poi: { label: '具体地点', badgeClass: 'bg-fuchsia-500/20 text-fuchsia-200 ring-fuchsia-400/35' },
};

const CHINA_EXAMPLES = ['西湖区龙井村', '大理喜洲镇', '上海武康路', '三里屯街道', '乌镇'];
const WORLD_EXAMPLES = ['巴黎埃菲尔铁塔', '东京涩谷', '伦敦大本钟', '冰岛雷克雅未克', '纽约时代广场'];

interface BottomSearchBarProps {
  canEdit: boolean;
  mapRegion?: MapRegionMode;
  onSelectLocation: (loc: LocationCandidate, openAddModal: boolean) => void;
  onSelectWorld: (world: World) => void;
  onVisitUserMainWorld: (uid: string) => void;
  onToast: (msg: string) => void;
}

export function BottomSearchBar({
  canEdit,
  mapRegion = 'china',
  onSelectLocation,
  onSelectWorld,
  onVisitUserMainWorld,
  onToast,
}: BottomSearchBarProps) {
  const quickExamples = mapRegion === 'china' ? CHINA_EXAMPLES : WORLD_EXAMPLES;
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<'place' | 'world' | 'user'>('place');
  const [locations, setLocations] = useState<LocationCandidate[]>([]);
  const [worlds, setWorlds] = useState<World[]>([]);
  const [users, setUsers] = useState<SearchUserResult[]>([]);
  const [loading, setLoading] = useState(false);
  const reqSeqRef = useRef(0);

  useEffect(() => {
    if (!expanded) return;
    const seq = ++reqSeqRef.current;
    const delay = tab === 'place' && query.trim() ? 360 : 180;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        if (tab === 'place') {
          const res = await api.searchLocations(query);
          if (seq === reqSeqRef.current) setLocations(res.locations);
        } else if (tab === 'world') {
          const res = await api.searchWorlds(query);
          if (seq === reqSeqRef.current) setWorlds(res.worlds);
        } else {
          const res = await api.searchUsers(query);
          if (seq === reqSeqRef.current) setUsers(res.users);
        }
      } catch {
        // ignore transient search errors
      } finally {
        if (seq === reqSeqRef.current) setLoading(false);
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [query, tab, expanded]);

  const handleJoinAndOpen = async (w: World) => {
    try {
      const res = await api.joinCustomWorld(w.code);
      onSelectWorld(res.world);
      setExpanded(false);
      onToast(res.alreadyMember ? `已切换至「${res.world.name}」` : `已加入并进入「${res.world.name}」✨`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '加入失败');
    }
  };

  const handleAddFriend = async (uid: string) => {
    try {
      const res = await api.sendFriendRequest(uid);
      onToast(res.message);
      const updated = await api.searchUsers(query);
      setUsers(updated.users);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '发送申请失败');
    }
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[4.9rem] z-30 flex flex-col items-center px-3">
      {/* Expanded Tencent-Map-style Search Results Drawer */}
      {expanded && (
        <div className="glass-panel pointer-events-auto mb-2 w-full max-w-xl overflow-hidden rounded-3xl">
          <div className="flex items-center justify-between border-b border-sky-300/15 px-3 py-2">
            <div className="flex items-center gap-1 text-xs">
              {(
                [
                  { key: 'place', label: '搜城镇/村/街道' },
                  { key: 'world', label: '搜世界/ID码' },
                  { key: 'user', label: '搜用户/UID' },
                ] as const
              ).map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`rounded-full px-3 py-1 font-medium transition ${
                    tab === t.key
                      ? 'bg-sky-500/30 text-sky-100 ring-1 ring-sky-400/45'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => setExpanded(false)}
              className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto p-2">
            {loading && (
              <div className="py-6 text-center text-xs text-slate-400">
                {tab === 'place'
                  ? mapRegion === 'china'
                    ? '正在全国真实地图中检索城镇、乡村与街道...'
                    : '正在全球真实地图中检索国家、城市与街道...'
                  : '正在星图中检索...'}
              </div>
            )}

            {!loading && tab === 'place' && (
              <div className="space-y-1">
                {!query.trim() && (
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5 px-2 pt-1">
                    <span className="text-[10px] text-slate-400">试试精准搜：</span>
                    {quickExamples.map((ex) => (
                      <button
                        key={ex}
                        onClick={() => setQuery(ex)}
                        className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] text-sky-200 ring-1 ring-sky-400/25 hover:bg-sky-500/25"
                      >
                        {ex}
                      </button>
                    ))}
                  </div>
                )}
                {locations.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    未找到匹配地点，可输入国家/城市+街区或地标名（如「东京涩谷」「巴黎卢浮宫」「杭州市西湖区龙井村」）
                  </div>
                ) : (
                  locations.map((loc, idx) => {
                    const meta = TYPE_META[loc.type] || TYPE_META.town;
                    return (
                      <div
                        key={`${loc.city}-${loc.town}-${loc.lng}-${idx}`}
                        className="flex items-center justify-between rounded-xl px-3 py-2 transition hover:bg-sky-400/10"
                      >
                        <button
                          onClick={() => {
                            onSelectLocation(loc, false);
                            setExpanded(false);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <MapPin className="h-4 w-4 shrink-0 text-sky-400" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-medium text-white">
                                {loc.placeName}
                              </span>
                              <span
                                className={`shrink-0 rounded-full px-1.5 py-0.2 text-[9px] ring-1 ${meta.badgeClass}`}
                              >
                                {meta.label}
                              </span>
                            </div>
                            <div className="mt-0.5 truncate text-[10px] text-slate-400">
                              {loc.address || `${loc.province} ${loc.city} ${loc.district || ''} ${loc.town}`}
                            </div>
                          </div>
                        </button>
                        {canEdit && (
                          <button
                            onClick={() => {
                              onSelectLocation(loc, true);
                              setExpanded(false);
                            }}
                            className="ml-2 flex shrink-0 items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-1 text-[11px] font-medium text-amber-200 ring-1 ring-amber-300/35 hover:bg-amber-400/30"
                          >
                            <Sparkles className="h-3 w-3" />
                            标记
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {!loading && tab === 'world' && (
              <div className="space-y-1.5">
                {!query.trim() ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    输入自定义世界 ID 码（如 <span className="text-amber-300">884210</span> 或{' '}
                    <span className="text-amber-300">662026</span>）或世界名称搜索
                  </div>
                ) : worlds.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400">未找到对应的自定义世界</div>
                ) : (
                  worlds.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between rounded-xl bg-cosmos-900/50 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-white">{w.name}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          ID: {w.code} · {w.memberCount}人共建 · {w.litCities}城点亮
                        </div>
                      </div>
                      <button
                        onClick={() => handleJoinAndOpen(w)}
                        className="ml-2 shrink-0 rounded-full bg-sky-500/25 px-3 py-1 text-xs font-medium text-sky-100 ring-1 ring-sky-400/40 hover:bg-sky-500/40"
                      >
                        {w.joined ? '进入世界' : '加入共建'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {!loading && tab === 'user' && (
              <div className="space-y-1.5">
                {!query.trim() ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    输入好友 UID（如 <span className="text-sky-300">100001</span> /{' '}
                    <span className="text-sky-300">100002</span>）或昵称查找用户
                  </div>
                ) : users.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400">未找到匹配的用户</div>
                ) : (
                  users.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between rounded-xl bg-cosmos-900/50 px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <UserAvatar
                          nickname={u.nickname}
                          avatarColor={u.avatarColor}
                          avatarUrl={u.avatarUrl}
                          className="h-8 w-8"
                          textClassName="text-xs font-bold"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-white">
                            {u.nickname}{' '}
                            <span className="ml-1 text-[10px] font-normal text-sky-300">UID {u.uid}</span>
                          </div>
                          <div className="truncate text-[10px] text-slate-400">{u.bio || '星屿探索者'}</div>
                        </div>
                      </div>
                      <div className="ml-2 flex shrink-0 items-center gap-1.5">
                        <button
                          onClick={() => {
                            onVisitUserMainWorld(u.uid);
                            setExpanded(false);
                          }}
                          className="flex items-center gap-1 rounded-full bg-indigo-500/25 px-2.5 py-1 text-[11px] text-indigo-100 ring-1 ring-indigo-400/35 hover:bg-indigo-500/40"
                        >
                          <Globe2 className="h-3 w-3" />
                          主世界
                        </button>
                        {u.friendStatus === 'none' && (
                          <button
                            onClick={() => handleAddFriend(u.uid)}
                            className="flex items-center gap-1 rounded-full bg-sky-500/25 px-2.5 py-1 text-[11px] text-sky-100 ring-1 ring-sky-400/35 hover:bg-sky-500/40"
                          >
                            <UserPlus className="h-3 w-3" />
                            加好友
                          </button>
                        )}
                        {u.friendStatus === 'accepted' && (
                          <span className="flex items-center gap-1 text-[11px] text-emerald-300">
                            <Users className="h-3 w-3" />
                            已好友
                          </span>
                        )}
                        {u.friendStatus === 'outgoing' && (
                          <span className="text-[11px] text-amber-300">已申请</span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tencent-Map-Style Floating Search Bar */}
      <div className="glass-pill celestial-transition pointer-events-auto flex w-full max-w-xl items-center gap-2.5 rounded-full px-4 py-2.5 focus-within:border-sky-300/45">
        <Search className="h-5 w-5 shrink-0 text-sky-300" />
        <input
          type="text"
          value={query}
          onFocus={() => setExpanded(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!expanded) setExpanded(true);
          }}
          placeholder={
            mapRegion === 'china'
              ? '搜索省市区/镇/村/街道、世界 ID 码、或好友 UID...'
              : '搜索全球国家/城市/街道、世界 ID 码、或好友 UID...'
          }
          className="w-full bg-transparent text-base text-white placeholder-slate-400 outline-none"
        />
        {query && (
          <button
            onClick={() => setQuery('')}
            className="rounded-full p-0.5 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
