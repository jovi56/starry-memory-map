import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Globe,
  Hand,
  Heart,
  ImagePlus,
  Lock,
  MessageCircle,
  Send,
  Share2,
  Shield,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { compressImageFile } from '../utils/exifParser';
import { STICKER_PRESETS, TIMING_TAGS } from '../data/viralTemplates';
import { MARKER_VISIBILITY_META, resolveUserBadge } from '../utils/userBadge';
import { MarkerPrivacySelector } from './MarkerPrivacySelector';
import { UserStarBadge } from './UserStarBadge';
import type {
  CityGlow,
  Marker,
  MarkerReactions,
  MarkerVisibility,
  MemoryItem,
  PrivacyLevel,
  User,
} from '../types';

interface MarkerDetailSheetProps {
  marker: Marker;
  currentUser: User | null;
  canEdit: boolean;
  shareCode?: string;
  onClose: () => void;
  onMarkerUpdated: () => void;
  onMarkerDeleted: () => void;
  onReactionsUpdated: (markerId: number, reactions: MarkerReactions, cityGlow: CityGlow[]) => void;
  onOpenPoster: (opts: {
    city?: string;
    markerId?: number;
    template?: 'postcard' | 'persona' | 'buddy' | 'relay';
  }) => void;
  onRequireAuth?: (actionHint: string, afterAuth: () => void) => void;
  onToast: (msg: string) => void;
}

const VISIBILITY_OPTIONS: { value: PrivacyLevel; label: string; icon: React.ReactNode }[] = [
  { value: 'public', label: '公开（当前世界可见）', icon: <Globe className="h-3 w-3" /> },
  { value: 'friends', label: '仅好友可见', icon: <Users className="h-3 w-3" /> },
  { value: 'private', label: '仅自己可见', icon: <Lock className="h-3 w-3" /> },
];

