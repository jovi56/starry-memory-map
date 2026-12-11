import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Check,
  ChevronRight,
  Copy,
  Edit3,
  EyeOff,
  Globe,
  Image as ImageIcon,
  Loader2,
  Lock,
  Menu,
  Pencil,
  QrCode,
  Search,
  Share2,
  Shield,
  Sparkles,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  MainWorldPrivacy,
  MarkerIconKey,
  PrivacyBlockFriendItem,
  User,
  UserStats,
} from '../types';
import { compressImageFile } from '../utils/exifParser';
import {
  MARKER_COLOR_PRESETS,
  MARKER_ICON_PRESETS,
  resolveUserBadge,
} from '../utils/userBadge';
import { ProfileMenuDrawer } from './ProfileMenuDrawer';
import { UserAvatar } from './UserAvatar';
import { UserCardModal } from './UserCardModal';
import { UserStarBadge } from './UserStarBadge';

interface ProfileTabProps {
  user: User;
  stats: UserStats;
  onUserUpdated: (user: User) => void;
  onLogout: () => void;
  onToast: (msg: string) => void;
}

const PRIVACY_CARDS: {
  value: MainWorldPrivacy;
  title: string;
  badge?: string;
  desc: string;
  icon: React.ReactNode;
}[] = [
  {
    value: 'public',
    title: '对全部人开放',
    desc: '任何人搜索你的 UID 均可进入并浏览你的主世界',
    icon: <Globe className="h-4 w-4 text-sky-300" />,
  },
  {
    value: 'friends',
    title: '仅好友可见',
    desc: '所有互加好友均可进入你的主世界并留下足迹',
    icon: <Users className="h-4 w-4 text-amber-300" />,
  },
  {
    value: 'mutual_friends',
    title: '仅共同好友可见',
    badge: '类似朋友圈',
    desc: '仅与你互为好友且拥有至少 1 位共同好友的熟人可进入你的主世界',
    icon: <UserCheck className="h-4 w-4 text-violet-300" />,
  },
  {
    value: 'private',
    title: '仅自己可见',
    desc: '主世界完全私密，成为你的专属个人旅行日记',
    icon: <Lock className="h-4 w-4 text-rose-300" />,
  },
];

const AVATAR_GRADIENT_PRESETS = [
  { label: '星海蓝', value: 'linear-gradient(135deg,#38bdf8,#6366f1)' },
  { label: '樱紫雾', value: 'linear-gradient(135deg,#f472b6,#818cf8)' },
  { label: '极光青', value: 'linear-gradient(135deg,#34d399,#0ea5e9)' },
  { label: '落日金', value: 'linear-gradient(135deg,#fbbf24,#f97316)' },
  { label: '星云紫', value: 'linear-gradient(135deg,#a78bfa,#ec4899)' },
  { label: '深空靛', value: 'linear-gradient(135deg,#22d3ee,#3b82f6)' },
];

const COVER_THEME_PRESETS = [
  {
    label: '深蓝星河',
    value:
      'radial-gradient(circle at 20% 25%, rgba(56,189,248,0.42), transparent 55%), radial-gradient(circle at 82% 20%, rgba(99,102,241,0.45), transparent 55%), linear-gradient(135deg, #07132f 0%, #102454 55%, #050b1d 100%)',
  },
  {
    label: '极光幻夜',
    value:
      'radial-gradient(circle at 25% 20%, rgba(52,211,153,0.38), transparent 55%), radial-gradient(circle at 80% 30%, rgba(56,189,248,0.4), transparent 55%), linear-gradient(135deg, #051821 0%, #0b2c3d 55%, #040b18 100%)',
  },
  {
    label: '紫罗兰星云',
    value:
      'radial-gradient(circle at 20% 25%, rgba(168,85,247,0.42), transparent 55%), radial-gradient(circle at 82% 20%, rgba(236,72,153,0.34), transparent 55%), linear-gradient(135deg, #140a2b 0%, #24124a 55%, #070a1c 100%)',
  },
  {
    label: '落日余晖',
    value:
      'radial-gradient(circle at 22% 25%, rgba(251,191,36,0.34), transparent 55%), radial-gradient(circle at 78% 20%, rgba(244,114,182,0.36), transparent 55%), linear-gradient(135deg, #1a0f24 0%, #2b1735 55%, #080d1e 100%)',
  },
];

