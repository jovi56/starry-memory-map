import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toPng } from 'html-to-image';
import QRCode from 'qrcode';
import {
  Check,
  Compass,
  Copy,
  Download,
  Link2,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import type { User } from '../types';
import { UserAvatar } from './UserAvatar';

export interface UserCardStats {
  litCities: number;
  visitedCount: number;
  wishlistCount: number;
  friendCount?: number;
}

interface UserCardModalProps {
  user: User;
  stats: UserCardStats;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const DEFAULT_COVER_GRADIENT =
  'radial-gradient(circle at 20% 25%, rgba(56,189,248,0.42), transparent 55%), radial-gradient(circle at 82% 20%, rgba(129,140,248,0.42), transparent 55%), linear-gradient(135deg, #091533 0%, #0f214c 55%, #070f26 100%)';

export function UserCardModal({ user, stats, onClose, onToast }: UserCardModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [savingImg, setSavingImg] = useState(false);
  const [previewPng, setPreviewPng] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const shareUrl = `${window.location.origin}/?uid=${encodeURIComponent(user.uid)}`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 1,
      color: {
        dark: '#061029',
        light: '#f8fafc',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [shareUrl]);

  const handleCopyUid = () => {
    navigator.clipboard?.writeText(user.uid).catch(() => {});
    onToast(`已复制星屿号 UID：${user.uid}`);
  };

  const handleCopyLink = () => {
    const shareText = `✨ 这是 ${user.nickname} 的星屿记忆地图名片（UID：${user.uid}），点进来逛逛我的星空足迹世界吧：${shareUrl}`;
    navigator.clipboard?.writeText(shareText).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
    onToast('已复制个人名片分享文案与链接 ✨');
  };

  const handleSaveCardImage = async () => {
    if (!cardRef.current || savingImg) return;
    setSavingImg(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2.5,
        backgroundColor: '#050b1c',
      });
      setPreviewPng(dataUrl);
      const link = document.createElement('a');
      link.download = `星屿名片-${user.nickname}-${user.uid}.png`;
      link.href = dataUrl;
      link.click();
      onToast('个人名片已生成，支持直接保存或长按发给好友 ✨');
    } catch {
      onToast('生成名片图片失败，可先复制名片链接分享');
    } finally {
      setSavingImg(false);
    }
  };

  const coverIsImage = Boolean(user.coverUrl && user.coverUrl.startsWith('/uploads/'));
  const coverStyle = coverIsImage
    ? {
        backgroundImage: `linear-gradient(180deg, rgba(6,12,31,0.18) 0%, rgba(6,12,31,0.88) 100%), url(${user.coverUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
    : {
        background: user.coverUrl || DEFAULT_COVER_GRADIENT,
      };

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-md flex-col gap-3.5 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Close Row */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Sparkles className="h-4 w-4 text-sky-300" />
            个人星屿名片
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭个人名片"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-200 transition hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Renderable Business Card Canvas */}
        <div
          ref={cardRef}
          className="theme-poster-dark relative overflow-hidden rounded-[28px] border border-sky-300/25 bg-[#060e24] shadow-[0_24px_64px_rgba(2,6,23,0.85)]"
        >
          {/* Starry Cover Banner */}
          <div className="relative h-28 w-full overflow-hidden" style={coverStyle}>
            <div className="absolute inset-0 bg-[radial-gradient(#ffffff_1px,transparent_1px)] opacity-25 [background-size:18px_18px]" />
            <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#060e24] to-transparent" />
            <div className="absolute left-4 top-3.5 flex items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1 text-[11px] font-medium text-sky-100 backdrop-blur-md ring-1 ring-white/15">
              <Compass className="h-3.5 w-3.5 text-sky-300" />
              星屿记忆地图 · Starry Map
            </div>
          </div>

          {/* Card Body */}
          <div className="relative px-5 pb-5">
            {/* Avatar + Name */}
            <div className="-mt-11 flex items-end gap-3.5">
              <div className="rounded-full p-1 ring-2 ring-sky-400/55 bg-[#060e24] shadow-[0_0_24px_rgba(56,189,248,0.35)]">
                <UserAvatar
                  nickname={user.nickname}
                  avatarColor={user.avatarColor}
                  avatarUrl={user.avatarUrl}
                  className="h-16 w-16"
                  textClassName="text-2xl font-bold"
                />
              </div>
              <div className="min-w-0 flex-1 pb-0.5">
                <div className="truncate text-lg font-bold tracking-tight text-white">
                  {user.nickname}
                </div>
                <div className="mt-0.5 inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-2.5 py-0.5 font-mono text-xs text-sky-200 ring-1 ring-sky-400/30">
                  星屿号 {user.uid}
                </div>
              </div>
            </div>

            {/* Bio */}
            <p className="mt-3.5 rounded-2xl bg-white/[0.04] px-3.5 py-2.5 text-xs leading-relaxed text-slate-200 ring-1 ring-white/[0.07]">
              {user.bio?.trim() || '在星空地图上点亮属于自己的每一座城 ✨'}
            </p>

            {/* Compact Footprint Stats */}
            <div className="mt-3.5 grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-sky-500/10 px-2.5 py-2 text-center ring-1 ring-sky-300/15">
                <div className="text-base font-bold text-amber-300">{stats.litCities}</div>
                <div className="text-[10px] text-slate-400">点亮城市</div>
              </div>
              <div className="rounded-2xl bg-sky-500/10 px-2.5 py-2 text-center ring-1 ring-sky-300/15">
                <div className="text-base font-bold text-sky-300">{stats.visitedCount}</div>
                <div className="text-[10px] text-slate-400">已到访足迹</div>
              </div>
              <div className="rounded-2xl bg-sky-500/10 px-2.5 py-2 text-center ring-1 ring-sky-300/15">
                <div className="text-base font-bold text-indigo-300">{stats.wishlistCount}</div>
                <div className="text-[10px] text-slate-400">想去心愿</div>
              </div>
            </div>

            {/* QR Footer */}
            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-sky-500/10 via-indigo-500/10 to-violet-500/10 p-3 ring-1 ring-sky-300/20">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-white">扫码进入我的星屿主世界</div>
                <div className="mt-1 text-[11px] leading-snug text-slate-400">
                  微信长按识别二维码，或搜索星屿号{' '}
                  <span className="font-mono text-sky-200">{user.uid}</span> 加我为星旅好友
                </div>
              </div>
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 shadow-lg">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="个人名片二维码" className="h-full w-full object-contain" />
                ) : (
                  <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Optional Long-press Preview for Mobile / WeChat */}
        {previewPng && (
          <div className="glass-panel rounded-2xl p-3 text-center">
            <div className="mb-2 text-[11px] text-sky-200">
              已生成高清名片图 · 手机端可长按下方图片保存到相册或转发给微信好友
            </div>
            <img
              src={previewPng}
              alt="个人名片预览"
              className="mx-auto max-h-48 rounded-xl border border-sky-300/20 object-contain"
            />
          </div>
        )}

        {/* Action Buttons */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleSaveCardImage}
            disabled={savingImg}
            className="flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-500 px-3 py-2.5 text-xs font-semibold text-white shadow-star transition hover:brightness-110 disabled:opacity-60"
          >
            {savingImg ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            保存名片
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="flex items-center justify-center gap-1.5 rounded-2xl bg-white/10 px-3 py-2.5 text-xs font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/15"
          >
            {copiedLink ? <Check className="h-4 w-4 text-emerald-300" /> : <Link2 className="h-4 w-4 text-sky-300" />}
            {copiedLink ? '已复制' : '复制链接'}
          </button>
          <button
            type="button"
            onClick={handleCopyUid}
            className="flex items-center justify-center gap-1.5 rounded-2xl bg-white/10 px-3 py-2.5 text-xs font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/15"
          >
            <Copy className="h-4 w-4 text-amber-300" />
            复制 UID
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
