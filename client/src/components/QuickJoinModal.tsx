import React, { useState } from 'react';
import { Dices, LogIn, Sparkles, X } from 'lucide-react';
import { api, setToken } from '../api/client';
import { AVATAR_GRADIENTS, RANDOM_STAR_NICKNAMES } from '../data/viralTemplates';
import type { User } from '../types';

interface QuickJoinModalProps {
  worldName?: string;
  actionHint?: string;
  onClose: () => void;
  onSuccess: (user: User) => void;
  onSwitchToFullLogin: () => void;
}

export function QuickJoinModal({
  worldName,
  actionHint,
  onClose,
  onSuccess,
  onSwitchToFullLogin,
}: QuickJoinModalProps) {
  const [nickname, setNickname] = useState(
    () => RANDOM_STAR_NICKNAMES[Math.floor(Math.random() * RANDOM_STAR_NICKNAMES.length)]
  );
  const [avatarColor, setAvatarColor] = useState(AVATAR_GRADIENTS[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRandomNick = () => {
    const next = RANDOM_STAR_NICKNAMES[Math.floor(Math.random() * RANDOM_STAR_NICKNAMES.length)];
    setNickname(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nickname.trim();
    if (!clean) {
      setError('请先起一个星空昵称');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.quickJoin({ nickname: clean, avatarColor });
      setToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加入失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="glass-panel relative w-full max-w-sm rounded-3xl p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-xs font-medium text-amber-200">
          <Sparkles className="h-4 w-4 text-amber-300" />
          免密码 · 1 秒生成你的星空身份
        </div>

        <h3 className="mt-2 text-lg font-bold text-white">
          {worldName ? `加入「${worldName}」` : '加入星屿记忆地图'}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-300">
          {actionHint || '取个昵称即可立即回应、点亮「我也去过」或一起共建地图，自动分配专属 6 位 UID。'}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Avatar Preview + Color Picker */}
          <div className="flex items-center gap-3">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-lg font-bold text-white shadow-star"
              style={{ background: avatarColor }}
            >
              {(nickname.trim() || '星').slice(0, 1)}
            </div>
            <div className="flex flex-wrap gap-2">
              {AVATAR_GRADIENTS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setAvatarColor(g)}
                  className={`h-6 w-6 rounded-full transition ${
                    avatarColor === g ? 'scale-110 ring-2 ring-white' : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ background: g }}
                  title="选择星空头像色"
                />
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs text-slate-300">你的星空昵称</label>
              <button
                type="button"
                onClick={handleRandomNick}
                className="flex items-center gap-1 text-[11px] text-sky-300 hover:text-sky-200"
              >
                <Dices className="h-3.5 w-3.5" />
                换一个灵感昵称
              </button>
            </div>
            <input
              type="text"
              maxLength={20}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="输入你的昵称（朋友圈好友一眼认出你）"
              className="w-full rounded-xl border border-sky-400/25 bg-cosmos-950/85 px-3.5 py-2.5 text-sm text-white outline-none focus:border-sky-400/65"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-rose-500/15 px-3 py-2 text-xs text-rose-200 ring-1 ring-rose-400/30">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-sky-500 to-indigo-500 py-3 text-sm font-semibold text-white shadow-star transition hover:brightness-110 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {loading ? '正在签发专属 UID...' : '1 秒加入，立即互动'}
          </button>
        </form>

        <div className="mt-4 border-t border-sky-300/15 pt-3 text-center">
          <button
            type="button"
            onClick={onSwitchToFullLogin}
            className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-sky-200"
          >
            <LogIn className="h-3.5 w-3.5" />
            已有星屿账号/UID？点此登录
          </button>
        </div>
      </div>
    </div>
  );
}
