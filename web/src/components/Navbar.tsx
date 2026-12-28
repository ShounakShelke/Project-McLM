import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  FileCode2,
  FlaskConical,
  Heart,
  Layers,
  Library,
  LogOut,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { AppMode, SessionRole, ThemeMode } from '../types';
import { formatDateTime } from '../utils/helpers';
import { McLMLogo } from './McLMLogo';
import { ThemeCycleButton } from './ui/ActionDialogs';
import {
  MagneticButton,
  OriginAwarePopover,
  ProgressActionButton,
  SPRING_SNAPPY,
  ToggleSquashButton,
} from './ui/MotionPrimitives';
import { FloatingDockItem, LiveStatusDot } from './ui/ObsidianPrimitives';

interface NavbarProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  role: SessionRole;
  syncing: boolean;
  lastSyncedAt: string | null;
  onSync: () => Promise<void> | void;
  onOpenBackup: () => void;
  onOpenCommand: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{
  mode: AppMode;
  label: string;
  shortLabel: string;
  shortcut: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { mode: 'research', label: 'Research', shortLabel: 'Research', shortcut: '1', icon: FlaskConical },
  { mode: 'studio', label: 'LM-Studio', shortLabel: 'Studio', shortcut: '2', icon: FileCode2 },
  { mode: 'library', label: 'Library', shortLabel: 'Library', shortcut: '3', icon: Library },
];

const V3_HIGHLIGHTS = [
  {
    title: '3-Theme System (Light / Dark / E-Ink)',
    detail: 'Instant cycle between General Light, Studio Dark, and matte E-Ink Paper mode.',
  },
  {
    title: '24-Reference Design System',
    detail: 'Liquid Glass, Border Beam, Shimmer CTAs, Tracing Beam, Velocity Tilt & Spotlight.',
  },
  {
    title: 'Signature Physics & Controls',
    detail: 'Toggle Squash, 800ms Hold-to-Confirm, Magnetic parallax, Origin-Aware Menus & Search Expand.',
  },
  {
    title: 'Keyboard-First ⌘K Palette',
    detail: 'Instant jump across Research, LM-Studio, Library, papers & live Supabase Sync.',
  },
  {
    title: 'Expanded Topbar & Skrewer Stats',
    detail: 'Roomier command taskbar with live workspace metrics organized inside The Skrewer.',
  },
];

