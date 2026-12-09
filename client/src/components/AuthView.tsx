import React, { useState } from 'react';
import { Sparkles, UserPlus, LogIn, ShieldCheck, Copy, Check, Hash, ArrowRight } from 'lucide-react';
import { api, setToken } from '../api/client';
import type { User } from '../types';

interface AuthViewProps {
  onSuccess: (user: User) => void;
}

const DEMO_ACCOUNTS = [
  { account: '100001', label: '星河漫游者', uid: '100001', desc: '主世界公开 · 2个共建世界' },
  { account: '100002', label: '林溪', uid: '100002', desc: '主世界好友可见 · 古镇世界主理人' },
  { account: '100003', label: '陈宇', uid: '100003', desc: '摄影师 · 404毕业之旅成员' },
];

export function AuthView({ onSuccess }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [account, setAccount] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [registeredUser, setRegisteredUser] = useState<User | null>(null);
  const [copiedAccount, setCopiedAccount] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'register') {
      if (password.length < 6) {
        setError('密码长度至少为 6 位');
        return;
      }
      if (password !== confirmPassword) {
        setError('两次输入的密码不一致，请重新确认');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.login({ account, password });
        setToken(res.token);
        onSuccess(res.user);
      } else {
        const res = await api.register({
          password,
          nickname: nickname.trim() || undefined,
        });
        setToken(res.token);
        setRegisteredUser(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyAccount = () => {
    if (!registeredUser) return;
    navigator.clipboard?.writeText(registeredUser.uid).catch(() => {});
    setCopiedAccount(true);
    window.setTimeout(() => setCopiedAccount(false), 2000);
  };

  const quickLogin = async (demoAccount: string) => {
    setError('');
    setLoading(true);
    try {
      const res = await api.login({ account: demoAccount, password: '123456' });
      setToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : '演示登录失败');
    } finally {
      setLoading(false);
    }
  };

  if (registeredUser) {
    return (
      <div className="relative z-10 flex h-full w-full items-center justify-center overflow-y-auto p-4">
        <div className="glass-panel w-full max-w-md rounded-3xl p-6 text-center sm:p-8">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400/30 via-sky-500/30 to-indigo-500/30 ring-1 ring-amber-300/50 shadow-gold">
            <Sparkles className="h-7 w-7 text-amber-300" />
          </div>
          <h2 className="text-xl font-bold text-white">注册成功 · 欢迎加入星屿 ✨</h2>
          <p className="mt-1.5 text-xs text-slate-300">
            系统已为你分配专属全数字账号（同时作为你的唯一 UID）
          </p>

          <div className="mt-5 rounded-2xl border border-amber-300/40 bg-cosmos-950/85 p-5 shadow-inner">
            <div className="text-[11px] uppercase tracking-widest text-sky-300/90">
              你的专属数字账号
            </div>
            <div className="mt-2 font-mono text-4xl font-extrabold tracking-[0.18em] text-amber-300">
              {registeredUser.uid}
            </div>
            <div className="mt-2 text-xs text-slate-400">
              昵称：<span className="text-slate-200">{registeredUser.nickname}</span>
            </div>
            <button
              type="button"
              onClick={handleCopyAccount}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-sky-300/35 bg-sky-500/20 px-4 py-1.5 text-xs font-medium text-sky-100 transition hover:bg-sky-500/35"
            >
              {copiedAccount ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                  已复制数字账号
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  一键复制账号
                </>
              )}
            </button>
          </div>

          <p className="mt-4 rounded-xl bg-sky-500/10 px-3 py-2 text-[11px] leading-relaxed text-sky-200/90 ring-1 ring-sky-400/20">
            请记住此全数字账号，后续可直接使用「{registeredUser.uid} + 密码」登录，也可发给好友搜索添加你。
          </p>

          <button
            type="button"
            onClick={() => onSuccess(registeredUser)}
            className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 via-sky-500 to-indigo-500 py-3 text-sm font-semibold text-white shadow-star transition hover:brightness-110"
          >
            我已记住，进入星空世界
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-10 flex h-full w-full items-center justify-center overflow-y-auto p-4">
      <div className="glass-panel w-full max-w-md rounded-3xl p-6 sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400/30 via-indigo-500/30 to-amber-300/20 ring-1 ring-sky-300/40 shadow-star">
            <Sparkles className="h-7 w-7 text-amber-300" />
          </div>
          <h1 className="bg-gradient-to-r from-sky-200 via-white to-amber-200 bg-clip-text text-2xl font-bold tracking-wide text-transparent">
            星屿记忆地图
          </h1>
          <p className="mt-1.5 text-xs text-slate-300/85">
            多世界隔离 · 星空点亮足迹 · 与好友共建专属全球旅行记忆
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="mb-5 grid grid-cols-2 rounded-2xl bg-cosmos-950/70 p-1 ring-1 ring-sky-400/15">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-medium transition ${
              mode === 'login'
                ? 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LogIn className="h-4 w-4" />
            数字账号登录
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-medium transition ${
              mode === 'register'
                ? 'bg-indigo-500/30 text-indigo-100 ring-1 ring-indigo-400/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <UserPlus className="h-4 w-4" />
            注册领数字账号
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'login' ? (
            <div>
              <label className="mb-1 block text-xs text-slate-300">数字账号 / UID</label>
              <input
                type="text"
                required
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                placeholder="输入系统分配的数字账号（如 100001）"
                className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/75 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/20"
              />
            </div>
          ) : (
            <>
              <div className="flex items-start gap-2 rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-3 py-2.5 text-xs leading-relaxed text-indigo-100">
                <Hash className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <span>
                  注册<strong>无需填写账号</strong>，提交后系统将自动为你分配一个专属<strong>全数字账号</strong>（同时作为唯一 UID），可直接用于登录和加好友。
                </span>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">昵称（选填）</label>
                <input
                  type="text"
                  maxLength={24}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="大家看到的星屿昵称（留空将自动生成）"
                  className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/75 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/20"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              {mode === 'login' ? '密码' : '设置登录密码'}
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="请输入至少 6 位密码"
              className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/75 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/20"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-xs text-slate-300">确认密码</label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="请再次输入密码"
                className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/75 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/20"
              />
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 py-2.5 text-sm font-semibold text-white shadow-star transition hover:brightness-110 disabled:opacity-50"
          >
            {loading
              ? '正在连接星图...'
              : mode === 'login'
                ? '进入星空世界'
                : '立即注册并领取全数字账号'}
          </button>
        </form>

        {/* Demo Quick Login */}
        <div className="mt-6 border-t border-sky-300/15 pt-4">
          <div className="mb-2.5 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
              一键体验内置演示账号（密码均为 123456）
            </span>
          </div>
          <div className="space-y-2">
            {DEMO_ACCOUNTS.map((d) => (
              <button
                key={d.uid}
                type="button"
                disabled={loading}
                onClick={() => quickLogin(d.account)}
                className="flex w-full items-center justify-between rounded-xl border border-sky-400/15 bg-cosmos-900/65 px-3 py-2 text-left transition hover:border-sky-400/45 hover:bg-cosmos-800/75"
              >
                <div>
                  <div className="text-xs font-medium text-sky-100">
                    {d.label}{' '}
                    <span className="ml-1 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] text-sky-300">
                      UID {d.uid}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{d.desc}</div>
                </div>
                <span className="text-xs font-medium text-sky-300">进入 →</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
