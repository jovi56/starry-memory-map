import { Compass, MessageSquare, User as UserIcon, Users } from 'lucide-react';
import type { TabKey } from '../types';

interface BottomNavBarProps {
  activeTab: TabKey;
  unreadMessages: number;
  pendingRequests: number;
  onChange: (tab: TabKey) => void;
}

export function BottomNavBar({
  activeTab,
  unreadMessages,
  pendingRequests,
  onChange,
}: BottomNavBarProps) {
  const items: { key: TabKey; label: string; icon: typeof Compass; badge?: number }[] = [
    { key: 'home', label: '主页', icon: Compass },
    { key: 'friends', label: '好友', icon: Users, badge: pendingRequests },
    { key: 'messages', label: '消息', icon: MessageSquare, badge: unreadMessages },
    { key: 'profile', label: '我的', icon: UserIcon },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-sky-300/15 bg-cosmos-950/92 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
      <div className="mx-auto grid h-[4.25rem] max-w-xl grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              onClick={() => onChange(item.key)}
              className={`relative flex flex-col items-center justify-center gap-1 transition ${
                active ? 'text-sky-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="relative">
                <Icon className={`h-6 w-6 ${active ? 'drop-shadow-[0_0_8px_rgba(56,189,248,0.85)]' : ''}`} />
                {Boolean(item.badge && item.badge > 0) && (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {item.badge! > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>
              <span className="text-xs font-semibold leading-none">{item.label}</span>
              {active && (
                <span className="absolute bottom-1 h-1 w-7 rounded-full bg-gradient-to-r from-sky-400 to-indigo-400" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
