import { useState } from 'react';
import {
  Calendar,
  Hourglass,
  Loader2,
  Lock,
  MailOpen,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { LocationCandidate, TimeCapsuleItem, User, World } from '../types';
import { playConstellationChord, playStarChime } from '../utils/starSound';

interface TimeCapsuleModalProps {
  world: World;
  capsules: TimeCapsuleItem[];
  focusedCapsuleId?: number | null;
  currentUser: User | null;
  canEdit: boolean;
  onClose: () => void;
  onCapsulesChanged: () => Promise<void>;
  onFlyTo: (lng: number, lat: number, zoom?: number) => void;
  onRequireAuth: (hint: string) => void;
  onToast: (msg: string) => void;
}

function getDaysRemaining(dateStr: string): number {
  if (!dateStr) return 0;
  const target = new Date(`${dateStr}T00:00:00`).getTime();
  const now = Date.now();
  return Math.max(0, Math.ceil((target - now) / 86400000));
}

export function TimeCapsuleModal({
  world,
  capsules,
  focusedCapsuleId,
  currentUser,
  canEdit,
  onClose,
  onCapsulesChanged,
  onFlyTo,
  onRequireAuth,
  onToast,
}: TimeCapsuleModalProps) {
  const [tab, setTab] = useState<'list' | 'bury'>('list');
  const [wishNote, setWishNote] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [justUnlockedId, setJustUnlockedId] = useState<number | null>(null);

  // Bury form state
  const [locQuery, setLocQuery] = useState('');
  const [searchingLoc, setSearchingLoc] = useState(false);
  const [locCandidates, setLocCandidates] = useState<LocationCandidate[]>([]);
  const [pickedLoc, setPickedLoc] = useState<LocationCandidate | null>(null);
  const [title, setTitle] = useState('');
  const [secretMessage, setSecretMessage] = useState('');
  const [unlockType, setUnlockType] = useState<'wishes' | 'date'>('wishes');
  const [requiredWishes, setRequiredWishes] = useState(3);
  const [unlockAt, setUnlockAt] = useState(() => {
    const d = new Date(Date.now() + 90 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [burying, setBurying] = useState(false);

  const sortedCapsules = [...capsules].sort((a, b) => {
    if (focusedCapsuleId) {
      if (a.id === focusedCapsuleId) return -1;
      if (b.id === focusedCapsuleId) return 1;
    }
    return b.id - a.id;
  });

  const handleWish = async (cap: TimeCapsuleItem) => {
    if (!currentUser) {
      onRequireAuth(`1 秒取个昵称即可为《${cap.title}》投下星光祈愿，一起拆封秘密寄语 ✨`);
      return;
    }
    setBusyId(cap.id);
    try {
      const res = await api.wishTimeCapsule(cap.id, wishNote.trim() || '愿我们下一次如约重逢 ✨');
      setWishNote('');
      await onCapsulesChanged();
      if (res.justUnlocked) {
        setJustUnlockedId(cap.id);
        playConstellationChord(0.16);
        onToast(`🔓 祈愿集满！时光胶囊《${cap.title}》正式启封！`);
      } else {
        playStarChime(3, 0.13);
        onToast(`✨ 祈愿成功！当前已集齐 ${res.capsule.wishCount}/${res.capsule.requiredWishes}`);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : '祈愿失败');
    } finally {
      setBusyId(null);
    }
  };

  const handleForceOpen = async (cap: TimeCapsuleItem) => {
    setBusyId(cap.id);
    try {
      await api.forceOpenTimeCapsule(cap.id);
      await onCapsulesChanged();
      setJustUnlockedId(cap.id);
      playConstellationChord(0.16);
      onToast(`💌 已提前拆封《${cap.title}》！`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '拆封失败');
    } finally {
      setBusyId(null);
    }
  };

  const handleSearchLoc = async () => {
    if (!locQuery.trim()) return;
    setSearchingLoc(true);
    try {
      const res = await api.searchLocations(locQuery.trim());
      setLocCandidates(res.locations.slice(0, 6));
    } catch {
      setLocCandidates([]);
    } finally {
      setSearchingLoc(false);
    }
  };

  const handleBuryCapsule = async () => {
    if (!currentUser) {
      onRequireAuth('1 秒取个昵称即可在地图上埋下专属时光胶囊 ✨');
      return;
    }
    if (!canEdit) {
      onToast('你没有权限在当前世界埋下胶囊');
      return;
    }
    if (!pickedLoc) {
      onToast('请先搜索并选择一个埋藏地点');
      return;
    }
    if (!title.trim() || !secretMessage.trim()) {
      onToast('请填写胶囊标题和封存的秘密寄语');
      return;
    }

    setBurying(true);
    try {
      await api.createTimeCapsule(world.id, {
        province: pickedLoc.province,
        city: pickedLoc.city,
        town: pickedLoc.town,
        placeName: pickedLoc.placeName,
        lng: pickedLoc.lng,
        lat: pickedLoc.lat,
        title: title.trim(),
        secretMessage: secretMessage.trim(),
        unlockType,
        unlockAt: unlockType === 'date' ? unlockAt : undefined,
        requiredWishes: unlockType === 'wishes' ? requiredWishes : 1,
      });
      playConstellationChord(0.12);
      await onCapsulesChanged();
      setTitle('');
      setSecretMessage('');
      setPickedLoc(null);
      setLocQuery('');
      setLocCandidates([]);
      setTab('list');
      onToast('⏳ 时光胶囊已成功封存到星图！');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '埋藏胶囊失败');
    } finally {
      setBurying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-cosmos-950/85 p-3 backdrop-blur-md sm:p-4">
      <div className="glass-panel relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-purple-300/35 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-purple-300/15 bg-cosmos-950/80 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-amber-400 text-white shadow-star">
              <Hourglass className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">时光胶囊星标 · 封存未来的约定</div>
              <div className="text-[11px] text-purple-200/80">
                《{world.name}》· 到期或集满好友星光祈愿即可拆封秘密寄语
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full bg-white/10 p-1.5 text-slate-300 hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid shrink-0 grid-cols-2 gap-1.5 border-b border-purple-300/15 bg-cosmos-900/65 p-2 text-xs">
          <button
            onClick={() => setTab('list')}
            className={`rounded-xl py-2 font-semibold transition ${
              tab === 'list'
                ? 'bg-purple-500/30 text-amber-200 ring-1 ring-purple-300/45'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            ⏳ 胶囊列表 ({capsules.length})
          </button>
          <button
            onClick={() => {
              if (!currentUser) {
                onRequireAuth('1 秒取个昵称即可在星空地图上埋下属于你们的时光胶囊 ✨');
                return;
              }
              setTab('bury');
            }}
            className={`flex items-center justify-center gap-1 rounded-xl py-2 font-semibold transition ${
              tab === 'bury'
                ? 'bg-gradient-to-r from-purple-500/40 to-amber-500/35 text-amber-100 ring-1 ring-amber-300/45'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            埋下一颗新胶囊
          </button>
        </div>

        {/* Tab 1: Capsules List */}
        {tab === 'list' && (
          <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
            {sortedCapsules.length === 0 ? (
              <div className="rounded-2xl bg-white/[0.04] p-8 text-center text-xs text-slate-400">
                这片星空还没有埋藏时光胶囊，点击上方「埋下一颗新胶囊」写一封给未来的信吧 💌
              </div>
            ) : (
              sortedCapsules.map((cap) => {
                const isHighlighted =
                  cap.id === justUnlockedId || cap.id === focusedCapsuleId;
                const daysLeft = getDaysRemaining(cap.unlockAt);
                const wishPct = Math.min(
                  100,
                  Math.round((cap.wishCount / Math.max(1, cap.requiredWishes)) * 100)
                );

                return (
                  <div
                    key={cap.id}
                    className={`rounded-2xl border p-4 transition ${
                      cap.unlocked
                        ? 'border-amber-300/45 bg-gradient-to-br from-amber-500/15 via-cosmos-900/90 to-cosmos-950'
                        : 'border-purple-300/35 bg-gradient-to-br from-purple-950/60 via-cosmos-900/90 to-cosmos-950'
                    } ${isHighlighted ? 'ring-2 ring-amber-300/70' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              cap.unlocked
                                ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/40'
                                : 'bg-purple-400/20 text-purple-200 ring-1 ring-purple-300/40'
                            }`}
                          >
                            {cap.unlocked ? (
                              <>
                                <MailOpen className="h-3 w-3" /> 已启封
                              </>
                            ) : (
                              <>
                                <Lock className="h-3 w-3" /> 封印中
                              </>
                            )}
                          </span>
                          <span className="text-[11px] text-sky-200/85">
                            📍 {cap.placeName}
                          </span>
                        </div>
                        <h4 className="mt-1.5 text-sm font-bold text-white">{cap.title}</h4>
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          由 {cap.creator.nickname} 封存于 {cap.createdAt.slice(0, 10)}
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          onClose();
                          onFlyTo(cap.lng, cap.lat, 12);
                        }}
                        className="shrink-0 rounded-xl bg-white/10 px-2.5 py-1.5 text-[11px] text-sky-200 hover:bg-white/15"
                      >
                        <MapPin className="mr-0.5 inline h-3 w-3" />
                        定位
                      </button>
                    </div>

                    {/* Content Area: Revealed Secret Letter OR Sealed Lock Progress */}
                    {cap.unlocked ? (
                      <div className="replay-card-in mt-3 rounded-2xl border border-amber-200/35 bg-amber-50/10 p-3.5 text-xs leading-relaxed text-amber-50">
                        <div className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-amber-300">
                          ✦ SEALED MEMORY UNLOCKED ✦
                        </div>
                        “{cap.secretMessage}”
                      </div>
                    ) : (
                      <div className="mt-3 rounded-2xl bg-black/35 p-3 ring-1 ring-purple-300/20">
                        {cap.unlockType === 'wishes' ? (
                          <>
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-purple-200">
                                ✨ 好友集愿解锁进度：{cap.wishCount} / {cap.requiredWishes} 人
                              </span>
                              <span className="text-[11px] text-amber-200">
                                还差 {Math.max(0, cap.requiredWishes - cap.wishCount)} 人拆封！
                              </span>
                            </div>
                            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                              <div
                                style={{ width: `${wishPct}%` }}
                                className="h-full rounded-full bg-gradient-to-r from-purple-400 via-pink-400 to-amber-300 transition-all duration-500"
                              />
                            </div>

                            {cap.wishUsers.length > 0 && (
                              <div className="mt-2.5 space-y-1">
                                {cap.wishUsers.map((wu) => (
                                  <div
                                    key={wu.id}
                                    className="flex items-center gap-1.5 text-[11px] text-slate-300"
                                  >
                                    <span
                                      className="inline-block h-2.5 w-2.5 rounded-full"
                                      style={{ background: wu.avatarColor }}
                                    />
                                    <span className="font-semibold text-white">{wu.nickname}</span>
                                    <span className="truncate text-slate-400">
                                      祈愿：{wu.wishNote || '✨'}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                              <input
                                value={wishNote}
                                onChange={(e) => setWishNote(e.target.value)}
                                maxLength={45}
                                placeholder="写一句祈愿祝福（选填）..."
                                className="flex-1 rounded-xl bg-cosmos-950/90 px-3 py-1.5 text-xs text-white placeholder-slate-500 ring-1 ring-purple-300/25 focus:outline-none focus:ring-amber-300"
                              />
                              <button
                                disabled={busyId === cap.id}
                                onClick={() => handleWish(cap)}
                                className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-500 via-pink-500 to-amber-500 px-4 py-2 text-xs font-bold text-white shadow-gold hover:brightness-110 disabled:opacity-50"
                              >
                                {busyId === cap.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Sparkles className="h-3.5 w-3.5" />
                                )}
                                {cap.wishedByMe ? '更新我的祈愿' : '✨ 投下星光祈愿'}
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 text-purple-200">
                              <Calendar className="h-4 w-4 text-amber-300" />
                              <span>
                                约定启封日期：<strong className="text-white">{cap.unlockAt}</strong>
                              </span>
                            </div>
                            <span className="rounded-full bg-purple-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                              倒计时 {daysLeft} 天
                            </span>
                          </div>
                        )}

                        {cap.canForceOpen && (
                          <div className="mt-2.5 flex justify-end border-t border-white/10 pt-2">
                            <button
                              disabled={busyId === cap.id}
                              onClick={() => handleForceOpen(cap)}
                              className="inline-flex items-center gap-1 text-[11px] text-amber-300 hover:underline"
                            >
                              <Unlock className="h-3 w-3" />
                              我是埋藏者，提前拆封
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Tab 2: Bury New Time Capsule */}
        {tab === 'bury' && (
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            {/* Step 1: Pick Real China Location */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-sky-100">
                1. 选择胶囊埋藏坐标（搜索全球任意国家/城市/古镇/街道）
              </label>
              <div className="flex gap-2">
                <input
                  value={locQuery}
                  onChange={(e) => setLocQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSearchLoc();
                  }}
                  placeholder="例如：大理洱海、东京塔、巴黎塞纳河、冰岛蓝湖..."
                  className="flex-1 rounded-xl bg-cosmos-950/90 px-3 py-2 text-xs text-white placeholder-slate-500 ring-1 ring-sky-300/25 focus:outline-none focus:ring-amber-300"
                />
                <button
                  onClick={handleSearchLoc}
                  disabled={searchingLoc}
                  className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-white hover:bg-sky-400"
                >
                  {searchingLoc ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                </button>
              </div>

              {pickedLoc && (
                <div className="mt-2 flex items-center justify-between rounded-xl bg-emerald-400/15 px-3 py-2 text-xs text-emerald-100 ring-1 ring-emerald-300/35">
                  <span>
                    📍 已选埋藏点：<strong>{pickedLoc.placeName}</strong>（{pickedLoc.province}·
                    {pickedLoc.city}）
                  </span>
                  <button
                    onClick={() => setPickedLoc(null)}
                    className="text-[11px] text-slate-300 hover:text-white"
                  >
                    重选
                  </button>
                </div>
              )}

              {locCandidates.length > 0 && !pickedLoc && (
                <div className="mt-2 space-y-1 rounded-2xl bg-cosmos-950/85 p-2 ring-1 ring-sky-300/20">
                  {locCandidates.map((c, idx) => (
                    <button
                      key={`${c.placeName}-${idx}`}
                      onClick={() => {
                        setPickedLoc(c);
                        setLocCandidates([]);
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs text-slate-200 hover:bg-purple-500/25 hover:text-white"
                    >
                      <span className="truncate font-semibold">{c.placeName}</span>
                      <span className="ml-2 shrink-0 text-[10px] text-slate-400">
                        {c.province}·{c.city}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Step 2: Title & Secret Letter */}
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-sky-100">
                  2. 时光胶囊标题
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={36}
                  placeholder="例如：给一年后重游大理的我们"
                  className="w-full rounded-xl bg-cosmos-950/90 px-3 py-2 text-xs text-white placeholder-slate-500 ring-1 ring-sky-300/25 focus:outline-none focus:ring-amber-300"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-sky-100">
                  3. 封存的秘密寄语（启封前对所有人都严格加密隐藏）
                </label>
                <textarea
                  value={secretMessage}
                  onChange={(e) => setSecretMessage(e.target.value)}
                  rows={4}
                  maxLength={500}
                  placeholder="写下想对未来的自己、恋人或老友说的话..."
                  className="w-full resize-none rounded-xl bg-cosmos-950/90 px-3 py-2 text-xs leading-relaxed text-white placeholder-slate-500 ring-1 ring-sky-300/25 focus:outline-none focus:ring-amber-300"
                />
              </div>
            </div>

            {/* Step 3: Unlock Condition */}
            <div className="rounded-2xl bg-cosmos-950/75 p-3.5 ring-1 ring-purple-300/20">
              <div className="mb-2 text-xs font-semibold text-purple-200">4. 选择启封条件</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setUnlockType('wishes')}
                  className={`rounded-xl py-2 font-semibold transition ${
                    unlockType === 'wishes'
                      ? 'bg-purple-500/35 text-amber-200 ring-1 ring-amber-300/45'
                      : 'bg-white/5 text-slate-300'
                  }`}
                >
                  ✨ 好友集愿解锁
                </button>
                <button
                  type="button"
                  onClick={() => setUnlockType('date')}
                  className={`rounded-xl py-2 font-semibold transition ${
                    unlockType === 'date'
                      ? 'bg-purple-500/35 text-amber-200 ring-1 ring-amber-300/45'
                      : 'bg-white/5 text-slate-300'
                  }`}
                >
                  🗓 指定日期启封
                </button>
              </div>

              {unlockType === 'wishes' ? (
                <div className="mt-3 flex items-center justify-between text-xs text-slate-300">
                  <span>需要集满几位好友祈愿：</span>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRequiredWishes(n)}
                        className={`rounded-lg px-2.5 py-1 font-bold ${
                          requiredWishes === n
                            ? 'bg-amber-400 text-cosmos-950'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {n} 人
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex items-center justify-between text-xs text-slate-300">
                  <span>约定启封日期：</span>
                  <input
                    type="date"
                    value={unlockAt}
                    onChange={(e) => setUnlockAt(e.target.value)}
                    className="rounded-lg bg-cosmos-900 px-3 py-1.5 text-xs text-amber-200 ring-1 ring-purple-300/30 focus:outline-none"
                  />
                </div>
              )}
            </div>

            <button
              disabled={burying}
              onClick={handleBuryCapsule}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-purple-500 via-pink-500 to-amber-500 py-3 text-sm font-bold text-white shadow-gold transition hover:brightness-110 disabled:opacity-50"
            >
              {burying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Hourglass className="h-4 w-4" />
              )}
              {burying ? '正在封存时光胶囊...' : '封存并埋入星空地图 ⏳'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
