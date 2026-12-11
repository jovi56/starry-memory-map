import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  LogOut,
  Palette,
  Settings,
  Shield,
  Sparkles,
  Type,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { User } from '../types';
import {
  FONT_SCALE_OPTIONS,
  getFontScale,
  setFontScale,
  type FontScaleKey,
} from '../utils/fontScale';
import { UserAvatar } from './UserAvatar';
import { ThemeSwitcher, getThemeToastMessage } from './ThemeSwitcher';
import { useAppTheme } from '../utils/theme';

interface ProfileMenuDrawerProps {
  user: User;
  initialSection?: 'settings' | 'help';
  onClose: () => void;
  onUserUpdated: (user: User) => void;
  onLogout: () => void;
  onOpenCard: () => void;
  onToast: (msg: string) => void;
}

const HELP_GUIDES: { title: string; badge: string; items: string[] }[] = [
  {
    title: '多地图隔离记忆',
    badge: '核心玩法',
    items: [
      '「主世界」相当于你的个人星空空间，记录你自己的环球与国内足迹。',
      '「自定义世界」拥有独立 6 位 ID 码，适合情侣、闺蜜、毕业旅行团多人共建，不同世界数据完全隔离。',
    ],
  },
  {
    title: '点亮微光与回忆评论',
    badge: '地图交互',
    items: [
      '点击地图右侧「添加标记」或底部搜索具体城市/乡镇/街道，可区分「已到访」与「想去」两种标记。',
      '同一城市点亮地点越多、参与好友越多，星光微光越耀眼；每条评论支持上传照片、设置单条可见权限和树状回复。',
    ],
  },
  {
    title: '隐私开放与部分好友控制',
    badge: '社交隐私',
    items: [
      '主世界支持：对全部人开放、仅好友可见、仅共同好友可见（类似朋友圈）、仅自己可见。',
      '在「我的」或好友主页均可单独开启「不让 TA 进入我的主世界」；自定义世界创建时也支持设置「部分好友可见」。',
    ],
  },
  {
    title: '个人名片与朋友圈分享',
    badge: '邀请共建',
    items: [
      '点击个人主页右上角分享按钮或「星屿号」栏，即可生成带二维码的专属名片并保存图片分享给好友。',
      '也可点击地图海报按钮生成 4 套朋友圈明信片 / 成就卡 / 搭子卡，好友扫码即可预览并一键加入。',
    ],
  },
  {
    title: '多账号体验提示',
    badge: '演示账号',
    items: [
      '系统内置 3 个演示账号：100001（星辰旅人）、100002（晚风拾光）、100003（极光追梦人），默认登录密码均为 123456。',
      '所有新注册账号均由系统自动发放唯一全数字账号（UID），随时可在「设置 → 账号密码」中修改登录密码。',
    ],
  },
];