export const Navbar: React.FC<NavbarProps> = ({
  mode,
  onModeChange,
  theme,
  onToggleTheme,
  role,
  syncing,
  lastSyncedAt,
  onSync,
  onOpenBackup,
  onOpenCommand,
  onSignOut,
}) => {
  const isAdmin = role === 'shounak';
  const [scrolled, setScrolled] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const versionTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      {/* Project McLM v3.0 — Larger Command Topbar */}
      <header
        style={{
          backgroundColor: scrolled ? 'var(--ink-chrome-bg)' : 'var(--ink-glass)',
        }}
        className={`sticky top-0 z-30 border-b backdrop-blur-2xl pt-[env(safe-area-inset-top)] transition-all duration-300 ${
          scrolled
            ? 'border-ink-border shadow-[0_14px_40px_rgba(0,0,0,0.22),inset_0_1px_0_var(--ink-border-specular)]'
            : 'border-ink-border shadow-[0_8px_28px_rgba(0,0,0,0.08),inset_0_1px_0_var(--ink-border-specular)]'
        }`}
      >
        {/* Top subtle accent hairline catchlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-ink-accent/45 to-transparent"
        />

        <div className="mx-auto flex w-full max-w-none items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-7 sm:py-3.5 lg:py-4">
          {/* LEFT: Larger Brand + Interactive v3.0 Release Pill + Role Chip */}
          <div className="flex min-w-0 items-center gap-3 sm:gap-3.5">
            <button
              type="button"
              onClick={() => onModeChange('research')}
              className="group flex shrink-0 items-center gap-3 rounded-xl p-0.5 transition hover:opacity-95"
              title="Project McLM — Home"
            >
              <McLMLogo
                variant="compact"
                className="shrink-0 scale-110 transition-transform duration-200 group-hover:scale-[1.15]"
              />
              <div className="hidden sm:flex flex-col items-start text-left leading-none">
                <span className="font-heading text-lg lg:text-xl font-bold tracking-tight text-ink-primary">
                  Project McLM
                </span>
                <span className="mt-1 hidden xl:inline-flex items-center gap-1 font-mono text-[10.5px] tracking-wide text-ink-secondary">
                  Made with{' '}
                  <Heart className="inline h-3 w-3 fill-ink-danger text-ink-danger align-middle" />{' '}
                  by Shounak Shelke
                </span>
              </div>
              <span className="sm:hidden font-heading text-base font-bold tracking-tight text-ink-primary">
                McLM
              </span>
            </button>

            <span aria-hidden="true" className="hidden md:block h-6 w-px bg-ink-border" />

            {/* Interactive v3.0 What's New Pill -> Origin-Aware Popover */}
            <div className="relative">
              <button
                ref={versionTriggerRef}
                type="button"
                onClick={() => setChangelogOpen((v) => !v)}
                aria-expanded={changelogOpen}
                aria-haspopup="menu"
                title="View what's new in Project McLM v3.0"
                className="ink-hover-slide inline-flex h-8 items-center gap-1.5 rounded-full border border-ink-accent/45 bg-ink-accent/12 px-3 font-mono text-[11px] font-semibold text-ink-accent transition hover:border-ink-accent/75 hover:bg-ink-accent/20"
              >
                <LiveStatusDot color={syncing ? 'warning' : 'success'} />
                <span>v3.0</span>
                <Sparkles className="hidden sm:inline h-3 w-3 opacity-85" />
              </button>

              <OriginAwarePopover
                open={changelogOpen}
                onClose={() => setChangelogOpen(false)}
                origin="top left"
                triggerRef={versionTriggerRef}
                className="absolute left-0 top-full mt-3 w-80 sm:w-[350px] rounded-2xl border border-ink-border p-4"
              >
                <div className="flex items-start justify-between gap-2 border-b border-ink-border pb-2.5">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Layers className="h-4 w-4 text-ink-accent" />
                      <span className="font-heading text-xs font-bold text-ink-primary">
                        Project McLM v3.0
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[10px] text-ink-tertiary">
                      Release highlights &amp; upgraded UI system
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setChangelogOpen(false)}
                    aria-label="Close release notes"
                    className="rounded-lg p-1 text-ink-secondary hover:bg-ink-base hover:text-ink-primary"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <ul className="mt-3 space-y-2">
                  {V3_HIGHLIGHTS.map((item) => (
                    <li
                      key={item.title}
                      className="flex items-start gap-2 rounded-xl border border-ink-border bg-ink-base/70 px-2.5 py-2"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-success" />
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-ink-primary leading-tight">
                          {item.title}
                        </div>
                        <div className="mt-0.5 text-[10.5px] leading-snug text-ink-secondary">
                          {item.detail}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 flex items-center justify-between border-t border-ink-border pt-2 font-mono text-[10px] text-ink-tertiary">
                  <span>Ref guide: design.md</span>
                  <span className="inline-flex items-center gap-1 text-ink-success">
                    <LiveStatusDot color="success" /> 100% Parity
                  </span>
                </div>
              </OriginAwarePopover>
            </div>

            {/* Compact Role Indicator */}
            <span
              className={`hidden lg:inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-mono text-[11px] font-semibold ${
                isAdmin
                  ? 'border-ink-accent/35 bg-ink-accent/10 text-ink-primary'
                  : 'border-ink-border bg-ink-base/80 text-ink-secondary'
              }`}
              title={isAdmin ? 'Authenticated Admin (Supabase RLS Read/Write)' : 'Read-Only Guest Session'}
            >
              {isAdmin ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5 text-ink-accent" /> Admin
                </>
              ) : (
                <>
                  <User className="h-3.5 w-3.5" /> Guest
                </>
              )}
            </span>
          </div>

          {/* CENTER: Larger Floating Mode Dock with Tap Pill Glide */}
          <nav
            aria-label="Workspace Mode"
            className="hidden sm:flex items-center ink-noise relative rounded-2xl border border-ink-border bg-ink-base/90 p-1.5 gap-1 shadow-inner"
          >
            {NAV_ITEMS.map(({ mode: itemMode, label, shortcut, icon: Icon }) => {
              const active = mode === itemMode;
              return (
                <ToggleSquashButton
                  key={itemMode}
                  onClick={() => onModeChange(itemMode)}
                  aria-current={active ? 'page' : undefined}
                  title={`${label} (⌘K → ${shortcut})`}
                  className={`group relative flex items-center gap-2 rounded-xl px-4 lg:px-5 py-2 text-xs sm:text-[13px] lg:text-sm font-semibold transition-colors ${
                    active ? 'text-ink-accent-contrast' : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="navbar-active-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-xl bg-ink-accent shadow-[0_0_22px_var(--ink-accent-glow)]"
                    />
                  )}
                  <Icon
                    className={`relative z-10 h-4 w-4 transition-transform duration-200 ${
                      active ? '' : 'group-hover:scale-110'
                    }`}
                  />
                  <span className="relative z-10 whitespace-nowrap">{label}</span>
                </ToggleSquashButton>
              );
            })}
          </nav>

          {/* RIGHT: Unified Larger Control Capsule + 3-Way Theme Cycle Button */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="flex shrink-0 items-center rounded-2xl border border-ink-border bg-ink-base/90 p-1.5 gap-0.5">
              <button
                type="button"
                onClick={onOpenCommand}
                aria-label="Open command palette"
                title="Command Palette (⌘K / Ctrl+K)"
                className="ink-hover-slide inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-ink-secondary transition hover:bg-ink-elevated hover:text-ink-primary"
              >
                <Search className="h-4 w-4 text-ink-accent" />
                <span className="hidden xl:inline">Command</span>
                <kbd className="ink-kbd hidden sm:inline-flex">⌘K</kbd>
              </button>

              <span aria-hidden="true" className="hidden sm:block h-5 w-px bg-ink-border" />

              <ProgressActionButton
                magnetic
                onAction={onSync}
                disabled={syncing}
                idleIcon={
                  <RefreshCw
                    className={`h-4 w-4 ${syncing ? 'animate-spin text-ink-accent' : 'text-ink-secondary'}`}
                  />
                }
                idleLabel={syncing ? 'Syncing' : 'Sync'}
                loadingLabel="Syncing"
                successLabel="Synced"
                title={
                  lastSyncedAt
                    ? `Sync with Supabase (Last synced: ${formatDateTime(lastSyncedAt)}${
                        isAdmin ? ' · Active auto-sync' : ''
                      })`
                    : 'Sync with Supabase'
                }
                className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl border border-transparent px-3 text-xs font-semibold text-ink-primary transition hover:bg-ink-elevated disabled:opacity-60"
              />

              {isAdmin && (
                <>
                  <span aria-hidden="true" className="hidden sm:block h-5 w-px bg-ink-border" />
                  <MagneticButton
                    type="button"
                    onClick={onOpenBackup}
                    title="Settings — The Skrewer"
                    aria-label="Settings"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-ink-accent transition hover:bg-ink-elevated"
                  >
                    <Settings className="h-4 w-4" />
                  </MagneticButton>
                </>
              )}

              <span aria-hidden="true" className="h-5 w-px bg-ink-border" />

              <ToggleSquashButton
                onClick={onSignOut}
                title="Sign out and switch profile"
                aria-label="Sign out"
                className="ink-hover-slide inline-flex h-9 w-9 sm:w-auto items-center justify-center gap-1.5 rounded-xl sm:px-3 text-xs font-semibold text-ink-secondary transition hover:bg-ink-danger/12 hover:text-ink-danger"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden md:inline">Sign Out</span>
              </ToggleSquashButton>
            </div>

            {/* Restored 3-Way Theme Cycle Button: Light (Sun) -> Dark (Moon) -> E-Ink (Snowflake) */}
            <ThemeCycleButton
              theme={theme}
              onToggle={onToggleTheme}
              showLabel={false}
              className="h-11 w-11 shrink-0"
            />
          </div>
        </div>

        {/* Live Bottom Sync Progress Beam */}
        {syncing && (
          <motion.div
            aria-hidden="true"
            initial={{ scaleX: 0, opacity: 0.6 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], repeat: Infinity, repeatType: 'reverse' }}
            className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-gradient-to-r from-transparent via-ink-accent to-ink-success shadow-[0_0_10px_var(--ink-accent-glow)]"
          />
        )}
      </header>

      {/* Larger Floating Dynamic Dock (Mobile Navigation) */}
      <nav
        aria-label="Mobile Navigation Dock"
        className="sm:hidden fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md"
      >
        <div
          style={{
            backgroundColor: 'var(--ink-popover-bg)',
            boxShadow: 'inset 0 1px 0 var(--ink-border-specular), var(--ink-popover-shadow)',
          }}
          className="ink-noise relative grid grid-cols-3 gap-1.5 rounded-2xl border border-ink-border p-1.5 backdrop-blur-2xl"
        >
          {NAV_ITEMS.map(({ mode: itemMode, shortLabel, icon: Icon }) => (
            <FloatingDockItem
              key={itemMode}
              active={mode === itemMode}
              label={shortLabel}
              icon={<Icon className="h-5 w-5" />}
              onClick={() => onModeChange(itemMode)}
              layoutId="mobile-dock-active-pill"
            />
          ))}
        </div>
      </nav>
    </>
  );
};
