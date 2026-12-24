import React from 'react';
import { motion } from 'framer-motion';
import {
  Database,
  FileCode2,
  FlaskConical,
  Heart,
  Library,
  LogOut,
  RefreshCw,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { AppMode, SessionRole, ThemeMode } from '../types';
import { formatDateTime } from '../utils/helpers';
import { McLMLogo } from './McLMLogo';
import { ThemeCycleButton } from './ui/ActionDialogs';
import {
  MagneticButton,
  ProgressActionButton,
  ToggleSquashButton,
} from './ui/MotionPrimitives';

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
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{
  mode: AppMode;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { mode: 'research', label: 'Research', shortLabel: 'Research', icon: FlaskConical },
  { mode: 'studio', label: 'LM-Studio', shortLabel: 'LM-Studio', icon: FileCode2 },
  { mode: 'library', label: 'Library', shortLabel: 'Library', icon: Library },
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
  onSignOut,
}) => {
  const isAdmin = role === 'shounak';

  return (
    <>
      <header className="mclm-liquid-glass sticky top-0 z-30 border-b pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex w-full max-w-none items-center justify-between gap-3 px-3 py-3 sm:px-5 lg:px-6 sm:py-3.5">
          {/* Custom McLM Logo + Brand (Larger Topbar) */}
          <div className="flex min-w-0 items-center gap-3 sm:gap-3.5">
            <McLMLogo variant="compact" className="text-ink shrink-0 scale-110" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate font-heading text-lg font-bold tracking-tight text-ink sm:text-xl">
                  Project McLM
                </span>
                <span className="hidden lg:inline-flex items-center rounded-full border border-borderc bg-surface-alt px-2.5 py-0.5 font-mono text-[11px] font-semibold text-muted">
                  v2.1
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold sm:px-2.5 ${
                    isAdmin
                      ? 'border-primary/40 bg-primary/10 text-primary'
                      : 'border-borderc bg-surface-alt text-muted'
                  }`}
                >
                  {isAdmin ? (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" /> Admin
                    </>
                  ) : (
                    <>
                      <User className="h-3.5 w-3.5" />
                      <span className="sm:hidden">Guest</span>
                      <span className="hidden sm:inline">Guest · Read-Only</span>
                    </>
                  )}
                </span>
              </div>
              <p className="hidden sm:block text-xs text-muted mt-0.5">
                Made with{' '}
                <Heart className="inline h-3 w-3 fill-red-500 text-red-500 align-text-bottom" />{' '}
                by Shounak Shelke
              </p>
            </div>
          </div>

          {/* Desktop 3-Mode Pill Switcher (Larger + Tab Pill Glide) */}
          <nav
            aria-label="Workspace Mode"
            className="hidden sm:flex items-center rounded-full border border-borderc bg-surface-alt p-1.5 gap-1"
          >
            {NAV_ITEMS.map(({ mode: itemMode, label, icon: Icon }) => {
              const active = mode === itemMode;
              return (
                <ToggleSquashButton
                  key={itemMode}
                  onClick={() => onModeChange(itemMode)}
                  className={`relative flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-[13px] font-semibold transition-colors ${
                    active ? 'text-white dark:text-slate-950' : 'text-muted hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="navbar-active-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-primary shadow-sm"
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4" />
                  <span className="relative z-10">{label}</span>
                </ToggleSquashButton>
              );
            })}
          </nav>

          {/* Larger Actions: Sync + The Skrewer + 3-Way Theme Cycle + Sign Out */}
          <div className="flex shrink-0 items-center gap-2">
            <ProgressActionButton
              magnetic
              onAction={onSync}
              disabled={syncing}
              idleIcon={<RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin text-primary' : ''}`} />}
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
              className="hidden sm:inline-flex h-10 items-center gap-1.5 rounded-xl border border-borderc bg-surface px-3.5 text-xs font-semibold text-ink transition hover:border-primary hover:text-primary disabled:opacity-60"
            />

            {isAdmin && (
              <MagneticButton
                type="button"
                onClick={onOpenBackup}
                title="The Skrewer — Backups, Details & GitHub"
                aria-label="The Skrewer"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-borderc bg-surface px-2.5 lg:px-3.5 text-xs font-semibold text-ink transition hover:border-primary hover:text-primary"
              >
                <Database className="h-4 w-4 text-primary" />
                <span className="hidden lg:inline">The Skrewer</span>
              </MagneticButton>
            )}

            <ThemeCycleButton
              theme={theme}
              onToggle={onToggleTheme}
              className="h-10 w-10 sm:w-auto sm:px-3.5 text-xs"
            />

            <ToggleSquashButton
              onClick={onSignOut}
              title="Sign out and switch profile"
              aria-label="Sign out"
              className="inline-flex h-10 w-10 sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-borderc bg-surface sm:px-3.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </ToggleSquashButton>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (3 Columns) */}
      <nav
        aria-label="Mobile Navigation"
        className="mclm-liquid-glass sm:hidden fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-3 h-16">
          {NAV_ITEMS.map(({ mode: itemMode, shortLabel, icon: Icon }) => {
            const active = mode === itemMode;
            return (
              <button
                key={itemMode}
                type="button"
                onClick={() => onModeChange(itemMode)}
                className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                  active ? 'text-primary' : 'text-muted'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-navbar-active-indicator"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute top-0 inset-x-6 h-0.5 rounded-full bg-primary"
                  />
                )}
                <Icon className="h-4 w-4" />
                <span>{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
