import { useEffect, useState } from 'react';
import {
  Copy,
  EyeOff,
  Globe2,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Share2,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { FriendProfileDetail, MainWorldPrivacy, User } from '../types';
import { UserAvatar } from './UserAvatar';
import { UserCardModal } from './UserCardModal';

interface FriendProfileModalProps {
  uid: string;
  onClose: () => void;
  onVisitMainWorld: (uid: string) => void;
  onStartDm: (peer: User) => void;
  onBlockChanged: (userId: number, blocked: boolean) => void;
  onToast: (msg: string) => void;
}

const PRIVACY_LABEL: Record<MainWorldPrivacy, { label: string; tone: string }> = {
  public: { label: '主世界对全部人开放', tone: 'bg-sky-500/20 text-sky-200 ring-sky-400/35' },
  friends: { label: '主世界仅好友可见', tone: 'bg-amber-500/20 text-amber-200 ring-amber-400/35' },
  mutual_friends: {
    label: '主世界仅共同好友可见',
    tone: 'bg-violet-500/20 text-violet-200 ring-violet-400/35',
  },
  private: { label: '主世界仅自己可见', tone: 'bg-rose-500/20 text-rose-200 ring-rose-400/35' },
};

export function FriendProfileModal({
  uid,
  onClose,
  onVisitMainWorld,
  onStartDm,
  onBlockChanged,
  onToast,
}: FriendProfileModalProps) {
  const [profile, setProfile] = useState<FriendProfileDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [togglingBlock, setTogglingBlock] = useState(false);
  const [showShareCard, setShowShareCard] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getFriendProfile(uid)
      .then((res) => {
        if (active) setProfile(res.profile);
      })
      .catch((err) => {
        if (active) {
          onToast(err instanceof Error ? err.message : '加载好友主页失败');
          onClose();
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [uid]);

  const handleToggleBlock = async () => {
    if (!profile || togglingBlock) return;
    const nextBlocked = !profile.blockedFromMyMainWorld;
    setTogglingBlock(true);
    try {
      await api.setFriendMainWorldBlock(profile.user.id, nextBlocked);
      setProfile((prev) => (prev ? { ...prev, blockedFromMyMainWorld: nextBlocked } : prev));
      onBlockChanged(profile.user.id, nextBlocked);
      onToast(
        nextBlocked
          ? `已禁止 ${profile.user.nickname} 进入你的主世界 🔒`
          : `已恢复 ${profile.user.nickname} 访问你的主世界权限 ✨`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : '隐私设置更新失败');
    } finally {
      setTogglingBlock(false);
    }
  };

  const handleCopyUid = () => {
    if (!profile) return;
    navigator.clipboard?.writeText(profile.user.uid).catch(() => {});
    onToast(`已复制 UID：${profile.user.uid}`);
  };

  const privacyMeta =
    profile && PRIVACY_LABEL[profile.user.mainWorldPrivacy]
      ? PRIVACY_LABEL[profile.user.mainWorldPrivacy]
      : PRIVACY_LABEL.friends;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-panel relative flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-sky-300/25 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Starry Banner */}
        <div
          className="relative h-24 shrink-0 overflow-hidden"
          style={
            profile?.user.coverUrl && profile.user.coverUrl.startsWith('/uploads/')
              ? {
                  backgroundImage: `linear-gradient(180deg, rgba(6,12,31,0.2) 0%, rgba(6,12,31,0.8) 100%), url(${profile.user.coverUrl})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }
              : {
                  background:
                    profile?.user.coverUrl ||
                    'radial-gradient(circle at 20% 20%, rgba(56,189,248,0.45), transparent 55%), radial-gradient(circle at 80% 30%, rgba(168,85,247,0.4), transparent 55%), linear-gradient(135deg, #071226 0%, #101f44 100%)',
                }
          }
        >
          <div className="absolute inset-0 bg-[radial-gradient(#ffffff_1px,transparent_1px)] opacity-25 [background-size:18px_18px]" />
          <div className="absolute right-3.5 top-3.5 flex items-center gap-2">
            {profile && (
              <button
                type="button"
                onClick={() => setShowShareCard(true)}
                aria-label="分享好友名片"
                title="分享名片"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-cosmos-950/60 text-sky-200 backdrop-blur-md transition hover:bg-cosmos-950/90 hover:text-white"
              >
                <Share2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭好友主页"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-cosmos-950/60 text-slate-300 backdrop-blur-md transition hover:bg-cosmos-950/90 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {loading || !profile ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-xs text-slate-300">
            <Loader2 className="h-6 w-6 animate-spin text-sky-300" />
            正在点亮好友星空主页...
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-5 pb-5">
            {/* Avatar + Name Header */}
            <div className="-mt-9 flex items-end justify-between gap-3">
              <div className="rounded-full bg-cosmos-900 p-1 ring-2 ring-sky-400/50 shadow-star">
                <UserAvatar
                  nickname={profile.user.nickname}
                  avatarColor={profile.user.avatarColor}
                  avatarUrl={profile.user.avatarUrl}
                  className="h-16 w-16"
                  textClassName="text-2xl font-bold"
                />
              </div>
              <span
                className={`mb-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ${privacyMeta.tone}`}
              >
                {profile.user.mainWorldPrivacy === 'private' ? (
                  <Lock className="h-3 w-3" />
                ) : profile.user.mainWorldPrivacy === 'mutual_friends' ? (
                  <UserCheck className="h-3 w-3" />
                ) : (
                  <Globe2 className="h-3 w-3" />
                )}
                {privacyMeta.label}
              </span>
            </div>

            <div className="mt-3">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold text-white">{profile.user.nickname}</h3>
                <button
                  type="button"
                  onClick={handleCopyUid}
                  className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-medium text-sky-200 ring-1 ring-sky-400/25 hover:bg-sky-500/25"
                >
                  UID {profile.user.uid}
                  <Copy className="h-3 w-3" />
                </button>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                {profile.user.bio || '收集散落在世界版图上的微光与晚风 ✨'}
              </p>
            </div>

            {/* 4-Grid Stats */}
            <div className="mt-4 grid grid-cols-4 gap-2 rounded-2xl bg-cosmos-950/70 p-3 ring-1 ring-sky-300/15">
              <div className="text-center">
                <div className="text-base font-bold text-amber-300">{profile.stats.litCities}</div>
                <div className="text-[10px] text-slate-400">点亮城市</div>
              </div>
              <div className="text-center">
                <div className="text-base font-bold text-sky-300">{profile.stats.visitedCount}</div>
                <div className="text-[10px] text-slate-400">已到访</div>
              </div>
              <div className="text-center">
                <div className="text-base font-bold text-indigo-300">{profile.stats.wishlistCount}</div>
                <div className="text-[10px] text-slate-400">想去清单</div>
              </div>
              <div className="text-center">
                <div className="text-base font-bold text-emerald-300">{profile.mutualFriendCount}</div>
                <div className="text-[10px] text-slate-400">共同好友</div>
              </div>
            </div>

            {/* Recent Lit Cities (Only visible if viewer has access) */}
            {profile.canVisitTheirMainWorld && profile.recentCities.length > 0 && (
              <div className="mt-4">
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <MapPin className="h-3.5 w-3.5 text-amber-300" />
                  近期点亮的城市
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {profile.recentCities.map((city) => (
                    <span
                      key={city}
                      className="rounded-full bg-amber-400/10 px-2.5 py-0.5 text-[11px] text-amber-200 ring-1 ring-amber-300/25"
                    >
                      ✨ {city}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Mutual Friends */}
            <div className="mt-4 rounded-2xl bg-cosmos-950/55 p-3 ring-1 ring-sky-300/10">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium text-slate-200">
                  <Users className="h-3.5 w-3.5 text-emerald-300" />
                  共同好友（{profile.mutualFriendCount}）
                </span>
                <span className="text-[10px] text-slate-400">
                  {profile.mutualFriendCount > 0 ? '满足「仅共同好友可见」条件' : '暂无共同好友'}
                </span>
              </div>
              {profile.mutualFriends.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {profile.mutualFriends.slice(0, 8).map((mf) => (
                    <span
                      key={mf.id}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-slate-200 ring-1 ring-white/10"
                    >
                      <span
                        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-white"
                        style={{ background: mf.avatarColor }}
                      >
                        {mf.nickname.slice(0, 1)}
                      </span>
                      {mf.nickname}
                    </span>
                  ))}
                  {profile.mutualFriends.length > 8 && (
                    <span className="px-1.5 py-0.5 text-[11px] text-slate-400">
                      +{profile.mutualFriends.length - 8} 位
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Shared Custom Worlds */}
            {profile.sharedWorlds.length > 0 && (
              <div className="mt-3 rounded-2xl bg-cosmos-950/55 p-3 ring-1 ring-sky-300/10">
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-200">
                  <Sparkles className="h-3.5 w-3.5 text-sky-300" />
                  共同共建的自定义世界（{profile.sharedWorlds.length}）
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {profile.sharedWorlds.map((w) => (
                    <span
                      key={w.id}
                      className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] text-indigo-200 ring-1 ring-indigo-400/25"
                    >
                      {w.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Friend Privacy Control: Block from entering my main world */}
            {profile.friendStatus !== 'self' && (
              <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-950/20 p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                      <EyeOff className="h-3.5 w-3.5 text-rose-300" />
                      不让 TA 进入我的主世界
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                      类似朋友圈「不让他看」：开启后对方无法进入你的主世界及查看主世界中的标记与回忆
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={profile.blockedFromMyMainWorld}
                    disabled={togglingBlock}
                    onClick={handleToggleBlock}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                      profile.blockedFromMyMainWorld
                        ? 'bg-rose-500 ring-2 ring-rose-300/40'
                        : 'bg-slate-700 ring-1 ring-white/15'
                    } ${togglingBlock ? 'opacity-60' : 'cursor-pointer'}`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                        profile.blockedFromMyMainWorld ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}

            {/* Visit Deny Notice */}
            {!profile.canVisitTheirMainWorld && profile.visitDenyReason && (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200 ring-1 ring-amber-400/25">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>{profile.visitDenyReason}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!profile.canVisitTheirMainWorld) {
                    onToast(profile.visitDenyReason || '暂无法访问对方主世界');
                    return;
                  }
                  onClose();
                  onVisitMainWorld(profile.user.uid);
                }}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-semibold transition ${
                  profile.canVisitTheirMainWorld
                    ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white shadow-star hover:brightness-110'
                    : 'bg-white/5 text-slate-400 ring-1 ring-white/10 hover:bg-white/10'
                }`}
              >
                {profile.canVisitTheirMainWorld ? (
                  <Globe2 className="h-4 w-4" />
                ) : (
                  <Lock className="h-3.5 w-3.5" />
                )}
                {profile.canVisitTheirMainWorld ? '进入 TA 的主世界' : '主世界暂不可访问'}
              </button>
              {profile.friendStatus !== 'self' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartDm(profile.user);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-2xl bg-white/10 px-4 py-2.5 text-xs font-medium text-white ring-1 ring-white/15 transition hover:bg-white/15"
                >
                  <MessageCircle className="h-4 w-4 text-sky-300" />
                  私信
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {showShareCard && profile && (
        <UserCardModal
          user={profile.user}
          stats={profile.stats}
          onClose={() => setShowShareCard(false)}
          onToast={onToast}
        />
      )}
    </div>
  );
}
