import React from 'react';
import {
  BookOpen,
  Database,
  FlaskConical,
  Heart,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import type { AppMode, SessionRole, ThemeMode } from '../types';
import { formatDateTime } from '../utils/helpers';
import { InstallAppButton } from './InstallAppButton';
import { McLMLogo } from './McLMLogo';

interface NavbarProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  role: SessionRole;
  syncing: boolean;
  lastSyncedAt: string | null;
  onSync: () => void;
  onOpenBackup: () => void;
  onSignOut: () => void;
}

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
      <header className="sticky top-0 z-30 border-b border-borderc bg-surface/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-6 sm:py-2.5">
          {/* Custom McLM Logo + Brand */}
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <McLMLogo variant="compact" className="text-ink shrink-0" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="truncate font-heading text-base font-bold tracking-tight text-ink sm:text-lg">
                  Project McLM
                </span>
                <span className="hidden lg:inline-flex items-center rounded-full border border-borderc bg-surface-alt px-2 py-0.5 font-mono text-[10px] font-medium text-muted">
                  MachLearningModel-v1.0.1
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 font-mono text-[10px] font-semibold sm:px-2 ${
                    isAdmin
                      ? 'border-primary/40 bg-primary/10 text-primary'
                      : 'border-borderc bg-surface-alt text-muted'
                  }`}
                >
                  {isAdmin ? (
                    <>
                      <ShieldCheck className="h-3 w-3" /> Admin
                    </>
                  ) : (
                    <>
                      <User className="h-3 w-3" />
                      <span className="sm:hidden">Guest</span>
                      <span className="hidden sm:inline">Guest · Read-Only</span>
                    </>
                  )}
                </span>
              </div>
              <p className="hidden sm:block text-xs text-muted">
                Made with{' '}
                <Heart className="inline h-3 w-3 fill-red-500 text-red-500 align-text-bottom" />{' '}
                by Shounak Shelke
              </p>
            </div>
          </div>

          {/* Desktop Dual-Mode Pill Switcher */}
          <nav
            aria-label="Workspace Mode"
            className="hidden sm:flex items-center rounded-full border border-borderc bg-surface-alt p-1"
          >
            <button
              type="button"
              onClick={() => onModeChange('research')}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                mode === 'research'
                  ? 'bg-primary text-white dark:text-slate-950 shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>Research Mode</span>
            </button>
            <button
              type="button"
              onClick={() => onModeChange('journal')}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                mode === 'journal'
                  ? 'bg-primary text-white dark:text-slate-950 shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Journal Mode</span>
            </button>
          </nav>

          {/* Actions: Install + Sync + Backup + Sign Out + Theme */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <InstallAppButton />

            <button
              type="button"
              disabled={syncing}
              onClick={onSync}
              title={
                lastSyncedAt
                  ? `Sync with Supabase (Last synced: ${formatDateTime(lastSyncedAt)}${
                      isAdmin ? ' · Auto-syncs hourly' : ''
                    })`
                  : 'Sync with Supabase'
              }
              className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-lg border border-borderc bg-surface px-2.5 text-xs font-medium text-ink transition hover:border-primary hover:text-primary disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin text-primary' : ''}`} />
              <span>{syncing ? 'Syncing' : 'Sync'}</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={onOpenBackup}
                title="Backup (.json / .sqlite)"
                aria-label="Backup"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-borderc bg-surface text-ink transition hover:border-primary hover:text-primary"
              >
                <Database className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              title={
                theme === 'light'
                  ? 'Switch to Studio Dark Theme'
                  : 'Switch to General Light Theme'
              }
              aria-label="Toggle theme"
              className="inline-flex h-8 w-8 sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-borderc bg-surface sm:px-2.5 text-xs font-medium text-ink transition hover:border-primary hover:text-primary"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="h-3.5 w-3.5 text-primary" />
                  <span className="hidden md:inline">General Light</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-primary" />
                  <span className="hidden md:inline">Studio Dark</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onSignOut}
              title="Sign out and switch profile"
              aria-label="Sign out"
              className="inline-flex h-8 w-8 sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-borderc bg-surface sm:px-3 text-xs font-medium text-ink transition hover:border-accent hover:text-accent"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (one-thumb tracking) */}
      <nav
        aria-label="Mobile Navigation"
        className="sm:hidden fixed inset-x-0 bottom-0 z-30 border-t border-borderc bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
      >
        <div className="grid grid-cols-3 h-14">
          <button
            type="button"
            onClick={() => onModeChange('research')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              mode === 'research' ? 'text-primary' : 'text-muted'
            }`}
          >
            <FlaskConical className={`h-4 w-4 ${mode === 'research' ? 'text-primary' : ''}`} />
            <span>Research</span>
          </button>

          <button
            type="button"
            onClick={() => onModeChange('journal')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              mode === 'journal' ? 'text-primary' : 'text-muted'
            }`}
          >
            <BookOpen className={`h-4 w-4 ${mode === 'journal' ? 'text-primary' : ''}`} />
            <span>Journal</span>
          </button>

          <button
            type="button"
            disabled={syncing}
            onClick={onSync}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-muted transition-colors active:text-primary disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin text-primary' : ''}`} />
            <span>{syncing ? 'Syncing' : 'Sync'}</span>
          </button>
        </div>
      </nav>
    </>
  );
};