export function ProfileMenuDrawer({
  user,
  initialSection = 'settings',
  onClose,
  onUserUpdated,
  onLogout,
  onOpenCard,
  onToast,
}: ProfileMenuDrawerProps) {
  const [section, setSection] = useState<'settings' | 'help'>(initialSection);
  const [fontScale, setCurrentFontScale] = useState<FontScaleKey>(() => getFontScale());
  const { theme } = useAppTheme();

  // Password form state
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassText, setShowPassText] = useState(false);
  const [savingPass, setSavingPass] = useState(false);

  const handleSelectFontScale = (scale: FontScaleKey) => {
    setCurrentFontScale(scale);
    setFontScale(scale);
    const label = FONT_SCALE_OPTIONS.find((o) => o.key === scale)?.label || '标准字号';
    onToast(`字体大小已切换为「${label}」`);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.isGuestQuick && !currentPassword) {
      onToast('请输入当前原密码');
      return;
    }
    if (newPassword.length < 6) {
      onToast('新密码长度至少为 6 位');
      return;
    }
    if (newPassword !== confirmPassword) {
      onToast('两次输入的新密码不一致');
      return;
    }

    setSavingPass(true);
    try {
      const res = await api.changePassword({
        currentPassword: user.isGuestQuick ? undefined : currentPassword,
        newPassword,
      });
      onUserUpdated(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswordForm(false);
      onToast(
        user.isGuestQuick
          ? `已为账号 ${user.uid} 设置登录密码 ✨`
          : `账号 ${user.uid} 的登录密码已更新 ✨`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : '修改密码失败');
    } finally {
      setSavingPass(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex justify-start bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="theme-drawer-panel flex h-full w-[88vw] max-w-sm flex-col border-r shadow-[16px_0_48px_rgba(2,6,23,0.45)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <UserAvatar
              nickname={user.nickname}
              avatarColor={user.avatarColor}
              avatarUrl={user.avatarUrl}
              className="h-11 w-11 ring-2 ring-sky-400/40"
              textClassName="text-base font-bold"
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-white">{user.nickname}</div>
              <div className="font-mono text-[11px] text-sky-300/90">星屿号 {user.uid}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭菜单"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 transition hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Section Switcher: Settings | Help */}
        <div className="grid grid-cols-2 gap-2 px-4 pt-3.5">
          <button
            type="button"
            onClick={() => setSection('settings')}
            className={`flex items-center justify-center gap-1.5 rounded-2xl py-2 text-xs font-semibold transition ${
              section === 'settings'
                ? 'bg-sky-500/25 text-white ring-1 ring-sky-300/50 shadow-star'
                : 'bg-white/[0.04] text-slate-400 hover:bg-white/[0.08] hover:text-slate-200'
            }`}
          >
            <Settings className="h-4 w-4 text-sky-300" />
            设置
          </button>
          <button
            type="button"
            onClick={() => setSection('help')}
            className={`flex items-center justify-center gap-1.5 rounded-2xl py-2 text-xs font-semibold transition ${
              section === 'help'
                ? 'bg-sky-500/25 text-white ring-1 ring-sky-300/50 shadow-star'
                : 'bg-white/[0.04] text-slate-400 hover:bg-white/[0.08] hover:text-slate-200'
            }`}
          >
            <HelpCircle className="h-4 w-4 text-amber-300" />
            帮助
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4">
          {section === 'settings' ? (
            <>
              {/* 0. App & Map Style Theme Switcher */}
              <div className="rounded-2xl border border-sky-300/15 bg-white/[0.03] p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Palette className="h-4 w-4 text-sky-300" />
                    外观与地图风格
                  </div>
                  <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[11px] text-sky-200">
                    {theme.label}
                  </span>
                </div>
                <p className="mt-1 mb-3 text-[11px] text-slate-400">
                  自由切换暗色氛围与日间浅色主题，地图底图与动态背景同步变化
                </p>
                <ThemeSwitcher
                  variant="grid"
                  onSelect={(opt) => onToast(getThemeToastMessage(opt.key))}
                />
              </div>

              {/* 1. Font Size Setting */}
              <div className="rounded-2xl border border-sky-300/15 bg-white/[0.03] p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Type className="h-4 w-4 text-sky-300" />
                    字体大小
                  </div>
                  <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[11px] text-sky-200">
                    {FONT_SCALE_OPTIONS.find((o) => o.key === fontScale)?.label}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  调节全局文字与按钮字号，立即生效并自动保存在本设备
                </p>

                <div className="mt-3 grid grid-cols-4 gap-1.5">
                  {FONT_SCALE_OPTIONS.map((opt) => {
                    const active = fontScale === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handleSelectFontScale(opt.key)}
                        className={`flex flex-col items-center justify-center rounded-xl border py-2 transition ${
                          active
                            ? 'border-sky-300/70 bg-sky-500/25 text-white shadow-star'
                            : 'border-white/10 bg-cosmos-950/60 text-slate-300 hover:border-sky-300/35'
                        }`}
                      >
                        <span
                          className="font-bold leading-none"
                          style={{ fontSize: `${opt.samplePx}px` }}
                        >
                          A
                        </span>
                        <span className="mt-1 text-[11px]">{opt.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Live Preview Box */}
                <div className="mt-3 rounded-xl bg-cosmos-950/70 px-3 py-2.5 ring-1 ring-white/10">
                  <div className="text-[11px] text-sky-300">字号实时预览</div>
                  <div className="mt-1 text-sm text-slate-100">
                    在星空地图上点亮属于自己的每一座城 ✨
                  </div>
                </div>
              </div>

              {/* 2. Account Password Management */}
              <div className="rounded-2xl border border-sky-300/15 bg-white/[0.03] p-4">
                <button
                  type="button"
                  onClick={() => setShowPasswordForm((v) => !v)}
                  className="flex w-full items-center justify-between text-left"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <KeyRound className="h-4 w-4 text-amber-300" />
                    {user.isGuestQuick ? '设置账号登录密码' : '修改账号密码'}
                  </div>
                  <ChevronRight
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      showPasswordForm ? 'rotate-90 text-sky-300' : ''
                    }`}
                  />
                </button>
                <div className="mt-1 text-[11px] text-slate-400">
                  当前登录数字账号：<span className="font-mono text-sky-200">{user.uid}</span>
                </div>

                {showPasswordForm && (
                  <form onSubmit={handleChangePassword} className="mt-3 space-y-2.5 border-t border-white/10 pt-3">
                    {!user.isGuestQuick && (
                      <div>
                        <label className="mb-1 block text-[11px] text-slate-300">当前原密码</label>
                        <div className="relative">
                          <input
                            type={showPassText ? 'text' : 'password'}
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            placeholder="请输入原密码"
                            className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-2 pr-9 text-xs text-white outline-none focus:border-sky-400/60"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassText((v) => !v)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                            aria-label="切换密码显示"
                          >
                            {showPassText ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block text-[11px] text-slate-300">
                        新密码（至少 6 位）
                      </label>
                      <input
                        type={showPassText ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="输入 6 位以上新密码"
                        className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-2 text-xs text-white outline-none focus:border-sky-400/60"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] text-slate-300">确认新密码</label>
                      <input
                        type={showPassText ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="再次输入新密码"
                        className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-2 text-xs text-white outline-none focus:border-sky-400/60"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={savingPass}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 py-2 text-xs font-semibold text-white shadow-star transition hover:brightness-110 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {savingPass ? '提交中...' : '确认修改密码'}
                    </button>
                  </form>
                )}
              </div>

              {/* 3. Quick Shortcuts */}
              <div className="space-y-2 rounded-2xl border border-sky-300/15 bg-white/[0.03] p-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCard();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs text-slate-200 transition hover:bg-white/[0.06]"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-sky-300" />
                    我的星屿分享名片
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-500" />
                </button>
                <button
                  type="button"
                  onClick={() => setSection('help')}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs text-slate-200 transition hover:bg-white/[0.06]"
                >
                  <span className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-amber-300" />
                    新手使用帮助与隐私说明
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-500" />
                </button>
                <div className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs text-slate-400">
                  <span className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-emerald-300" />
                    数据云端持久保护
                  </span>
                  <span className="text-[11px] text-emerald-300">已开启</span>
                </div>
              </div>
            </>
          ) : (
            /* Help Center */
            <div className="space-y-3">
              {HELP_GUIDES.map((guide) => (
                <div
                  key={guide.title}
                  className="rounded-2xl border border-sky-300/15 bg-white/[0.03] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-white">{guide.title}</div>
                    <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] text-sky-200 ring-1 ring-sky-400/25">
                      {guide.badge}
                    </span>
                  </div>
                  <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-slate-300">
                    {guide.items.map((line, idx) => (
                      <li key={idx} className="flex gap-1.5">
                        <span className="text-sky-400">•</span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Logout */}
        <div className="border-t border-white/10 p-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-500/15 py-2.5 text-xs font-semibold text-rose-200 ring-1 ring-rose-400/30 transition hover:bg-rose-500/25"
          >
            <LogOut className="h-4 w-4" />
            退出当前账号
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
