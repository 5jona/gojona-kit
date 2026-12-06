import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '../lib/cn.ts';
import { THEME_LIST } from '../theme/registry.ts';
import { useTheme } from '../theme/ThemeProvider.tsx';
import type { ColorMode, ThemeId } from '../theme/types.ts';

/**
 * Props for `<ThemeSwitcher>`.
 */
export interface ThemeSwitcherProps {
  compact?: boolean;
  className?: string;
  onThemeChange?: (themeId: ThemeId) => void;
  onColorModeChange?: (mode: ColorMode) => void;
  'data-testid'?: string;
}

/**
 * Interactive theme selector (`Frosted Glass` / `Modern SaaS Dark`) paired with
 * a tri-state color-scheme selector (`System` showing resolved scheme, `Light`, `Dark`).
 */
export function ThemeSwitcher({
  compact = false,
  className,
  onThemeChange,
  onColorModeChange,
  'data-testid': dataTestId,
}: ThemeSwitcherProps) {
  const { themeId, colorMode, systemScheme, setThemeId, setColorMode } = useTheme();

  const handleSelectTheme = (nextTheme: ThemeId) => {
    setThemeId(nextTheme);
    onThemeChange?.(nextTheme);
  };

  const handleSelectColorMode = (nextMode: ColorMode) => {
    setColorMode(nextMode);
    onColorModeChange?.(nextMode);
  };

  const colorOptions: Array<{ mode: ColorMode; label: string; icon: typeof Monitor }> = [
    {
      mode: 'system',
      label: compact ? '自动' : `跟随系统 (${systemScheme === 'dark' ? '深色' : '浅色'})`,
      icon: Monitor,
    },
    { mode: 'light', label: '浅色', icon: Sun },
    { mode: 'dark', label: '深色', icon: Moon },
  ];

  if (compact) {
    return (
      <div
        data-gk="theme-switcher"
        data-variant="compact"
        data-testid={dataTestId}
        className={cn('flex min-w-0 flex-col gap-2', className)}
      >
        <fieldset
          className="m-0 grid min-w-0 grid-cols-2 gap-1.5 border-0 p-0"
          aria-label="界面主题"
        >
          {THEME_LIST.map((item) => {
            const active = themeId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTheme(item.id)}
                aria-pressed={active}
                data-theme-option={item.id}
                data-state={active ? 'active' : 'inactive'}
                className={cn(
                  'gk-switcher-pill flex min-w-0 cursor-pointer items-center justify-between gap-1 rounded-[var(--radius-control)] px-2 py-1.5 text-left text-[11px] font-medium transition-[color,background-color,border-color,opacity,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                  active
                    ? 'gk-switcher-pill-active bg-[color-mix(in_oklab,var(--accent)_14%,var(--surface-pill-active))] text-[var(--text-primary)] ring-1 ring-inset ring-[color-mix(in_oklab,var(--accent)_50%,transparent)] shadow-xs'
                    : 'bg-[var(--surface-track)] text-[var(--text-secondary)] hover:bg-[color-mix(in_oklab,var(--surface-pill-active)_55%,transparent)] hover:text-[var(--text-primary)]',
                )}
              >
                <span className="truncate">{item.name}</span>
                {active ? (
                  <span className="inline-flex size-3.5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)]">
                    <Check className="size-2" />
                  </span>
                ) : null}
              </button>
            );
          })}
        </fieldset>

        <fieldset
          aria-label="明暗色彩模式"
          className="gk-switcher-group m-0 inline-flex w-full min-w-0 items-center gap-1 overflow-x-auto rounded-[var(--radius-control)] border-0 bg-[var(--surface-track)] p-1 [scrollbar-width:none]"
        >
          {colorOptions.map((opt) => {
            const Icon = opt.icon;
            const active = colorMode === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                aria-pressed={active}
                data-color-mode={opt.mode}
                data-state={active ? 'active' : 'inactive'}
                onClick={() => handleSelectColorMode(opt.mode)}
                className={cn(
                  'inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1 rounded-[calc(var(--radius-control)-3px)] px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-[color,background-color,border-color,opacity,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                  active
                    ? 'bg-[var(--surface-pill-active)] text-[var(--text-primary)] ring-1 ring-inset ring-[var(--border-hairline)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                <Icon className="size-3.5 shrink-0" />
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </fieldset>
      </div>
    );
  }

  return (
    <div
      data-gk="theme-switcher"
      data-variant="full"
      data-testid={dataTestId}
      className={cn('flex min-w-0 flex-col gap-3', className)}
    >
      <fieldset
        className="m-0 grid min-w-0 grid-cols-1 gap-2.5 border-0 p-0 sm:grid-cols-2"
        aria-label="界面主题"
      >
        {THEME_LIST.map((item) => {
          const active = themeId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTheme(item.id)}
              aria-pressed={active}
              data-theme-option={item.id}
              data-state={active ? 'active' : 'inactive'}
              className={cn(
                'flex min-w-0 cursor-pointer items-start justify-between gap-3 rounded-[var(--radius-card)] border p-3 text-left transition-[color,background-color,border-color,opacity,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                active
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-hairline)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)]',
              )}
            >
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {item.name}
                  </span>
                  {active ? (
                    <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)]">
                      <Check className="size-2.5" />
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs leading-snug text-[var(--text-secondary)]">
                  {item.tagline}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1 pt-0.5" aria-hidden="true">
                {item.previewSwatches.map((hex) => (
                  <span
                    key={hex}
                    className="size-3.5 rounded-full border border-[var(--border-hairline)] shadow-xs"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </button>
          );
        })}
      </fieldset>

      <fieldset
        aria-label="明暗色彩模式"
        className="m-0 inline-flex w-full min-w-0 items-center gap-1 overflow-x-auto rounded-[var(--radius-control)] border border-[var(--border-hairline)] bg-[var(--surface-track)] p-1 [scrollbar-width:none]"
      >
        {colorOptions.map((opt) => {
          const Icon = opt.icon;
          const active = colorMode === opt.mode;
          return (
            <button
              key={opt.mode}
              type="button"
              aria-pressed={active}
              data-color-mode={opt.mode}
              data-state={active ? 'active' : 'inactive'}
              onClick={() => handleSelectColorMode(opt.mode)}
              className={cn(
                'inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[calc(var(--radius-control)-3px)] px-2.5 py-1.5 text-xs font-medium transition-[color,background-color,border-color,opacity,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
                active
                  ? 'bg-[var(--surface-pill-active)] text-[var(--text-primary)] ring-1 ring-inset ring-[var(--border-hairline)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              )}
            >
              <Icon className="size-3.5 shrink-0" />
              <span className="truncate">{opt.label}</span>
            </button>
          );
        })}
      </fieldset>
    </div>
  );
}