const PRIVACY_SHORT_LABEL: Record<MainWorldPrivacy, string> = {
  public: '主世界全部人可见',
  friends: '主世界仅好友可见',
  mutual_friends: '仅共同好友可见',
  private: '主世界仅自己可见',
};

export function ProfileTab({
  user,
  stats,
  onUserUpdated,
  onLogout,
  onToast,
}: ProfileTabProps) {
  // Inline hero edit state (edit nickname & bio directly on profile header)
  const [inlineEditing, setInlineEditing] = useState(false);
  const [inlineNick, setInlineNick] = useState(user.nickname);
  const [inlineBio, setInlineBio] = useState(user.bio);
  const [savingInline, setSavingInline] = useState(false);

  // Full Edit Profile modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [modalNick, setModalNick] = useState(user.nickname);
  const [modalBio, setModalBio] = useState(user.bio);
  const [modalAvatarColor, setModalAvatarColor] = useState(user.avatarColor);
  const resolvedMyBadge = resolveUserBadge(user);
  const [modalCoverUrl, setModalCoverUrl] = useState(user.coverUrl || '');
  const [modalMarkerIcon, setModalMarkerIcon] = useState<MarkerIconKey>(
    resolvedMyBadge.markerIcon
  );
  const [modalMarkerColor, setModalMarkerColor] = useState<string>(
    resolvedMyBadge.markerColor
  );
  const [savingModal, setSavingModal] = useState(false);

  // Uploads
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  // Drawers & Modals
  const [showMenuDrawer, setShowMenuDrawer] = useState(false);
  const [menuInitialSection, setMenuInitialSection] = useState<'settings' | 'help'>('settings');
  const [showCardModal, setShowCardModal] = useState(false);

  // Main World Privacy
  const [privacy, setPrivacy] = useState<MainWorldPrivacy>(user.mainWorldPrivacy);
  const [savingPrivacy, setSavingPrivacy] = useState(false);

  // Per-friend main world blocklist ("不让 TA 进入我的主世界")
  const [privacyFriends, setPrivacyFriends] = useState<PrivacyBlockFriendItem[]>([]);
  const [loadingBlocks, setLoadingBlocks] = useState(true);
  const [togglingUserId, setTogglingUserId] = useState<number | null>(null);
  const [blockSearch, setBlockSearch] = useState('');

  useEffect(() => {
    const nextBadge = resolveUserBadge(user);
    setInlineNick(user.nickname);
    setInlineBio(user.bio);
    setModalNick(user.nickname);
    setModalBio(user.bio);
    setModalAvatarColor(user.avatarColor);
    setModalCoverUrl(user.coverUrl || '');
    setModalMarkerIcon(nextBadge.markerIcon);
    setModalMarkerColor(nextBadge.markerColor);
    setPrivacy(user.mainWorldPrivacy);
  }, [
    user.nickname,
    user.bio,
    user.avatarColor,
    user.coverUrl,
    user.markerIcon,
    user.markerColor,
    user.mainWorldPrivacy,
  ]);

  useEffect(() => {
    let active = true;
    setLoadingBlocks(true);
    api
      .getPrivacyBlocks()
      .then((res) => {
        if (active) setPrivacyFriends(res.friends || []);
      })
      .catch(() => {
        if (active) setPrivacyFriends([]);
      })
      .finally(() => {
        if (active) setLoadingBlocks(false);
      });
    return () => {
      active = false;
    };
  }, [user.id]);

  const blockedCount = useMemo(
    () => privacyFriends.filter((f) => f.blockedFromMyMainWorld).length,
    [privacyFriends]
  );

  const filteredPrivacyFriends = useMemo(() => {
    const q = blockSearch.trim().toLowerCase();
    if (!q) return privacyFriends;
    return privacyFriends.filter(
      (f) => f.nickname.toLowerCase().includes(q) || f.uid.toLowerCase().includes(q)
    );
  }, [privacyFriends, blockSearch]);

  const handleCopyUid = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    navigator.clipboard?.writeText(user.uid).catch(() => {});
    onToast(`已复制星屿号 UID：${user.uid}`);
  };

  const handleSaveInline = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNick = inlineNick.trim();
    if (!cleanNick) {
      onToast('昵称不能为空');
      return;
    }
    setSavingInline(true);
    try {
      const res = await api.updateProfile({
        nickname: cleanNick,
        bio: inlineBio.trim(),
      });
      onUserUpdated(res.user);
      setInlineEditing(false);
      onToast('昵称与个性签名已更新 ✨');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSavingInline(false);
    }
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.files?.[0];
    e.target.value = '';
    if (!raw) return;
    if (!raw.type.startsWith('image/')) {
      onToast('请选择图片格式的头像文件');
      return;
    }
    setUploadingAvatar(true);
    try {
      const compressed = await compressImageFile(raw, 512, 0.86);
      const res = await api.uploadAvatar(compressed);
      onUserUpdated(res.user);
      onToast('个人头像已更新并同步云端 ✨');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '头像上传失败');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleCoverFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.files?.[0];
    e.target.value = '';
    if (!raw) return;
    if (!raw.type.startsWith('image/')) {
      onToast('请选择图片格式的封面文件');
      return;
    }
    setUploadingCover(true);
    try {
      const compressed = await compressImageFile(raw, 1280, 0.84);
      const res = await api.uploadCover(compressed);
      onUserUpdated(res.user);
      onToast('个人封面已更新 ✨');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '封面上传失败');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSelectAvatarGradient = async (gradient: string) => {
    setModalAvatarColor(gradient);
    try {
      const res = await api.updateProfile({
        avatarColor: gradient,
        avatarUrl: '',
      });
      onUserUpdated(res.user);
      onToast('已切换星空渐变头像 ✨');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '头像更新失败');
    }
  };

  const handleSaveEditModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNick = modalNick.trim();
    if (!cleanNick) {
      onToast('昵称不能为空');
      return;
    }
    setSavingModal(true);
    try {
      const res = await api.updateProfile({
        nickname: cleanNick,
        bio: modalBio.trim(),
        avatarColor: modalAvatarColor,
        coverUrl: modalCoverUrl,
        markerIcon: modalMarkerIcon,
        markerColor: modalMarkerColor,
      });
      onUserUpdated(res.user);
      setShowEditModal(false);
      onToast('个人资料已保存 ✨');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSavingModal(false);
    }
  };

  const handleSelectPrivacy = async (nextPrivacy: MainWorldPrivacy) => {
    if (savingPrivacy || nextPrivacy === privacy) return;
    setPrivacy(nextPrivacy);
    setSavingPrivacy(true);
    try {
      const res = await api.updateProfile({ mainWorldPrivacy: nextPrivacy });
      onUserUpdated(res.user);
      const label = PRIVACY_CARDS.find((c) => c.value === nextPrivacy)?.title || '隐私设置';
      onToast(`主世界权限已设为「${label}」✨`);
    } catch (err) {
      setPrivacy(user.mainWorldPrivacy);
      onToast(err instanceof Error ? err.message : '隐私更新失败');
    } finally {
      setSavingPrivacy(false);
    }
  };

  const handleToggleFriendBlock = async (friend: PrivacyBlockFriendItem) => {
    if (togglingUserId === friend.id) return;
    const nextBlocked = !friend.blockedFromMyMainWorld;
    setTogglingUserId(friend.id);
    try {
      await api.setFriendMainWorldBlock(friend.id, nextBlocked);
      setPrivacyFriends((prev) =>
        prev.map((item) =>
          item.id === friend.id ? { ...item, blockedFromMyMainWorld: nextBlocked } : item
        )
      );
      onToast(
        nextBlocked
          ? `已设置不让 ${friend.nickname} 进入你的主世界 🔒`
          : `已取消对 ${friend.nickname} 的主世界访问限制 ✨`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : '设置失败');
    } finally {
      setTogglingUserId(null);
    }
  };

  const coverIsImage = Boolean(user.coverUrl && user.coverUrl.startsWith('/uploads/'));
  const heroCoverStyle = coverIsImage
    ? {
        backgroundImage: `linear-gradient(180deg, rgba(6,12,31,0.28) 0%, rgba(6,12,31,0.88) 78%, rgba(4,9,23,1) 100%), url(${user.coverUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
    : {
        background: user.coverUrl || COVER_THEME_PRESETS[0].value,
      };

  return (
    <div className="relative h-full w-full overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl pb-28">
        {/* Hidden File Inputs for Avatar & Cover */}
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        onChange={handleAvatarFileChange}
        className="hidden"
      />
      <input
        ref={coverInputRef}
        type="file"
        accept="image/*"
        onChange={handleCoverFileChange}
        className="hidden"
      />

      {/* ===== Top Social Profile Banner (Reference Layout) ===== */}
      <div className="relative overflow-hidden sm:mt-4 sm:rounded-[32px] sm:border sm:border-sky-300/15">
        {/* Starry Cover Background */}
        <div className="theme-poster-dark relative px-4 pb-5 pt-4 sm:px-6 sm:pt-5" style={heroCoverStyle}>
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#ffffff_1px,transparent_1px)] opacity-20 [background-size:20px_20px]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/55 via-black/25 to-transparent" />

          {/* Top Bar: Left Three-Line Menu | Right Edit Profile & Share Card */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setMenuInitialSection('settings');
                setShowMenuDrawer(true);
              }}
              aria-label="打开帮助与设置菜单"
              title="设置与帮助"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#071128]/65 text-white backdrop-blur-md transition hover:border-sky-300/45 hover:bg-[#0c1c3f]/80"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowEditModal(true)}
                className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#071128]/65 px-4 py-2 text-xs font-medium text-white backdrop-blur-md transition hover:border-sky-300/45 hover:bg-[#0c1c3f]/80"
              >
                <Edit3 className="h-3.5 w-3.5 text-sky-300" />
                编辑资料
              </button>
              <button
                type="button"
                onClick={() => setShowCardModal(true)}
                aria-label="分享个人名片"
                title="分享个人名片"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#071128]/65 text-white backdrop-blur-md transition hover:border-sky-300/45 hover:bg-[#0c1c3f]/80"
              >
                <Share2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Hero Identity: Large Circular Avatar + Nickname + Bio (Directly Visible & Editable) */}
          <div className="relative z-10 mt-6 flex items-start gap-4">
            {/* Clickable Circular Avatar with Starry Ring */}
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={uploadingAvatar}
              title="点击更换个人头像"
              className="group relative shrink-0 rounded-full bg-gradient-to-tr from-sky-400 via-indigo-400 to-violet-400 p-[3px] shadow-[0_0_24px_rgba(56,189,248,0.35)] transition hover:scale-[1.03]"
            >
              <div className="rounded-full bg-[#060e24] p-[2px]">
                <UserAvatar
                  nickname={user.nickname}
                  avatarColor={user.avatarColor}
                  avatarUrl={user.avatarUrl}
                  className="h-[4.5rem] w-[4.5rem]"
                  textClassName="text-2xl font-bold"
                />
              </div>
              <span className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full border border-white/25 bg-[#0b1838] text-sky-200 shadow-md transition group-hover:bg-sky-500 group-hover:text-white">
                {uploadingAvatar ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Camera className="h-3.5 w-3.5" />
                )}
              </span>
            </button>

            {/* Right Column: Nickname, Quick Pills, Bio */}
            <div className="min-w-0 flex-1 pt-0.5">
              {inlineEditing ? (
                <form
                  onSubmit={handleSaveInline}
                  className="space-y-2 rounded-2xl border border-sky-300/30 bg-[#07122b]/90 p-3 backdrop-blur-md"
                >
                  <input
                    type="text"
                    maxLength={24}
                    value={inlineNick}
                    onChange={(e) => setInlineNick(e.target.value)}
                    placeholder="输入你的星空昵称"
                    autoFocus
                    className="w-full rounded-xl border border-sky-400/25 bg-cosmos-950/80 px-3 py-1.5 text-sm font-bold text-white outline-none focus:border-sky-300"
                  />
                  <input
                    type="text"
                    maxLength={120}
                    value={inlineBio}
                    onChange={(e) => setInlineBio(e.target.value)}
                    placeholder="写一句个性签名，展示在你的主页与名片上..."
                    className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-300"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setInlineEditing(false);
                        setInlineNick(user.nickname);
                        setInlineBio(user.bio);
                      }}
                      className="rounded-xl bg-white/10 px-3 py-1 text-xs text-slate-300 hover:bg-white/15"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      disabled={savingInline}
                      className="flex items-center gap-1 rounded-xl bg-sky-500 px-3 py-1 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {savingInline ? '保存中' : '保存'}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-2xl font-bold tracking-tight text-white">
                      {user.nickname}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setInlineEditing(true)}
                      aria-label="快捷编辑昵称和个性签名"
                      title="快捷编辑昵称和个性签名"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-slate-300 transition hover:bg-sky-500/30 hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Bio directly displayed under nickname & clickable to edit */}
                  <button
                    type="button"
                    onClick={() => setInlineEditing(true)}
                    className="group mt-1 flex max-w-full items-center gap-1.5 text-left text-xs leading-relaxed text-slate-200/90 transition hover:text-white"
                    title="点击直接编辑个性签名"
                  >
                    <span className="line-clamp-2">
                      {user.bio?.trim() || '点击写一句个性签名，记录你的星旅心情 ✨'}
                    </span>
                  </button>

                  {/* Action Pills matching reference layout */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={uploadingAvatar}
                      className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.08] px-3 py-1 text-[11px] font-medium text-slate-100 backdrop-blur-sm transition hover:border-sky-300/40 hover:bg-white/[0.14]"
                    >
                      <Camera className="h-3 w-3 text-sky-300" />
                      {uploadingAvatar ? '上传中...' : '更换头像'}
                    </button>
                    <button
                      type="button"
                      onClick={() => coverInputRef.current?.click()}
                      disabled={uploadingCover}
                      className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.08] px-3 py-1 text-[11px] font-medium text-slate-100 backdrop-blur-sm transition hover:border-sky-300/40 hover:bg-white/[0.14]"
                    >
                      <ImageIcon className="h-3 w-3 text-indigo-300" />
                      {uploadingCover ? '上传中...' : '更换个人封面'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Lower Profile Panel Section */}
        <div className="space-y-3 bg-cosmos-950/90 px-4 pb-5 pt-2 sm:px-6">
          {/* 2-Column Pill Stats Row (Reference: "我添加的 0" | "添加我的 0") */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex items-center justify-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] px-4 py-2.5 text-xs">
              <span className="text-slate-300">已到访足迹</span>
              <span className="font-bold text-white">{stats.visitedCount}</span>
            </div>
            <div className="flex items-center justify-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] px-4 py-2.5 text-xs">
              <span className="text-slate-300">星旅好友</span>
              <span className="font-bold text-white">{stats.friendCount}</span>
            </div>
          </div>

          {/* Full-Width UID & Business Card Pill Bar (Reference: "Tara号 156504 [copy] ... [QR >]") */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => setShowCardModal(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setShowCardModal(true);
              }
            }}
            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] px-4 py-2.5 transition hover:border-sky-300/35 hover:bg-white/[0.07]"
          >
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">星屿号</span>
              <span className="font-mono text-sm font-bold tracking-wide text-white">
                {user.uid}
              </span>
              <button
                type="button"
                onClick={handleCopyUid}
                aria-label="复制星屿号"
                title="复制星屿号"
                className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-sky-300"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-300">
              <span className="hidden text-[11px] text-slate-400 sm:inline">个人名片</span>
              <QrCode className="h-4 w-4 text-sky-300" />
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </div>
          </div>

          {/* Horizontal Highlight Card Block (Reference: "Tara眼中的我 ... [cards]") */}
          <div className="rounded-3xl border border-white/[0.08] bg-white/[0.03] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-400">星屿档案：</span>
                <span className="font-semibold text-sky-200">
                  {PRIVACY_SHORT_LABEL[privacy]}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowCardModal(true)}
                className="flex items-center gap-0.5 text-[11px] text-slate-400 transition hover:text-sky-300"
              >
                分享名片
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2.5">
              <div className="flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-cosmos-900/85 p-3">
                <div className="text-xl font-bold text-amber-300">{stats.litCities}</div>
                <div className="mt-2 text-xs font-medium text-slate-200">
                  <span className="mr-1 text-sky-400">/</span>点亮城市
                </div>
              </div>
              <div className="flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-cosmos-900/85 p-3">
                <div className="text-xl font-bold text-indigo-300">{stats.wishlistCount}</div>
                <div className="mt-2 text-xs font-medium text-slate-200">
                  <span className="mr-1 text-sky-400">/</span>想去心愿
                </div>
              </div>
              <div className="flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-cosmos-900/85 p-3">
                <div className="text-xl font-bold text-emerald-300">{stats.customWorldCount}</div>
                <div className="mt-2 text-xs font-medium text-slate-200">
                  <span className="mr-1 text-sky-400">/</span>共建世界
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ===== Lower Settings & Privacy Sections ===== */}
      <div className="mt-4 space-y-4 px-4 sm:px-0">
        {/* Quick-Joined Password Reminder Banner */}
        {user.isGuestQuick && (
          <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-amber-300/35 p-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-amber-200">
                <Sparkles className="h-4 w-4 text-amber-300" />
                补设登录密码（永久保留星空足迹）
              </div>
              <p className="mt-1 text-xs text-slate-300">
                系统已分配数字账号 <span className="font-mono text-amber-200">{user.uid}</span>
                ，设置密码后即可跨设备登录。
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMenuInitialSection('settings');
                setShowMenuDrawer(true);
              }}
              className="shrink-0 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110"
            >
              前往设置密码
            </button>
          </div>
        )}

        {/* Main World Privacy Card (Instant Save on Tap) */}
        <div className="glass-panel space-y-3.5 rounded-3xl p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Shield className="h-4 w-4 text-sky-300" />
              主世界隐私开放程度（类似朋友圈 / QQ 空间）
            </div>
            {savingPrivacy && <Loader2 className="h-4 w-4 animate-spin text-sky-300" />}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {PRIVACY_CARDS.map((card) => {
              const active = privacy === card.value;
              return (
                <button
                  key={card.value}
                  type="button"
                  disabled={savingPrivacy}
                  onClick={() => handleSelectPrivacy(card.value)}
                  className={`flex flex-col items-start rounded-2xl border p-3 text-left transition ${
                    active
                      ? 'border-sky-300/60 bg-sky-500/20 shadow-star'
                      : 'border-sky-400/15 bg-cosmos-950/60 hover:border-sky-400/35'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                      {card.icon}
                      {card.title}
                    </div>
                    {card.badge && (
                      <span className="rounded-full bg-violet-500/25 px-2 py-0.5 text-[10px] font-medium text-violet-200 ring-1 ring-violet-400/35">
                        {card.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">{card.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Per-Friend Privacy Blocklist Card */}
        <div className="glass-panel space-y-3 rounded-3xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <EyeOff className="h-4 w-4 text-rose-300" />
                不让谁进入我的主世界（部分好友权限）
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                类似朋友圈「不让他看」：被选中的好友无法进入你的主世界，优先级高于上方开放程度
              </p>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ${
                blockedCount > 0
                  ? 'bg-rose-500/20 text-rose-200 ring-rose-400/35'
                  : 'bg-white/5 text-slate-300 ring-white/10'
              }`}
            >
              已限制 {blockedCount} 位好友
            </span>
          </div>

          {privacyFriends.length >= 4 && (
            <div className="flex items-center gap-2 rounded-xl border border-sky-400/15 bg-cosmos-950/70 px-3 py-1.5">
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={blockSearch}
                onChange={(e) => setBlockSearch(e.target.value)}
                placeholder="按好友昵称或 UID 筛选..."
                className="flex-1 bg-transparent text-xs text-white placeholder-slate-500 outline-none"
              />
            </div>
          )}

          {loadingBlocks ? (
            <div className="py-6 text-center text-xs text-slate-400">加载好友权限列表中...</div>
          ) : privacyFriends.length === 0 ? (
            <div className="rounded-2xl bg-cosmos-950/55 py-6 text-center text-xs text-slate-400">
              你还没有添加好友，添加好友后可在此单独设置谁不能进入你的主世界
            </div>
          ) : filteredPrivacyFriends.length === 0 ? (
            <div className="rounded-2xl bg-cosmos-950/55 py-5 text-center text-xs text-slate-400">
              没有匹配的好友
            </div>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {filteredPrivacyFriends.map((f) => {
                const blocked = f.blockedFromMyMainWorld;
                const busy = togglingUserId === f.id;
                return (
                  <div
                    key={f.id}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3 transition ${
                      blocked
                        ? 'border-rose-400/30 bg-rose-950/20'
                        : 'border-sky-400/10 bg-cosmos-950/55'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <UserAvatar
                        nickname={f.nickname}
                        avatarColor={f.avatarColor}
                        avatarUrl={f.avatarUrl}
                        className="h-9 w-9"
                        textClassName="text-xs font-bold"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-white">
                            {f.nickname}
                          </span>
                          <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-300">
                            UID {f.uid}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          共同好友 {f.mutualFriendCount} 位 ·{' '}
                          {blocked ? '已禁止进入我的主世界' : '遵循主世界默认隐私'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleFriendBlock(f)}
                      className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                        blocked
                          ? 'bg-rose-500/25 text-rose-100 ring-1 ring-rose-400/45 hover:bg-rose-500/35'
                          : 'bg-white/10 text-slate-200 ring-1 ring-white/15 hover:bg-rose-500/20 hover:text-rose-200'
                      } ${busy ? 'opacity-50' : ''}`}
                    >
                      {busy ? '更新中...' : blocked ? '已禁止 · 点击恢复' : '不让 TA 进入'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ===== Edit Profile Modal (Avatar + Cover + Nickname + Bio) ===== */}
      {showEditModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[75] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setShowEditModal(false)}
          >
            <form
              onSubmit={handleSaveEditModal}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-sky-300/25"
            >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Edit3 className="h-4 w-4 text-sky-300" />
                编辑个人资料
              </div>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                aria-label="关闭编辑资料"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {/* Avatar Editor */}
              <div>
                <div className="mb-2 text-xs font-medium text-slate-300">个人头像</div>
                <div className="flex items-center gap-3.5 rounded-2xl bg-cosmos-950/65 p-3 ring-1 ring-white/10">
                  <UserAvatar
                    nickname={modalNick || user.nickname}
                    avatarColor={modalAvatarColor}
                    avatarUrl={user.avatarUrl}
                    className="h-14 w-14 ring-2 ring-sky-400/40"
                    textClassName="text-xl font-bold"
                  />
                  <div className="flex-1 space-y-2">
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={uploadingAvatar}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/25 px-3 py-1.5 text-xs font-medium text-sky-100 ring-1 ring-sky-400/35 hover:bg-sky-500/35"
                    >
                      {uploadingAvatar ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      {uploadingAvatar ? '上传中...' : '从相册上传头像'}
                    </button>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {AVATAR_GRADIENT_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          title={`使用${preset.label}字母头像`}
                          onClick={() => handleSelectAvatarGradient(preset.value)}
                          className={`h-6 w-6 rounded-full ring-2 transition hover:scale-110 ${
                            !user.avatarUrl && modalAvatarColor === preset.value
                              ? 'ring-white'
                              : 'ring-white/20'
                          }`}
                          style={{ background: preset.value }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Nickname */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">昵称</label>
                <input
                  type="text"
                  maxLength={24}
                  value={modalNick}
                  onChange={(e) => setModalNick(e.target.value)}
                  placeholder="请输入昵称（最多 24 字）"
                  className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3.5 py-2.5 text-sm text-white outline-none focus:border-sky-400/60"
                />
              </div>

              {/* Bio */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">个性签名</label>
                <textarea
                  rows={3}
                  maxLength={120}
                  value={modalBio}
                  onChange={(e) => setModalBio(e.target.value)}
                  placeholder="写一句个性签名，展示在你的个人主页上方与分享名片中..."
                  className="w-full resize-none rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3.5 py-2.5 text-sm text-white outline-none focus:border-sky-400/60"
                />
                <div className="mt-1 text-right text-[10px] text-slate-500">
                  {modalBio.length}/120
                </div>
              </div>

              {/* Personal Unique Starlight Marker Badge Customizer */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-300">专属点亮星标样式</span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
                    <UserStarBadge
                      markerIcon={modalMarkerIcon}
                      markerColor={modalMarkerColor}
                      variant="visited"
                      size="sm"
                    />
                    <UserStarBadge
                      markerIcon={modalMarkerIcon}
                      markerColor={modalMarkerColor}
                      variant="wishlist"
                      size="sm"
                    />
                  </span>
                </div>
                <div className="rounded-2xl bg-cosmos-950/65 p-3 ring-1 ring-white/10">
                  <div className="grid grid-cols-6 gap-1.5">
                    {MARKER_ICON_PRESETS.map((preset) => {
                      const active = modalMarkerIcon === preset.key;
                      return (
                        <button
                          key={preset.key}
                          type="button"
                          title={preset.label}
                          onClick={() => setModalMarkerIcon(preset.key)}
                          className={`flex flex-col items-center gap-1 rounded-xl border py-1.5 transition ${
                            active
                              ? 'border-sky-300/65 bg-sky-500/20 text-white'
                              : 'border-white/5 bg-white/[0.03] text-slate-400 hover:bg-white/[0.08] hover:text-white'
                          }`}
                        >
                          <UserStarBadge
                            markerIcon={preset.key}
                            markerColor={modalMarkerColor}
                            size="xs"
                          />
                          <span className="text-[9px] leading-none">
                            {preset.label.slice(0, 2)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {MARKER_COLOR_PRESETS.map((c) => {
                      const active = modalMarkerColor.toLowerCase() === c.hex.toLowerCase();
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          title={c.label}
                          onClick={() => setModalMarkerColor(c.hex)}
                          className={`h-6 w-6 rounded-full transition hover:scale-110 ${
                            active ? 'ring-2 ring-white ring-offset-2 ring-offset-cosmos-950' : 'ring-1 ring-white/25'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Cover Picker */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-300">个人主页封面</span>
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    disabled={uploadingCover}
                    className="inline-flex items-center gap-1 text-[11px] text-sky-300 hover:underline"
                  >
                    <ImageIcon className="h-3 w-3" />
                    {uploadingCover ? '上传中...' : '上传自定义照片'}
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {COVER_THEME_PRESETS.map((theme) => {
                    const active = modalCoverUrl === theme.value || (!modalCoverUrl && theme === COVER_THEME_PRESETS[0]);
                    return (
                      <button
                        key={theme.label}
                        type="button"
                        onClick={() => setModalCoverUrl(theme.value)}
                        className={`flex h-12 items-end justify-center rounded-xl p-1.5 text-[10px] font-medium text-white ring-2 transition ${
                          active ? 'ring-sky-300' : 'ring-white/10 hover:ring-white/30'
                        }`}
                        style={{ background: theme.value }}
                      >
                        {theme.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 border-t border-white/10 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="flex-1 rounded-2xl bg-white/10 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/15"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={savingModal}
                className="flex flex-[1.5] items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-500 py-2.5 text-xs font-semibold text-white shadow-star hover:brightness-110 disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {savingModal ? '保存中...' : '保存个人资料'}
              </button>
            </div>
          </form>
        </div>,
          document.body
        )}

      {/* ===== Left Three-Line Menu Drawer (Settings & Help) ===== */}
      {showMenuDrawer && (
        <ProfileMenuDrawer
          user={user}
          initialSection={menuInitialSection}
          onClose={() => setShowMenuDrawer(false)}
          onUserUpdated={onUserUpdated}
          onLogout={onLogout}
          onOpenCard={() => setShowCardModal(true)}
          onToast={onToast}
        />
      )}

      {/* ===== Personal Share Business Card Modal ===== */}
      {showCardModal && (
        <UserCardModal
          user={user}
          stats={stats}
          onClose={() => setShowCardModal(false)}
          onToast={onToast}
        />
      )}
      </div>
    </div>
  );
}