export function MarkerDetailSheet({
  marker,
  currentUser,
  canEdit,
  shareCode,
  onClose,
  onMarkerUpdated,
  onMarkerDeleted,
  onReactionsUpdated,
  onOpenPoster,
  onRequireAuth,
  onToast,
}: MarkerDetailSheetProps) {
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [reactingKey, setReactingKey] = useState<string | null>(null);
  const [showTimingPicker, setShowTimingPicker] = useState(false);
  const [beenHereNudge, setBeenHereNudge] = useState(false);
  const [showPrivacyEditor, setShowPrivacyEditor] = useState(false);
  const [editMarkerVis, setEditMarkerVis] = useState<MarkerVisibility>(
    marker.visibility || 'public'
  );
  const [editMarkerVisIds, setEditMarkerVisIds] = useState<number[]>(
    marker.visibilityUserIds || []
  );
  const [savingMarkerVis, setSavingMarkerVis] = useState(false);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  const reactions: MarkerReactions = marker.reactions || {
    beenHereCount: 0,
    beenHereByMe: false,
    beenHereUsers: [],
    joinWishCount: 0,
    joinWishByMe: false,
    myJoinTiming: '',
    joinWishUsers: [],
    stickers: [],
  };

  // New memory composer
  const [content, setContent] = useState('');
  const [visibility, setVisibility] = useState<PrivacyLevel>('public');
  const [tagInput, setTagInput] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);

  // Reply state (nested tree comments)
  const [replyTarget, setReplyTarget] = useState<{
    parentId: number;
    replyToUserId: number;
    replyToNickname: string;
  } | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyVis, setReplyVis] = useState<PrivacyLevel>('public');

  // Expanded reply trees (default fold > 2 replies)
  const [expandedTrees, setExpandedTrees] = useState<Record<number, boolean>>({});

  const loadMemories = async () => {
    setLoading(true);
    try {
      const res = await api.getMarkerMemories(marker.id, shareCode);
      setMemories(res.memories);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '加载回忆失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMemories();
    setReplyTarget(null);
    setShowTimingPicker(false);
    setBeenHereNudge(false);
    setShowPrivacyEditor(false);
    setEditMarkerVis(marker.visibility || 'public');
    setEditMarkerVisIds(marker.visibilityUserIds || []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marker.id, shareCode, currentUser?.id]);

  const guardAction = (hint: string, action: () => void) => {
    if (!currentUser) {
      onRequireAuth?.(hint, action);
      return;
    }
    action();
  };

  const handleReact = async (type: 'been_here' | 'join_wish' | 'sticker', meta?: string) => {
    const hintMap = {
      been_here: `1 秒取个昵称，立即为「${marker.placeName}」点亮「我也去过」，让这座城市更亮一层 ✨`,
      join_wish: `1 秒取个昵称，举手告诉大家你也想去「${marker.placeName}」🙋`,
      sticker: `1 秒取个昵称，给「${marker.placeName}」贴上「${meta}」贴纸 💫`,
    };
    guardAction(hintMap[type], async () => {
      const key = `${type}:${meta || ''}`;
      setReactingKey(key);
      try {
        const res = await api.toggleMarkerReaction(marker.id, { type, meta });
        onReactionsUpdated(marker.id, res.reactions, res.cityGlow);
        if (type === 'been_here') {
          if (res.active) {
            setBeenHereNudge(true);
            onToast(`✨ 你也点亮了「${marker.placeName}」，${marker.city}星光更亮了！`);
          } else {
            setBeenHereNudge(false);
            onToast('已取消「我也去过」');
          }
        } else if (type === 'join_wish') {
          if (res.active) {
            setShowTimingPicker(true);
            onToast(`🙋 已举手约伴「${marker.placeName}」（${meta || '随时出发'}）`);
          } else {
            setShowTimingPicker(false);
            onToast('已取消举手');
          }
        } else if (type === 'sticker' && res.active) {
          onToast(`已贴上「${meta}」💫`);
        }
      } catch (err) {
        onToast(err instanceof Error ? err.message : '操作失败');
      } finally {
        setReactingKey(null);
      }
    });
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const remaining = Math.max(0, 9 - images.length);
    if (remaining === 0) {
      onToast('最多支持上传 9 张图片');
      return;
    }
    setUploading(true);
    try {
      const selected = files.slice(0, remaining);
      const compressed = await Promise.all(selected.map((f) => compressImageFile(f)));
      const res = await api.uploadImages(compressed);
      setImages((prev) => [...prev, ...res.urls].slice(0, 9));
    } catch (err) {
      onToast(err instanceof Error ? err.message : '图片上传失败');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handlePostMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    guardAction(`1 秒取个昵称，把你在「${marker.placeName}」的故事留在这里 ✨`, async () => {
      setPosting(true);
      try {
        const tags = tagInput
          .split(/[,，\s]+/)
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 5);
        await api.createMemory(marker.id, {
          content: content.trim(),
          images,
          tags,
          visitDate: marker.visitedAt || new Date().toISOString().slice(0, 10),
          visibility,
        });
        setContent('');
        setTagInput('');
        setImages([]);
        setBeenHereNudge(false);
        onToast('已发表新的地点回忆 ✨');
        await loadMemories();
        onMarkerUpdated();
      } catch (err) {
        onToast(err instanceof Error ? err.message : '发表失败');
      } finally {
        setPosting(false);
      }
    });
  };

  const handlePostReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget || !replyText.trim()) return;
    guardAction(`1 秒取个昵称，回复 @${replyTarget.replyToNickname}`, async () => {
      try {
        await api.createMemory(marker.id, {
          content: replyText.trim(),
          visibility: replyVis,
          parentId: replyTarget.parentId,
          replyToUserId: replyTarget.replyToUserId,
        });
        setReplyText('');
        setExpandedTrees((prev) => ({ ...prev, [replyTarget.parentId]: true }));
        setReplyTarget(null);
        await loadMemories();
      } catch (err) {
        onToast(err instanceof Error ? err.message : '回复失败');
      }
    });
  };

  const handleToggleLike = async (memId: number) => {
    guardAction('1 秒取个昵称，为这条星光回忆点赞 ❤️', async () => {
      try {
        await api.toggleLikeMemory(memId);
        await loadMemories();
      } catch {
        // ignore
      }
    });
  };

  const handleConvertToVisited = async () => {
    try {
      await api.updateMarker(marker.id, {
        status: 'visited',
        visitedAt: new Date().toISOString().slice(0, 10),
      });
      onToast(`已打卡点亮 ${marker.placeName} ✨`);
      onMarkerUpdated();
    } catch (err) {
      onToast(err instanceof Error ? err.message : '更新状态失败');
    }
  };

  const handleSaveMarkerPrivacy = async () => {
    if (editMarkerVis === 'selected_friends' && editMarkerVisIds.length === 0) {
      onToast('请至少选择 1 位可看到此标记的好友');
      return;
    }
    if (editMarkerVis === 'exclude_friends' && editMarkerVisIds.length === 0) {
      onToast('请至少选择 1 位屏蔽的好友');
      return;
    }
    setSavingMarkerVis(true);
    try {
      await api.updateMarker(marker.id, {
        visibility: editMarkerVis,
        visibilityUserIds:
          editMarkerVis === 'selected_friends' || editMarkerVis === 'exclude_friends'
            ? editMarkerVisIds
            : [],
      });
      onToast(`标记权限已更新为「${MARKER_VISIBILITY_META[editMarkerVis].label}」✨`);
      setShowPrivacyEditor(false);
      onMarkerUpdated();
    } catch (err) {
      onToast(err instanceof Error ? err.message : '更新隐私权限失败');
    } finally {
      setSavingMarkerVis(false);
    }
  };

  const handleDeleteMarker = async () => {
    try {
      await api.deleteMarker(marker.id);
      onToast('已移除该标记');
      onMarkerDeleted();
    } catch (err) {
      onToast(err instanceof Error ? err.message : '删除失败');
    }
  };

  const handleDeleteMemory = async (memId: number) => {
    try {
      await api.deleteMemory(memId);
      await loadMemories();
      onMarkerUpdated();
    } catch (err) {
      onToast(err instanceof Error ? err.message : '删除失败');
    }
  };

  const renderVisBadge = (vis: PrivacyLevel) => {
    if (vis === 'private') {
      return (
        <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-200">
          <Lock className="h-2.5 w-2.5" />
          仅自己
        </span>
      );
    }
    if (vis === 'friends') {
      return (
        <span className="inline-flex items-center gap-0.5 rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] text-indigo-200">
          <Users className="h-2.5 w-2.5" />
          仅好友
        </span>
      );
    }
    return null;
  };

  return (
    <div className="fixed inset-x-0 bottom-[64px] z-40 flex max-h-[76vh] flex-col sm:inset-x-auto sm:bottom-20 sm:right-5 sm:top-20 sm:max-h-none sm:w-[420px]">
      <div className="glass-panel flex h-full flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl">
        {/* Header */}
        <div className="border-b border-sky-300/15 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-base font-bold text-white">{marker.placeName}</h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    marker.status === 'visited'
                      ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/40'
                      : 'bg-sky-400/20 text-sky-200 ring-1 ring-sky-300/40'
                  }`}
                >
                  {marker.status === 'visited' ? (
                    <>
                      <Sparkles className="h-3 w-3" /> 已到访
                    </>
                  ) : (
                    <>
                      <Star className="h-3 w-3" /> 想去
                    </>
                  )}
                </span>
                {marker.visibility && marker.visibility !== 'public' && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      marker.visibility === 'exclude_friends'
                        ? 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/35'
                        : marker.visibility === 'selected_friends'
                          ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/35'
                          : marker.visibility === 'private'
                            ? 'bg-violet-500/20 text-violet-200 ring-1 ring-violet-400/35'
                            : 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-400/35'
                    }`}
                  >
                    {marker.visibility === 'exclude_friends' ? (
                      <EyeOff className="h-2.5 w-2.5" />
                    ) : marker.visibility === 'selected_friends' ? (
                      <UserCheck className="h-2.5 w-2.5" />
                    ) : marker.visibility === 'private' ? (
                      <Lock className="h-2.5 w-2.5" />
                    ) : (
                      <Users className="h-2.5 w-2.5" />
                    )}
                    {MARKER_VISIBILITY_META[marker.visibility].label}
                    {(marker.visibility === 'selected_friends' ||
                      marker.visibility === 'exclude_friends') &&
                    marker.visibilityTargetCount
                      ? ` (${marker.visibilityTargetCount})`
                      : ''}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                <span>
                  {marker.province} · {marker.city}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 text-slate-200">
                  <UserStarBadge
                    user={marker.creator}
                    variant={marker.status}
                    size="xs"
                  />
                  <span>{marker.creator.nickname}</span>
                  <span
                    className="text-[10px]"
                    style={{ color: resolveUserBadge(marker.creator).markerColor }}
                  >
                    ({resolveUserBadge(marker.creator).iconLabel})
                  </span>
                </span>
                {marker.visitedAt && <span>· {marker.visitedAt}</span>}
              </div>
              {marker.note && (
                <p className="mt-2 rounded-xl bg-cosmos-950/60 px-3 py-2 text-xs text-slate-200">
                  “{marker.note}”
                </p>
              )}
            </div>
            <button
              onClick={onClose}
              className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Quick Actions + 1-Tap Viral Micro-Interactions */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {marker.status === 'visited' ? (
              <button
                onClick={() => handleReact('been_here')}
                disabled={reactingKey === 'been_here:'}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  reactions.beenHereByMe
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-cosmos-950 shadow-gold'
                    : 'bg-amber-400/20 text-amber-100 ring-1 ring-amber-300/50 hover:bg-amber-400/30'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {reactions.beenHereByMe ? '已点亮·我也去过' : '✨ 我也去过'}
                {reactions.beenHereCount > 0 && (
                  <span className="rounded-full bg-black/20 px-1.5 text-[10px]">
                    {reactions.beenHereCount}
                  </span>
                )}
              </button>
            ) : (
              <>
                <button
                  onClick={() => handleReact('join_wish', reactions.myJoinTiming || '随时出发')}
                  disabled={reactingKey?.startsWith('join_wish:')}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    reactions.joinWishByMe
                      ? 'bg-gradient-to-r from-sky-400 to-cyan-400 text-cosmos-950 shadow-star'
                      : 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-300/50 hover:bg-sky-500/35'
                  }`}
                >
                  <Hand className="h-3.5 w-3.5" />
                  {reactions.joinWishByMe ? `已举手 (${reactions.myJoinTiming})` : '🙋 带我一个'}
                  {reactions.joinWishCount > 0 && (
                    <span className="rounded-full bg-black/20 px-1.5 text-[10px]">
                      {reactions.joinWishCount}
                    </span>
                  )}
                </button>
                {canEdit && (
                  <button
                    onClick={handleConvertToVisited}
                    className="flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1.5 text-xs font-medium text-amber-200 ring-1 ring-amber-300/40 hover:bg-amber-500/30"
                  >
                    <Sparkles className="h-3 w-3" />
                    打卡点亮
                  </button>
                )}
              </>
            )}

            <button
              onClick={() =>
                onOpenPoster({
                  city: marker.city,
                  markerId: marker.id,
                  template: marker.status === 'wishlist' ? 'buddy' : 'postcard',
                })
              }
              className="flex items-center gap-1 rounded-full bg-indigo-500/20 px-3 py-1.5 text-xs font-medium text-sky-100 ring-1 ring-indigo-300/35 hover:bg-indigo-500/35"
            >
              <Share2 className="h-3.5 w-3.5" />
              {marker.status === 'wishlist' ? '发约伴海报' : '晒明信片'}
            </button>

            {currentUser && currentUser.id === marker.creatorId && (
              <button
                type="button"
                onClick={() => {
                  setEditMarkerVis(marker.visibility || 'public');
                  setEditMarkerVisIds(marker.visibilityUserIds || []);
                  setShowPrivacyEditor((v) => !v);
                }}
                className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
                  showPrivacyEditor
                    ? 'bg-sky-500/30 text-white ring-1 ring-sky-300/55'
                    : 'bg-white/10 text-slate-200 ring-1 ring-white/15 hover:bg-sky-500/20'
                }`}
              >
                <Shield className="h-3.5 w-3.5 text-sky-300" />
                权限
              </button>
            )}

            {canEdit && currentUser && (
              <button
                onClick={handleDeleteMarker}
                className="ml-auto flex items-center gap-1 rounded-full px-2 py-1 text-xs text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                移除
              </button>
            )}
          </div>

          {/* Creator-only Inline Marker Privacy Editor */}
          {showPrivacyEditor && currentUser && currentUser.id === marker.creatorId && (
            <div className="mt-3 rounded-2xl border border-sky-400/25 bg-cosmos-950/75 p-3">
              <MarkerPrivacySelector
                compact
                visibility={editMarkerVis}
                selectedFriendIds={editMarkerVisIds}
                onChangeVisibility={(nextVis) => {
                  setEditMarkerVis(nextVis);
                  if (nextVis !== 'selected_friends' && nextVis !== 'exclude_friends') {
                    setEditMarkerVisIds([]);
                  }
                }}
                onChangeSelectedFriendIds={setEditMarkerVisIds}
              />
              <div className="mt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPrivacyEditor(false)}
                  className="rounded-xl bg-white/10 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/15"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={savingMarkerVis}
                  onClick={handleSaveMarkerPrivacy}
                  className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  {savingMarkerVis ? '保存中...' : '保存权限'}
                </button>
              </div>
            </div>
          )}

          {/* Wish Timing Picker & Raised-Hand Buddies */}
          {marker.status === 'wishlist' && (showTimingPicker || reactions.joinWishByMe || reactions.joinWishCount > 0) && (
            <div className="mt-2.5 rounded-2xl border border-sky-400/20 bg-cosmos-950/65 p-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-sky-300">期望出发：</span>
                {TIMING_TAGS.map((tag) => {
                  const active = reactions.joinWishByMe && reactions.myJoinTiming === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleReact('join_wish', tag)}
                      className={`rounded-full px-2 py-0.5 text-[10px] transition ${
                        active
                          ? 'bg-sky-400 text-cosmos-950 font-semibold'
                          : 'bg-white/5 text-slate-300 hover:bg-sky-500/25'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
              {reactions.joinWishUsers.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-300">
                  <span className="text-sky-200">🙋 已举手搭子：</span>
                  {reactions.joinWishUsers.map((u) => (
                    <span
                      key={u.id}
                      className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-sky-100"
                    >
                      <span
                        className="inline-block h-3.5 w-3.5 rounded-full text-center text-[8px] font-bold leading-[14px] text-white"
                        style={{ background: u.avatarColor }}
                      >
                        {u.nickname.slice(0, 1)}
                      </span>
                      {u.nickname}
                      {u.timing && <span className="text-sky-300/80">·{u.timing}</span>}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Been-Here Co-Lighters & Gentle Prompt */}
          {marker.status === 'visited' && (reactions.beenHereCount > 0 || beenHereNudge) && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/20 bg-amber-400/10 px-3 py-2 text-[11px]">
              <div className="flex items-center gap-1.5 text-amber-100">
                <div className="flex -space-x-1.5">
                  {reactions.beenHereUsers.slice(0, 5).map((u) => (
                    <div
                      key={u.id}
                      title={u.nickname}
                      className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold text-white ring-1 ring-cosmos-950"
                      style={{ background: u.avatarColor }}
                    >
                      {u.nickname.slice(0, 1)}
                    </div>
                  ))}
                </div>
                <span>
                  {reactions.beenHereUsers
                    .slice(0, 2)
                    .map((u) => u.nickname)
                    .join('、')}
                  {reactions.beenHereCount > 2 ? ` 等 ${reactions.beenHereCount} 人` : ''}也去过这里
                </span>
              </div>
              {beenHereNudge && (
                <button
                  type="button"
                  onClick={() => composerRef.current?.focus()}
                  className="rounded-full bg-amber-400/25 px-2 py-0.5 text-[10px] font-semibold text-amber-100 hover:bg-amber-400/40"
                >
                  顺手留一句回忆 →
                </button>
              )}
            </div>
          )}

          {/* Quick Emoji/Sticker Reactions Row */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {STICKER_PRESETS.map((label) => {
              const stat = reactions.stickers.find((s) => s.label === label);
              const active = Boolean(stat?.reactedByMe);
              const count = stat?.count || 0;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => handleReact('sticker', label)}
                  disabled={reactingKey === `sticker:${label}`}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] transition ${
                    active
                      ? 'bg-pink-500/30 text-pink-100 ring-1 ring-pink-300/50'
                      : count > 0
                        ? 'bg-sky-500/15 text-sky-100 ring-1 ring-sky-400/25 hover:bg-sky-500/25'
                        : 'bg-white/5 text-slate-400 ring-1 ring-white/10 hover:text-slate-200'
                  }`}
                >
                  <span>{label}</span>
                  {count > 0 && <span className="font-semibold text-amber-200">{count}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Memories & Tree Comments */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {/* New Memory Composer (Moments-like) */}
          <form
            onSubmit={handlePostMemory}
            className="rounded-2xl border border-sky-400/20 bg-cosmos-950/65 p-3"
          >
            <textarea
              ref={composerRef}
              rows={2}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                currentUser
                  ? '在此地点发表一条回忆动态（支持配图、标签与隐私权限）...'
                  : '写一句你对这里的回忆或留言（点击发表 1 秒轻加入）...'
              }
              className="w-full resize-none bg-transparent text-xs text-white placeholder-slate-500 outline-none"
            />

            {/* Image Previews */}
            {images.length > 0 && (
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {images.map((url, idx) => (
                  <div key={url + idx} className="relative aspect-square overflow-hidden rounded-lg">
                    <img src={url} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute right-1 top-1 rounded-full bg-black/70 p-0.5 text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-sky-300/10 pt-2">
              <div className="flex items-center gap-1.5">
                <label className="flex cursor-pointer items-center gap-1 rounded-lg bg-sky-500/15 px-2 py-1 text-[11px] text-sky-200 hover:bg-sky-500/25">
                  <ImagePlus className="h-3.5 w-3.5" />
                  {uploading ? '上传中...' : `图片 ${images.length}/9`}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleUploadFiles}
                    className="hidden"
                  />
                </label>

                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as PrivacyLevel)}
                  className="rounded-lg border border-sky-400/20 bg-cosmos-900 px-2 py-1 text-[11px] text-slate-200 outline-none"
                >
                  {VISIBILITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={posting || !content.trim()}
                className="flex items-center gap-1 rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 px-3 py-1 text-xs font-medium text-white disabled:opacity-40"
              >
                <Send className="h-3 w-3" />
                发表
              </button>
            </div>

            <input
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder="添加标签（空格分隔，如：日落 美食 毕业旅行）"
              className="mt-2 w-full rounded-lg bg-cosmos-900/70 px-2.5 py-1 text-[11px] text-slate-200 placeholder-slate-500 outline-none"
            />
          </form>

          {/* Memories Feed */}
          {loading ? (
            <div className="py-8 text-center text-xs text-slate-400">正在加载星光回忆...</div>
          ) : memories.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-sky-400/20 py-8 text-center text-xs text-slate-400">
              这里还没有回忆故事，成为第一个留言的人吧 ✨
            </div>
          ) : (
            memories.map((mem) => {
              const isExpanded = Boolean(expandedTrees[mem.id]);
              const totalReplies = mem.replies.length;
              const visibleReplies = isExpanded ? mem.replies : mem.replies.slice(0, 2);

              return (
                <div
                  key={mem.id}
                  className="rounded-2xl border border-sky-400/15 bg-cosmos-900/60 p-3.5"
                >
                  {/* Author Header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white"
                        style={{ background: mem.author.avatarColor }}
                      >
                        {mem.author.nickname.slice(0, 1)}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                          {mem.author.nickname}
                          {renderVisBadge(mem.visibility)}
                        </div>
                        <div className="text-[10px] text-slate-400">{mem.createdAt}</div>
                      </div>
                    </div>
                    {currentUser && mem.author.id === currentUser.id && (
                      <button
                        onClick={() => handleDeleteMemory(mem.id)}
                        className="text-slate-500 hover:text-rose-300"
                        title="删除"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Content */}
                  <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-100">
                    {mem.content}
                  </p>

                  {/* Tags */}
                  {mem.tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {mem.tags.map((t) => (
                        <span
                          key={t}
                          className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] text-sky-300"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Image Grid */}
                  {mem.images.length > 0 && (
                    <div
                      className={`mt-2.5 grid gap-1.5 ${
                        mem.images.length === 1 ? 'grid-cols-1' : 'grid-cols-3'
                      }`}
                    >
                      {mem.images.map((url, idx) => (
                        <a
                          key={url + idx}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="overflow-hidden rounded-xl border border-sky-400/15"
                        >
                          <img
                            src={url}
                            alt="回忆配图"
                            className={`w-full object-cover ${
                              mem.images.length === 1 ? 'max-h-52' : 'aspect-square'
                            }`}
                          />
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Actions: Like & Reply */}
                  <div className="mt-2.5 flex items-center gap-4 border-t border-sky-300/10 pt-2 text-[11px] text-slate-400">
                    <button
                      onClick={() => handleToggleLike(mem.id)}
                      className={`flex items-center gap-1 transition ${
                        mem.likedByMe ? 'text-rose-400' : 'hover:text-rose-300'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${mem.likedByMe ? 'fill-current' : ''}`} />
                      {mem.likeCount > 0 ? mem.likeCount : '点赞'}
                    </button>
                    <button
                      onClick={() =>
                        setReplyTarget({
                          parentId: mem.id,
                          replyToUserId: mem.author.id,
                          replyToNickname: mem.author.nickname,
                        })
                      }
                      className="flex items-center gap-1 hover:text-sky-300"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      回复 {totalReplies > 0 ? `(${totalReplies})` : ''}
                    </button>
                  </div>

                  {/* Nested Tree Replies (folded when > 2) */}
                  {totalReplies > 0 && (
                    <div className="mt-2.5 space-y-2 rounded-xl bg-cosmos-950/70 p-2.5">
                      {visibleReplies.map((rep) => (
                        <div key={rep.id} className="text-[11px] leading-relaxed">
                          <div className="flex items-start justify-between gap-1">
                            <div>
                              <span className="font-semibold text-sky-200">{rep.author.nickname}</span>
                              {rep.replyToNickname && (
                                <span className="mx-1 text-slate-400">
                                  回复 <span className="text-indigo-300">@{rep.replyToNickname}</span>
                                </span>
                              )}
                              <span className="mr-1 text-slate-400">:</span>
                              <span className="text-slate-200">{rep.content}</span>
                              <span className="ml-1.5">{renderVisBadge(rep.visibility)}</span>
                            </div>
                            <button
                              onClick={() =>
                                setReplyTarget({
                                  parentId: mem.id,
                                  replyToUserId: rep.author.id,
                                  replyToNickname: rep.author.nickname,
                                })
                              }
                              className="shrink-0 text-[10px] text-sky-400 hover:underline"
                            >
                              回复
                            </button>
                          </div>
                        </div>
                      ))}

                      {totalReplies > 2 && (
                        <button
                          onClick={() =>
                            setExpandedTrees((prev) => ({ ...prev, [mem.id]: !isExpanded }))
                          }
                          className="flex items-center gap-1 pt-0.5 text-[11px] font-medium text-sky-300 hover:text-sky-200"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="h-3.5 w-3.5" /> 收起回复
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-3.5 w-3.5" /> 展开剩余 {totalReplies - 2} 条回复
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Inline Reply Box when replying to this memory tree */}
                  {replyTarget?.parentId === mem.id && (
                    <form onSubmit={handlePostReply} className="mt-2 flex items-center gap-1.5">
                      <input
                        type="text"
                        autoFocus
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={`回复 @${replyTarget.replyToNickname}...`}
                        className="flex-1 rounded-xl border border-sky-400/25 bg-cosmos-950 px-2.5 py-1.5 text-xs text-white outline-none focus:border-sky-400/60"
                      />
                      <select
                        value={replyVis}
                        onChange={(e) => setReplyVis(e.target.value as PrivacyLevel)}
                        className="rounded-xl border border-sky-400/20 bg-cosmos-950 px-1.5 py-1.5 text-[10px] text-slate-300 outline-none"
                      >
                        <option value="public">公开</option>
                        <option value="friends">好友</option>
                        <option value="private">私密</option>
                      </select>
                      <button
                        type="submit"
                        className="rounded-xl bg-sky-500 px-2.5 py-1.5 text-xs font-medium text-white"
                      >
                        发送
                      </button>
                      <button
                        type="button"
                        onClick={() => setReplyTarget(null)}
                        className="text-slate-400 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
