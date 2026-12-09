import React, { useState } from 'react';
import {
  Copy,
  Globe,
  Lock,
  LogOut,
  Save,
  Shield,
  Sparkles,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import type { PrivacyLevel, User, UserStats } from '../types';

interface ProfileTabProps {
  user: User;
  stats: UserStats;
  onUserUpdated: (user: User) => void;
  onLogout: () => void;
  onToast: (msg: string) => void;
}

const PRIVACY_CARDS: { value: PrivacyLevel; title: string; desc: string; icon: React.ReactNode }[] = [
  {
    value: 'public',
    title: '对全部人开放',
    desc: '任何人搜索你的 UID 均可进入并浏览你的主世界',
    icon: <Globe className="h-4 w-4 text-sky-300" />,
  },
  {
    value: 'friends',
    title: '仅好友可见',
    desc: '只有互加好友才能访问你的主世界并留下足迹',
    icon: <Users className="h-4 w-4 text-amber-300" />,
  },
  {
    value: 'private',
    title: '仅自己可见',
    desc: '主世界完全私密，成为你的专属个人旅行日记',
    icon: <Lock className="h-4 w-4 text-rose-300" />,
  },
];

export function ProfileTab({
  user,
  stats,
  onUserUpdated,
  onLogout,
  onToast,
}: ProfileTabProps) {
  const [nickname, setNickname] = useState(user.nickname);
  const [bio, setBio] = useState(user.bio);
  const [privacy, setPrivacy] = useState<PrivacyLevel>(user.mainWorldPrivacy);
  const [saving, setSaving] = useState(false);

  // Optional password binding for 1-second quick-joined users (account is already their all-digit UID)
  const [upgradePass, setUpgradePass] = useState('');
  const [upgrading, setUpgrading] = useState(false);

  const handleUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (upgradePass.length < 6) {
      onToast('请输入至少 6 位登录密码');
      return;
    }
    setUpgrading(true);
    try {
      const res = await api.upgradeAccount({
        password: upgradePass,
      });
      setUpgradePass('');
      onUserUpdated(res.user);
      onToast(`已为数字账号 ${user.uid} 设置登录密码，随时可在其他设备登录 ✨`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '设置密码失败');
    } finally {
      setUpgrading(false);
    }
  };

  const handleCopyUid = () => {
    navigator.clipboard?.writeText(user.uid).catch(() => {});
    onToast(`已复制你的专属 UID：${user.uid}`);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updateProfile({
        nickname: nickname.trim(),
        bio: bio.trim(),
        mainWorldPrivacy: privacy,
      });
      onUserUpdated(res.user);
      onToast('个人资料与主世界隐私设置已保存 ✨');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col gap-4 overflow-y-auto px-4 pb-24 pt-6">
      {/* Profile Header Card */}
      <div className="glass-panel rounded-3xl p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-2xl text-xl font-bold text-white shadow-star"
              style={{ background: user.avatarColor }}
            >
              {user.nickname.slice(0, 1)}
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">{user.nickname}</h2>
              <div className="mt-1 flex items-center gap-2">
                <button
                  onClick={handleCopyUid}
                  className="flex items-center gap-1 rounded-full bg-sky-500/20 px-2.5 py-0.5 text-xs font-medium text-sky-200 ring-1 ring-sky-400/30 hover:bg-sky-500/35"
                >
                  数字账号 / UID: {user.uid}
                  <Copy className="h-3 w-3" />
                </button>
                {user.username !== user.uid && (
                  <span className="text-xs text-slate-400">@{user.username}</span>
                )}
              </div>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="flex items-center gap-1 rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-200 ring-1 ring-rose-400/25 hover:bg-rose-500/25"
          >
            <LogOut className="h-3.5 w-3.5" />
            退出
          </button>
        </div>

        {/* Stats */}
        <div className="mt-5 grid grid-cols-4 gap-2 rounded-2xl bg-cosmos-950/65 p-3 ring-1 ring-sky-300/10">
          <div className="text-center">
            <div className="text-lg font-bold text-amber-300">{stats.litCities}</div>
            <div className="text-[11px] text-slate-400">点亮城市</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-bold text-sky-300">{stats.visitedCount}</div>
            <div className="text-[11px] text-slate-400">已到访</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-bold text-indigo-300">{stats.customWorldCount}</div>
            <div className="text-[11px] text-slate-400">共建世界</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-bold text-emerald-300">{stats.friendCount}</div>
            <div className="text-[11px] text-slate-400">星旅好友</div>
          </div>
        </div>
      </div>

      {/* Quick-Joined Account Upgrade Card */}
      {user.isGuestQuick && (
        <form
          onSubmit={handleUpgrade}
          className="glass-panel space-y-3 rounded-3xl border border-amber-300/35 p-5"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
            <Sparkles className="h-4 w-4 text-amber-300" />
            补设登录密码（永久保留你的星空足迹）
          </div>
          <p className="text-xs text-slate-300">
            系统已为你分配专属全数字账号 <strong className="font-mono text-amber-200">{user.uid}</strong>
            ，设置登录密码后即可在任意手机/电脑使用该数字账号登录。
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              readOnly
              value={`数字账号：${user.uid}`}
              className="rounded-xl border border-sky-400/15 bg-cosmos-950/50 px-3 py-2 font-mono text-xs text-amber-200/90 outline-none"
            />
            <input
              type="password"
              value={upgradePass}
              onChange={(e) => setUpgradePass(e.target.value)}
              placeholder="设置至少 6 位登录密码"
              className="rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-2 text-xs text-white outline-none focus:border-amber-300/60"
            />
          </div>
          <button
            type="submit"
            disabled={upgrading}
            className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
          >
            {upgrading ? '保存中...' : '为数字账号设置密码'}
          </button>
        </form>
      )}

      {/* Main World Privacy & Profile Form */}
      <form onSubmit={handleSave} className="glass-panel space-y-4 rounded-3xl p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Shield className="h-4 w-4 text-sky-300" />
          主世界隐私开放程度（类似 QQ 空间）
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {PRIVACY_CARDS.map((card) => {
            const active = privacy === card.value;
            return (
              <button
                key={card.value}
                type="button"
                onClick={() => setPrivacy(card.value)}
                className={`flex flex-col items-start rounded-2xl border p-3 text-left transition ${
                  active
                    ? 'border-sky-300/60 bg-sky-500/20 shadow-star'
                    : 'border-sky-400/15 bg-cosmos-950/60 hover:border-sky-400/35'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  {card.icon}
                  {card.title}
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">{card.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 border-t border-sky-300/15 pt-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-slate-300">昵称</label>
            <input
              type="text"
              maxLength={24}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-2 text-sm text-white outline-none focus:border-sky-400/60"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">个性签名</label>
            <input
              type="text"
              maxLength={120}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-2 text-sm text-white outline-none focus:border-sky-400/60"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-500 py-2.5 text-sm font-semibold text-white shadow-star transition hover:brightness-110 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? '保存中...' : '保存个人与隐私设置'}
        </button>

        <div className="flex items-center gap-1.5 pt-1 text-[11px] text-slate-400">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          提示：可切换演示账号（100001 / 100002 / 100003，密码 123456）体验多用户共建与隐私权限隔离。
        </div>
      </form>
    </div>
  );
}
