import React, { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  EyeOff,
  Globe,
  Lock,
  LogOut,
  Save,
  Search,
  Shield,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import type { MainWorldPrivacy, PrivacyBlockFriendItem, User, UserStats } from '../types';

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

export function ProfileTab({
  user,
  stats,
  onUserUpdated,
  onLogout,
  onToast,
}: ProfileTabProps) {
  const [nickname, setNickname] = useState(user.nickname);
  const [bio, setBio] = useState(user.bio);
  const [privacy, setPrivacy] = useState<MainWorldPrivacy>(user.mainWorldPrivacy);
  const [saving, setSaving] = useState(false);

  // Per-friend main world blocklist ("不让 TA 进入我的主世界")
  const [privacyFriends, setPrivacyFriends] = useState<PrivacyBlockFriendItem[]>([]);
  const [loadingBlocks, setLoadingBlocks] = useState(true);
  const [togglingUserId, setTogglingUserId] = useState<number | null>(null);
  const [blockSearch, setBlockSearch] = useState('');

  useEffect(() => {
    setNickname(user.nickname);
    setBio(user.bio);
    setPrivacy(user.mainWorldPrivacy);
  }, [user.nickname, user.bio, user.mainWorldPrivacy]);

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
          主世界隐私开放程度（类似朋友圈 / QQ 空间）
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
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

      {/* Per-Friend Privacy Blocklist Card */}
      <div className="glass-panel space-y-3 rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <EyeOff className="h-4 w-4 text-rose-300" />
              不让谁进入我的主世界（部分好友权限）
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              类似朋友圈「不让他看」：被选中的好友无法进入你的主世界，优先级高于上方主世界开放程度（也可在好友主页单独开关）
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
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ background: f.avatarColor }}
                    >
                      {f.nickname.slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-white">{f.nickname}</span>
                        <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-300">
                          UID {f.uid}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        共同好友 {f.mutualFriendCount} 位 · {blocked ? '已禁止进入我的主世界' : '遵循主世界默认隐私'}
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
  );
}
