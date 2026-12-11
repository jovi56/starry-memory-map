import { Check, Moon, Palette, Sun, X } from 'lucide-react';
import { THEME_OPTIONS, useAppTheme, type ThemeKey, type ThemeOption } from '../utils/theme';

interface ThemeSwitcherProps {
  variant?: 'grid' | 'popover';
  onSelect?: (option: ThemeOption) => void;
  onClose?: () => void;
}

export function ThemeSwitcher({
  variant = 'grid',
  onSelect,
  onClose,
}: ThemeSwitcherProps) {
  const { themeKey, setTheme } = useAppTheme();

  const handlePick = (opt: ThemeOption) => {
    setTheme(opt.key);
    onSelect?.(opt);
  };

  if (variant === 'popover') {
    return (
      <div className="glass-panel w-60 rounded-2xl p-2.5 text-xs shadow-2xl">
        <div className="mb-2 flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5 font-semibold text-white">
            <Palette className="h-3.5 w-3.5 text-sky-300" />
            切换地图与界面风格
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭风格菜单"
              className="rounded-full p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          {THEME_OPTIONS.map((opt) => {
            const active = themeKey === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => handlePick(opt)}
                data-theme-option={opt.key}
                className={`celestial-transition flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left ${
                  active
                    ? 'border-sky-300/65 bg-sky-500/20 shadow-star'
                    : 'border-white/10 bg-cosmos-950/55 hover:border-sky-300/35 hover:bg-white/[0.06]'
                }`}
              >
                {/* Mini Theme Swatch */}
                <span
                  className="relative flex h-9 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-black/15 shadow-inner"
                  style={{ background: opt.preview.bg }}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full shadow"
                    style={{ background: opt.preview.accent }}
                  />
                  <span
                    className="ml-1 h-2 w-2 rounded-full"
                    style={{ background: opt.preview.accent2 }}
                  />
                  <span
                    className="absolute bottom-0.5 right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-black/35 text-[9px] text-white"
                    title={opt.mode === 'light' ? '日间浅色' : '氛围暗色'}
                  >
                    {opt.mode === 'light' ? (
                      <Sun className="h-2.5 w-2.5 text-amber-200" />
                    ) : (
                      <Moon className="h-2.5 w-2.5 text-sky-200" />
                    )}
                  </span>
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-semibold text-white">{opt.label}</span>
                    <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] text-slate-300">
                      {opt.mode === 'light' ? '浅色' : '暗色'}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[10px] text-slate-400">
                    {opt.mapStyleLabel} · {opt.tag}
                  </div>
                </div>

                {active && (
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-500 text-white">
                    <Check className="h-3 w-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-2">
      {THEME_OPTIONS.map((opt) => {
        const active = themeKey === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => handlePick(opt)}
            data-theme-option={opt.key}
            className={`celestial-transition flex items-center gap-3 rounded-2xl border p-2.5 text-left ${
              active
                ? 'border-sky-300/70 bg-sky-500/20 shadow-star'
                : 'border-white/10 bg-cosmos-950/60 hover:border-sky-300/35'
            }`}
          >
            {/* Visual Mini Preview Card */}
            <div
              className="relative flex h-12 w-16 shrink-0 flex-col justify-between overflow-hidden rounded-xl border border-black/15 p-1.5 shadow-inner"
              style={{ background: opt.preview.bg }}
            >
              <div className="flex items-center justify-between">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: opt.preview.accent }}
                />
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: opt.preview.accent2 }}
                />
              </div>
              <div
                className="h-3.5 w-full rounded-md border border-white/15"
                style={{ background: opt.preview.surface }}
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-white">{opt.label}</span>
                <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-300">
                  {opt.tag}
                </span>
              </div>
              <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">{opt.desc}</p>
            </div>

            <div
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                active
                  ? 'border-sky-400 bg-sky-500 text-white'
                  : 'border-white/20 bg-transparent text-transparent'
              }`}
            >
              <Check className="h-3 w-3" />
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function getThemeToastMessage(key: ThemeKey): string {
  const opt = THEME_OPTIONS.find((t) => t.key === key);
  if (!opt) return '主题风格已更新 ✨';
  return `已切换至「${opt.label}」风格（${opt.mapStyleLabel}）✨`;
}
