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
import type { AppMode, SessionRole } from '../types';
import { formatDateTime } from '../utils/helpers';
import { McLMLogo } from './McLMLogo';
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
    title: 'Single Obsidian Ink Theme',
    detail: 'Removed dual/light toggles for one high-contrast #06070A / #638CFF palette.',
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
    title: 'Verified Parity & Docs',
    detail: 'Living design.md manual + Playwright E2E checks across Desktop, Laptop, Tablet & Mobile.',
  },
];

export const Navbar: React.FC<NavbarProps> = ({
  mode,
  onModeChange,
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
      {/* Obsidian Ink v3.0 — HorizonX + Cult-UI Command Topbar */}
      <header
        className={`sticky top-0 z-30 pt-[env(safe-area-inset-top)] transition-all duration-300 ${
          scrolled
            ? 'bg-[#06070A]/82 backdrop-blur-2xl border-b border-white/[0.11] shadow-[0_14px_40px_rgba(0,0,0,0.62),inset_0_1px_0_rgba(255,255,255,0.14)]'
            : 'mclm-liquid-glass border-b border-white/[0.06]'
        }`}
      >
        {/* Top subtle cobalt hairline catchlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-ink-accent/45 to-transparent"
        />

        <div className="mx-auto flex w-full max-w-none items-center justify-between gap-2.5 px-3 py-2 sm:px-5 lg:px-6 sm:py-2.5">
          {/* LEFT: Compact Brand + Interactive v3.0 Release Pill + Role Chip */}
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => onModeChange('research')}
              className="group flex shrink-0 items-center gap-2.5 rounded-xl p-0.5 transition hover:opacity-95"
              title="Project McLM — Home"
            >
              <McLMLogo variant="compact" className="shrink-0 transition-transform duration-200 group-hover:scale-105" />
              <div className="hidden sm:flex flex-col items-start text-left leading-none">
                <span className="font-heading text-[15px] lg:text-[17px] font-bold tracking-tight text-ink-primary">
                  Project McLM
                </span>
                <span className="mt-1 hidden xl:inline-flex items-center gap-1 font-mono text-[9.5px] tracking-wide text-ink-tertiary">
                  <span>Obsidian Ink</span>
                  <span>·</span>
                  <span>
                    <Heart className="inline h-2.5 w-2.5 fill-ink-danger text-ink-danger align-middle" /> Shounak Shelke
                  </span>
                </span>
              </div>
              <span className="sm:hidden font-heading text-sm font-bold tracking-tight text-ink-primary">
                McLM
              </span>
            </button>

            <span aria-hidden="true" className="hidden md:block h-5 w-px bg-white/[0.08]" />

            {/* Interactive v3.0 What's New Pill -> Origin-Aware Popover */}
            <div className="relative">
              <button
                ref={versionTriggerRef}
                type="button"
                onClick={() => setChangelogOpen((v) => !v)}
                aria-expanded={changelogOpen}
                aria-haspopup="menu"
                title="View what's new in Project McLM v3.0"
                className="ink-hover-slide inline-flex h-7 items-center gap-1.5 rounded-full border border-ink-accent/40 bg-ink-accent/12 px-2.5 font-mono text-[10.5px] font-semibold text-ink-accent transition hover:border-ink-accent/70 hover:bg-ink-accent/20 shadow-[0_0_16px_rgba(99,140,255,0.14)]"
              >
                <LiveStatusDot color={syncing ? 'warning' : 'success'} />
                <span>v3.0</span>
                <Sparkles className="hidden sm:inline h-2.5 w-2.5 opacity-85" />
              </button>

              <OriginAwarePopover
                open={changelogOpen}
                onClose={() => setChangelogOpen(false)}
                origin="top left"
                triggerRef={versionTriggerRef}
                className="absolute left-0 top-full mt-2.5 w-80 sm:w-[340px] rounded-2xl border border-white/15 bg-[#0B0D13]/95 p-3.5 backdrop-blur-2xl shadow-[0_28px_72px_rgba(0,0,0,0.82),inset_0_1px_0_rgba(255,255,255,0.16)]"
              >
                <div className="flex items-start justify-between gap-2 border-b border-white/[0.07] pb-2.5">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 text-ink-accent" />
                      <span className="font-heading text-xs font-bold text-ink-primary">
                        Project McLM v3.0 · Obsidian Ink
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
                    className="rounded-lg p-1 text-ink-secondary hover:bg-white/[0.06] hover:text-ink-primary"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <ul className="mt-2.5 space-y-2">
                  {V3_HIGHLIGHTS.map((item) => (
                    <li key={item.title} className="flex items-start gap-2 rounded-xl border border-white/[0.05] bg-white/[0.02] px-2.5 py-2">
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

                <div className="mt-2.5 flex items-center justify-between border-t border-white/[0.07] pt-2 font-mono text-[10px] text-ink-tertiary">
                  <span>Ref guide: design.md</span>
                  <span className="inline-flex items-center gap-1 text-ink-success">
                    <LiveStatusDot color="success" /> 100% Parity
                  </span>
                </div>
              </OriginAwarePopover>
            </div>

            {/* Compact Role Indicator */}
            <span
              className={`hidden lg:inline-flex h-7 items-center gap-1 rounded-full border px-2.5 font-mono text-[10px] font-semibold ${
                isAdmin
                  ? 'border-white/12 bg-white/[0.04] text-ink-primary'
                  : 'border-white/[0.08] bg-white/[0.02] text-ink-secondary'
              }`}
              title={isAdmin ? 'Authenticated Admin (Supabase RLS Read/Write)' : 'Read-Only Guest Session'}
            >
              {isAdmin ? (
                <>
                  <ShieldCheck className="h-3 w-3 text-ink-accent" /> Admin
                </>
              ) : (
                <>
                  <User className="h-3 w-3" /> Guest
                </>
              )}
            </span>
          </div>

          {/* CENTER: Unified Floating Glass Mode Dock with Tap Pill Glide */}
          <nav
            aria-label="Workspace Mode"
            className="hidden sm:flex items-center ink-noise relative rounded-2xl border border-white/[0.09] bg-[#0B0D13]/85 p-1 gap-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_6px_22px_rgba(0,0,0,0.38)]"
          >
            {NAV_ITEMS.map(({ mode: itemMode, label, shortcut, icon: Icon }) => {
              const active = mode === itemMode;
              return (
                <ToggleSquashButton
                  key={itemMode}
                  onClick={() => onModeChange(itemMode)}
                  aria-current={active ? 'page' : undefined}
                  title={`${label} (⌘K → ${shortcut})`}
                  className={`group relative flex items-center gap-1.5 lg:gap-2 rounded-xl px-3 lg:px-4 py-1.5 text-xs lg:text-[13px] font-semibold transition-colors ${
                    active ? 'text-ink-void' : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="navbar-active-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-xl bg-gradient-to-b from-[#7498FF] to-[#5882F5] shadow-[0_0_24px_rgba(99,140,255,0.42),inset_0_1px_0_rgba(255,255,255,0.35)]"
                    />
                  )}
                  <Icon className={`relative z-10 h-3.5 w-3.5 lg:h-4 lg:w-4 transition-transform duration-200 ${active ? '' : 'group-hover:scale-110'}`} />
                  <span className="relative z-10 whitespace-nowrap">{label}</span>
                </ToggleSquashButton>
              );
            })}
          </nav>

          {/* RIGHT: Unified Glass Control Capsule (Linear / Raycast style) */}
          <div className="flex shrink-0 items-center rounded-2xl border border-white/[0.09] bg-[#0B0D13]/85 p-1 gap-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
            <button
              type="button"
              onClick={onOpenCommand}
              aria-label="Open command palette"
              title="Command Palette (⌘K / Ctrl+K)"
              className="ink-hover-slide inline-flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-ink-secondary transition hover:bg-white/[0.06] hover:text-ink-primary"
            >
              <Search className="h-3.5 w-3.5 text-ink-accent" />
              <span className="hidden xl:inline">Command</span>
              <kbd className="ink-kbd hidden sm:inline-flex">⌘K</kbd>
            </button>

            <span aria-hidden="true" className="hidden sm:block h-4 w-px bg-white/[0.08]" />

            <ProgressActionButton
              magnetic
              onAction={onSync}
              disabled={syncing}
              idleIcon={<RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin text-ink-accent' : 'text-ink-secondary'}`} />}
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
              className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-xl border border-transparent px-2.5 text-xs font-semibold text-ink-primary transition hover:bg-white/[0.06] disabled:opacity-60"
            />

            {isAdmin && (
              <>
                <span aria-hidden="true" className="hidden sm:block h-4 w-px bg-white/[0.08]" />
                <MagneticButton
                  type="button"
                  onClick={onOpenBackup}
                  title="Settings — The Skrewer"
                  aria-label="Settings"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-ink-accent transition hover:bg-white/[0.06]"
                >
                  <Settings className="h-3.5 w-3.5" />
                </MagneticButton>
              </>
            )}

            <span aria-hidden="true" className="h-4 w-px bg-white/[0.08]" />

            <ToggleSquashButton
              onClick={onSignOut}
              title="Sign out and switch profile"
              aria-label="Sign out"
              className="ink-hover-slide inline-flex h-8 w-8 sm:w-auto items-center justify-center gap-1.5 rounded-xl sm:px-2.5 text-xs font-semibold text-ink-secondary transition hover:bg-ink-danger/12 hover:text-ink-danger"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Sign Out</span>
            </ToggleSquashButton>
          </div>
        </div>

        {/* Live Bottom Sync Progress Beam */}
        {syncing && (
          <motion.div
            aria-hidden="true"
            initial={{ scaleX: 0, opacity: 0.6 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], repeat: Infinity, repeatType: 'reverse' }}
            className="absolute inset-x-0 bottom-0 h-[1.5px] origin-left bg-gradient-to-r from-transparent via-ink-accent to-ink-success shadow-[0_0_10px_rgba(99,140,255,0.85)]"
          />
        )}
      </header>

      {/* Ref #8 — cult-ui.com Floating Dynamic Dock (Mobile Navigation) */}
      <nav
        aria-label="Mobile Navigation Dock"
        className="sm:hidden fixed inset-x-4 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-sm"
      >
        <div className="mclm-liquid-glass ink-noise relative grid grid-cols-3 gap-1 rounded-2xl border border-white/12 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.72)]">
          {NAV_ITEMS.map(({ mode: itemMode, shortLabel, icon: Icon }) => (
            <FloatingDockItem
              key={itemMode}
              active={mode === itemMode}
              label={shortLabel}
              icon={<Icon className="h-4 w-4" />}
              onClick={() => onModeChange(itemMode)}
              layoutId="mobile-dock-active-pill"
            />
          ))}
        </div>
      </nav>
    </>
  );
};
