import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  CheckCheck,
  Globe2,
  MessageCircle,
  Send,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  DmConversation,
  NotificationItem,
  PrivateMessage,
  User,
  WorldChannel,
  WorldChatMessage,
} from '../types';

interface MessagesTabProps {
  currentUser: User;
  initialDmPeer: User | null;
  realtimeTick: number;
  onJumpToWorld: (worldId: number, worldCode?: string) => void;
  onUnreadChanged: () => void;
  onToast: (msg: string) => void;
}

function parseWorldShareMessage(content: string): {
  worldId: number;
  code: string;
  name: string;
  note: string;
} | null {
  const m = /^\[WORLD_SHARE\|(\d+)\|([^|\]]+)\|([^\]]+)\](?:\n([\s\S]*))?$/.exec(content || '');
  if (!m) return null;
  return {
    worldId: Number(m[1]),
    code: m[2],
    name: m[3],
    note: (m[4] || '').trim(),
  };
}

function formatDmPreview(content: string): string {
  const parsed = parseWorldShareMessage(content);
  if (parsed) return `🗺️ 分享了世界「${parsed.name}」`;
  return content;
}

export function MessagesTab({
  currentUser,
  initialDmPeer,
  realtimeTick,
  onJumpToWorld,
  onUnreadChanged,
  onToast,
}: MessagesTabProps) {
  const [section, setSection] = useState<'world' | 'dm'>(initialDmPeer ? 'dm' : 'world');
  const [worldSubTab, setWorldSubTab] = useState<'chats' | 'activity'>('chats');

  const [channels, setChannels] = useState<WorldChannel[]>([]);
  const [activeChannel, setActiveChannel] = useState<WorldChannel | null>(null);
  const [worldMessages, setWorldMessages] = useState<WorldChatMessage[]>([]);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [conversations, setConversations] = useState<DmConversation[]>([]);
  const [activePeer, setActivePeer] = useState<User | null>(initialDmPeer);
  const [dmMessages, setDmMessages] = useState<PrivateMessage[]>([]);

  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialDmPeer) {
      setSection('dm');
      setActivePeer(initialDmPeer);
    }
  }, [initialDmPeer]);

  const loadOverview = async () => {
    try {
      const [chRes, notifRes, dmRes] = await Promise.all([
        api.getWorldChannels(),
        api.getNotifications(),
        api.getDmConversations(),
      ]);
      setChannels(chRes.channels);
      setNotifications(notifRes.notifications);
      setConversations(dmRes.conversations);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadOverview();
  }, [realtimeTick]);

  // Load active world chat messages
  useEffect(() => {
    if (!activeChannel) return;
    api
      .getWorldMessages(activeChannel.worldId)
      .then((res) => setWorldMessages(res.messages))
      .catch(() => {});
  }, [activeChannel, realtimeTick]);

  // Load active DM messages
  useEffect(() => {
    if (!activePeer) return;
    api
      .getDmMessages(activePeer.id)
      .then((res) => {
        setDmMessages(res.messages);
        onUnreadChanged();
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePeer, realtimeTick]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [worldMessages.length, dmMessages.length]);

  const handleSendWorldMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChannel || !inputText.trim()) return;
    setSending(true);
    try {
      const { message } = await api.sendWorldMessage(activeChannel.worldId, inputText.trim());
      setWorldMessages((prev) => [...prev, message]);
      setInputText('');
      loadOverview();
    } catch (err) {
      onToast(err instanceof Error ? err.message : '发送失败');
    } finally {
      setSending(false);
    }
  };

  const handleSendDm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeer || !inputText.trim()) return;
    setSending(true);
    try {
      const { message } = await api.sendDmMessage(activePeer.id, inputText.trim());
      setDmMessages((prev) => [...prev, message]);
      setInputText('');
      loadOverview();
    } catch (err) {
      onToast(err instanceof Error ? err.message : '发送失败');
    } finally {
      setSending(false);
    }
  };

  const handleMarkAllRead = async () => {
    await api.readAllNotifications();
    await loadOverview();
    onUnreadChanged();
    onToast('已全部标为已读');
  };

  // Active Chat Room View (World Group Chat OR 1v1 Private DM)
  if (section === 'world' && activeChannel) {
    return (
      <div className="relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col px-3 pb-20 pt-4">
        <div className="glass-panel flex flex-1 flex-col overflow-hidden rounded-3xl">
          <div className="flex items-center justify-between border-b border-sky-300/15 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setActiveChannel(null)}
                className="rounded-full p-1.5 text-slate-300 hover:bg-white/10"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div>
                <div className="text-sm font-semibold text-white">{activeChannel.name}</div>
                <div className="text-[11px] text-slate-400">
                  {activeChannel.type === 'custom'
                    ? `自定义世界群聊 · ID ${activeChannel.code} · ${activeChannel.memberCount}人`
                    : '主世界留言板'}
                </div>
              </div>
            </div>
            <button
              onClick={() => onJumpToWorld(activeChannel.worldId)}
              className="rounded-full bg-sky-500/20 px-3 py-1 text-xs text-sky-200 ring-1 ring-sky-400/30 hover:bg-sky-500/35"
            >
              进入地图
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {worldMessages.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                还没有世界消息，发一句约大家规划下一次旅行吧 ✨
              </div>
            ) : (
              worldMessages.map((m) => {
                const mine = m.sender.id === currentUser.id;
                return (
                  <div key={m.id} className={`flex gap-2.5 ${mine ? 'flex-row-reverse' : ''}`}>
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ background: m.sender.avatarColor }}
                    >
                      {m.sender.nickname.slice(0, 1)}
                    </div>
                    <div className={`max-w-[75%] ${mine ? 'items-end text-right' : ''}`}>
                      <div className="mb-0.5 text-[10px] text-slate-400">
                        {m.sender.nickname} · {m.createdAt.slice(5, 16)}
                      </div>
                      <div
                        className={`inline-block rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                          mine
                            ? 'bg-gradient-to-r from-sky-500/45 to-indigo-500/45 text-white ring-1 ring-sky-300/35'
                            : 'bg-cosmos-950/80 text-slate-100 ring-1 ring-sky-400/15'
                        }`}
                      >
                        {m.content}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={chatBottomRef} />
          </div>

          <form
            onSubmit={handleSendWorldMsg}
            className="flex items-center gap-2 border-t border-sky-300/15 p-3"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="在世界频道里商量旅行计划..."
              className="flex-1 rounded-full border border-sky-400/20 bg-cosmos-950/80 px-4 py-2 text-xs text-white outline-none focus:border-sky-400/60"
            />
            <button
              type="submit"
              disabled={sending || !inputText.trim()}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 text-white disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (section === 'dm' && activePeer) {
    return (
      <div className="relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col px-3 pb-20 pt-4">
        <div className="glass-panel flex flex-1 flex-col overflow-hidden rounded-3xl">
          <div className="flex items-center justify-between border-b border-sky-300/15 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setActivePeer(null)}
                className="rounded-full p-1.5 text-slate-300 hover:bg-white/10"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div
                className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ background: activePeer.avatarColor }}
              >
                {activePeer.nickname.slice(0, 1)}
              </div>
              <div>
                <div className="text-sm font-semibold text-white">{activePeer.nickname}</div>
                <div className="text-[11px] text-sky-300">UID {activePeer.uid}</div>
              </div>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {dmMessages.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                向 {activePeer.nickname} 打个招呼吧 ✨
              </div>
            ) : (
              dmMessages.map((m) => {
                const mine = m.senderId === currentUser.id;
                const sharedWorld = parseWorldShareMessage(m.content);
                return (
                  <div key={m.id} className={`flex gap-2.5 ${mine ? 'flex-row-reverse' : ''}`}>
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ background: m.sender.avatarColor }}
                    >
                      {m.sender.nickname.slice(0, 1)}
                    </div>
                    <div className={`max-w-[78%] ${mine ? 'text-right' : ''}`}>
                      <div className="mb-0.5 text-[10px] text-slate-400">{m.createdAt.slice(5, 16)}</div>
                      {sharedWorld ? (
                        <button
                          type="button"
                          onClick={() => onJumpToWorld(sharedWorld.worldId, sharedWorld.code)}
                          className="inline-block w-full max-w-[260px] rounded-2xl border border-amber-300/35 bg-gradient-to-br from-cosmos-800/95 to-cosmos-950/95 p-3 text-left shadow-lg transition hover:border-amber-300/65"
                        >
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-200">
                            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                            <span>自定义世界邀请卡</span>
                          </div>
                          <div className="mt-1 truncate text-sm font-bold text-white">
                            / {sharedWorld.name}
                          </div>
                          {sharedWorld.note && (
                            <div className="mt-1 line-clamp-2 text-[11px] text-slate-300">
                              {sharedWorld.note}
                            </div>
                          )}
                          <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-white/10 pt-2 text-[11px]">
                            <span className="shrink-0 font-mono text-sky-300">ID {sharedWorld.code}</span>
                            <span className="shrink-0 whitespace-nowrap rounded-full bg-sky-500/25 px-2.5 py-0.5 font-medium text-sky-100">
                              点击进入地图 →
                            </span>
                          </div>
                        </button>
                      ) : (
                        <div
                          className={`inline-block rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                            mine
                              ? 'bg-gradient-to-r from-sky-500/45 to-indigo-500/45 text-white ring-1 ring-sky-300/35'
                              : 'bg-cosmos-950/80 text-slate-100 ring-1 ring-sky-400/15'
                          }`}
                        >
                          {m.content}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={chatBottomRef} />
          </div>

          <form onSubmit={handleSendDm} className="flex items-center gap-2 border-t border-sky-300/15 p-3">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={`发私信给 ${activePeer.nickname}...`}
              className="flex-1 rounded-full border border-sky-400/20 bg-cosmos-950/80 px-4 py-2 text-xs text-white outline-none focus:border-sky-400/60"
            />
            <button
              type="submit"
              disabled={sending || !inputText.trim()}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 text-white disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Messages Main List View
  const unreadNotifCount = notifications.filter((n) => !n.isRead).length;
  const unreadDmCount = conversations.reduce((acc, c) => acc + c.unreadCount, 0);

  return (
    <div className="relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col overflow-y-auto px-4 pb-24 pt-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">消息中心</h2>
          <p className="mt-0.5 text-xs text-slate-400">主世界/自定义世界消息动态，与好友实时私信</p>
        </div>
        {section === 'world' && worldSubTab === 'activity' && unreadNotifCount > 0 && (
          <button
            onClick={handleMarkAllRead}
            className="flex items-center gap-1 rounded-full bg-sky-500/20 px-3 py-1.5 text-xs text-sky-200 hover:bg-sky-500/35"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            全部已读
          </button>
        )}
      </div>

      {/* Top Two-Segment Tabs: 世界消息 | 私信 */}
      <div className="glass-pill mb-4 grid grid-cols-2 rounded-2xl p-1">
        <button
          onClick={() => setSection('world')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold transition ${
            section === 'world'
              ? 'bg-sky-500/30 text-white ring-1 ring-sky-400/40'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Globe2 className="h-4 w-4 text-sky-300" />
          世界消息
          {unreadNotifCount > 0 && (
            <span className="rounded-full bg-rose-500 px-1.5 text-[10px] text-white">
              {unreadNotifCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setSection('dm')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold transition ${
            section === 'dm'
              ? 'bg-indigo-500/35 text-white ring-1 ring-indigo-400/40'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <MessageCircle className="h-4 w-4 text-indigo-300" />
          私信
          {unreadDmCount > 0 && (
            <span className="rounded-full bg-rose-500 px-1.5 text-[10px] text-white">
              {unreadDmCount}
            </span>
          )}
        </button>
      </div>

      {section === 'world' ? (
        <div className="glass-panel flex-1 rounded-3xl p-4">
          {/* Sub-tabs inside World Messages */}
          <div className="mb-3 flex items-center gap-2 border-b border-sky-300/15 pb-2.5 text-xs">
            <button
              onClick={() => setWorldSubTab('chats')}
              className={`flex items-center gap-1 rounded-full px-3 py-1 font-medium transition ${
                worldSubTab === 'chats'
                  ? 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/35'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              世界群聊 / 留言板
            </button>
            <button
              onClick={() => setWorldSubTab('activity')}
              className={`flex items-center gap-1 rounded-full px-3 py-1 font-medium transition ${
                worldSubTab === 'activity'
                  ? 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/35'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Bell className="h-3.5 w-3.5 text-sky-300" />
              世界动态提醒
              {unreadNotifCount > 0 && (
                <span className="ml-0.5 rounded-full bg-rose-500 px-1.5 text-[10px] text-white">
                  {unreadNotifCount}
                </span>
              )}
            </button>
          </div>

          {worldSubTab === 'chats' ? (
            <div className="space-y-2">
              {channels.map((ch) => (
                <button
                  key={ch.worldId}
                  onClick={() => setActiveChannel(ch)}
                  className="flex w-full items-center justify-between rounded-2xl bg-cosmos-950/60 p-3 text-left transition hover:bg-cosmos-800/70"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-sm font-bold text-white ${
                        ch.type === 'custom'
                          ? 'bg-gradient-to-br from-amber-400/40 to-indigo-500/50 ring-1 ring-amber-300/40'
                          : 'bg-gradient-to-br from-sky-400/40 to-blue-600/50 ring-1 ring-sky-300/40'
                      }`}
                    >
                      {ch.type === 'custom' ? '群' : '主'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-white">{ch.name}</span>
                        {ch.type === 'custom' && (
                          <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-[10px] text-amber-200">
                            ID {ch.code}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-slate-400">{ch.lastMessage}</div>
                    </div>
                  </div>
                  <span className="ml-2 shrink-0 text-[10px] text-slate-500">
                    {ch.lastTime?.slice(5, 16)}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {notifications.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">暂无世界动态提醒</div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`flex items-start justify-between gap-3 rounded-2xl p-3 ${
                      n.isRead
                        ? 'bg-cosmos-950/50'
                        : 'border border-sky-400/25 bg-sky-500/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white">{n.title}</div>
                      {n.body && <div className="mt-1 text-[11px] text-slate-300">{n.body}</div>}
                      <div className="mt-1 text-[10px] text-slate-500">{n.createdAt}</div>
                    </div>
                    {n.worldId && (
                      <button
                        onClick={() => onJumpToWorld(n.worldId!)}
                        className="shrink-0 rounded-full bg-sky-500/20 px-2.5 py-1 text-[11px] text-sky-200 hover:bg-sky-500/35"
                      >
                        去查看
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="glass-panel flex-1 rounded-3xl p-4">
          {conversations.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              先去「好友」页添加好友，就能开始私信聊天啦 ✨
            </div>
          ) : (
            <div className="space-y-2">
              {conversations.map((c) => (
                <button
                  key={c.peer.id}
                  onClick={() => setActivePeer(c.peer)}
                  className="flex w-full items-center justify-between rounded-2xl bg-cosmos-950/60 p-3 text-left transition hover:bg-cosmos-800/70"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                      style={{ background: c.peer.avatarColor }}
                    >
                      {c.peer.nickname.slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-white">
                          {c.peer.nickname}
                        </span>
                        <span className="text-[10px] text-sky-300">UID {c.peer.uid}</span>
                      </div>
                      <div className="mt-0.5 truncate text-xs text-slate-400">
                        {formatDmPreview(c.lastMessage)}
                      </div>
                    </div>
                  </div>
                  <div className="ml-2 flex flex-col items-end gap-1">
                    <span className="text-[10px] text-slate-500">{c.lastTime?.slice(5, 16)}</span>
                    {c.unreadCount > 0 && (
                      <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {c.unreadCount}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
