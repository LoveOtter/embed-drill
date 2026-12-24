import {
  BookOpenCheck,
  Cpu,
  Database,
  FileCheck2,
  Keyboard,
  Menu,
  Moon,
  RotateCcw,
  Settings,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useProgress } from '../hooks/useProgress';
import { useTheme } from '../hooks/useTheme';
import { ShortcutModal } from './ShortcutModal';

export function Layout({ children }: { children: ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const { dueCount, wrongCount } = useProgress();
  const location = useLocation();
  const [mobileMenu, setMobileMenu] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    setMobileMenu(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navItems = [
    { to: '/', label: '作战室', icon: Cpu, match: (p: string) => p === '/' },
    { to: '/bank', label: '全题库', icon: Database, match: (p: string) => p.startsWith('/bank') },
    { to: '/exam', label: '模拟考场', icon: Timer, match: (p: string) => p.startsWith('/exam') },
    {
      to: '/review',
      label: '错题复习',
      icon: RotateCcw,
      badge: dueCount > 0 ? dueCount : wrongCount > 0 ? wrongCount : undefined,
      badgeUrgent: dueCount > 0,
      match: (p: string) => p.startsWith('/review'),
    },
    { to: '/audit', label: '审核勘误', icon: FileCheck2, match: (p: string) => p.startsWith('/audit') },
    { to: '/settings', label: '同步设置', icon: Settings, match: (p: string) => p.startsWith('/settings') },
  ];

  return (
    <div className="bg-engineering-grid flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-[var(--border-silk)] bg-[var(--bg-surface)]/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)] transition-transform group-hover:scale-105">
              <BookOpenCheck className="h-4.5 w-4.5" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="font-mono-tech text-sm font-bold tracking-tight text-[var(--ink-primary)]">
                  EmbedDrill
                </span>
                <span className="silk-badge hidden rounded border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent)] sm:inline">
                  C17 · 315Q
                </span>
              </div>
              <div className="hidden text-[11px] text-[var(--ink-muted)] sm:block">
                嵌入式笔试真题实验室
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="主导航">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.match(location.pathname);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`font-mono-tech ml-0.5 rounded-full px-1.5 py-0.2 text-[11px] font-semibold ${
                        item.badgeUrgent
                          ? 'bg-[var(--danger)] text-white'
                          : 'bg-[var(--bg-elevated)] text-[var(--ink-secondary)] border border-[var(--border-silk)]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              className="hidden rounded-lg border border-[var(--border-silk)] bg-[var(--bg-elevated)] p-2 text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)] sm:inline-flex"
              title="键盘快捷键 (?)"
              aria-label="键盘快捷键"
            >
              <Keyboard className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-silk)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
              title={theme === 'light' ? '切换示波器暗色主题' : '切换工程丝印浅色主题'}
              aria-label="切换主题"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4 text-[var(--amber)]" />}
              <span className="hidden lg:inline">{theme === 'light' ? '示波器暗色' : '工程纸浅色'}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenu((m) => !m)}
              className="inline-flex rounded-lg border border-[var(--border-silk)] bg-[var(--bg-elevated)] p-2 text-[var(--ink-secondary)] md:hidden"
              aria-label="菜单"
            >
              {mobileMenu ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <nav className="border-t border-[var(--border-silk)] bg-[var(--bg-surface)] px-4 py-3 md:hidden">
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = item.match(location.pathname);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-sm font-medium ${
                      active
                        ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-silk)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.badge !== undefined && (
                      <span className="font-mono-tech rounded-full bg-[var(--danger)] px-1.5 text-[11px] text-white">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">{children}</main>

      <footer className="border-t border-[var(--border-silk)] bg-[var(--bg-surface)]/80 py-4 text-center text-xs text-[var(--ink-muted)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>EmbedDrill · 26 套真实公司嵌入式笔试真题（315 题全量审核精讲）</span>
          <span className="font-mono-tech">
            默认 C17 / 8-bit byte / 32-bit MCU · 按 <kbd className="rounded border border-[var(--border-silk)] px-1">?</kbd> 查看快捷键
          </span>
        </div>
      </footer>

      <ShortcutModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
