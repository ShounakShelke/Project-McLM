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
    <header className="sticky top-0 z-30 border-b border-borderc bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Custom McLM Logo + Brand */}
        <div className="flex items-center gap-3">
          <McLMLogo variant="compact" className="text-ink" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-heading text-lg font-bold tracking-tight text-ink">
                Project McLM
              </span>
              <span className="hidden sm:inline-flex items-center rounded-full border border-borderc bg-surface-alt px-2 py-0.5 font-mono text-[10px] font-medium text-muted">
                MachLearningModel-v1.0.1
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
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
                    <User className="h-3 w-3" /> Guest · Read-Only
                  </>
                )}
              </span>
            </div>
            <p className="text-xs text-muted">
              Made with{' '}
              <Heart className="inline h-3 w-3 fill-red-500 text-red-500 align-text-bottom" />{' '}
              by Shounak Shelke
            </p>
          </div>
        </div>

        {/* Strict Dual-Mode Pill Switcher */}
        <nav
          aria-label="Workspace Mode"
          className="flex items-center rounded-full border border-borderc bg-surface-alt p-1"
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

        {/* Actions: Sync + Backup (square icon) + Sign Out + Theme */}
        <div className="flex items-center gap-2">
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
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-borderc bg-surface px-2.5 text-xs font-medium text-ink transition hover:border-primary hover:text-primary disabled:opacity-60"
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
            onClick={onSignOut}
            title="Sign out and switch profile"
            className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-accent hover:text-accent"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title={
              theme === 'light'
                ? 'Switch to Studio Dark Theme'
                : 'Switch to General Light Theme'
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-2.5 py-1.5 text-xs font-medium text-ink transition hover:border-primary hover:text-primary"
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
        </div>
      </div>
    </header>
  );
};
