import React, { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Heart,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import { supabase } from '../storage/supabaseClient';
import type { SessionRole, ThemeMode } from '../types';
import { InstallAppButton } from './InstallAppButton';
import { McLMLogo } from './McLMLogo';

interface LoginPageProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAuthenticate: (role: SessionRole) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  theme,
  onToggleTheme,
  onAuthenticate,
}) => {
  const [selectedProfile, setSelectedProfile] = useState<'shounak' | 'guest'>('shounak');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Enter your Supabase Admin email and password.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const { data, error: authErr } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      if (authErr) {
        setError(authErr.message);
        return;
      }
      const role = data.user?.app_metadata?.role;
      if (role !== 'admin') {
        await supabase.auth.signOut();
        setError(
          'Signed in, but this user does not have app_metadata.role = "admin". Grant admin role in Supabase first.'
        );
        return;
      }
      onAuthenticate('shounak');
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGuestEnter = async () => {
    setBusy(true);
    setError(null);
    try {
      await supabase.auth.signOut();
      onAuthenticate('guest');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between px-4 py-6 sm:px-6">
      {/* Top Bar */}
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between">
        <div className="inline-flex items-center gap-2 rounded-full border border-borderc bg-surface/90 px-3 py-1 font-mono text-[11px] font-medium text-muted shadow-xs">
          Project McLM · v2.1
        </div>
        <div className="flex items-center gap-2">
          <InstallAppButton />
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface/90 px-3 py-1.5 text-xs font-medium text-ink transition hover:border-primary hover:text-primary"
          >
          {theme === 'light' ? (
            <>
              <Moon className="h-3.5 w-3.5 text-primary" />
              <span>General Light</span>
            </>
          ) : (
            <>
              <Sun className="h-3.5 w-3.5 text-primary" />
              <span>Studio Dark</span>
            </>
          )}
          </button>
        </div>
      </div>

      {/* Main Centered Profile Gate */}
      <main className="mx-auto my-8 w-full max-w-3xl">
        <div className="mclm-card p-6 sm:p-8 shadow-xl space-y-7">
          {/* Logo & Title */}
          <div className="flex flex-col items-center text-center space-y-2">
            <McLMLogo variant="hero" className="text-ink" />
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink">
              Project McLM
            </h1>
            <p className="text-xs sm:text-sm text-muted max-w-md">
              Select a workspace profile for this session. Guest access is strictly read-only; admin writes are enforced via Supabase Auth &amp; Postgres RLS.
            </p>
          </div>

          {/* Two Profile Cards (PC-style 2 profiles, no Add User option) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setSelectedProfile('shounak');
                setError(null);
              }}
              className={`flex items-start gap-3.5 rounded-xl border p-4 text-left transition ${
                selectedProfile === 'shounak'
                  ? 'border-primary bg-primary/5 ring-2 ring-primary/30'
                  : 'border-borderc bg-surface-alt/50 hover:border-primary/50'
              }`}
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-white dark:text-slate-950 font-heading text-base font-bold shadow-xs">
                SS
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-heading text-sm font-bold text-ink">
                    Shounak Shelke
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
                    <ShieldCheck className="h-3 w-3" /> Admin
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  Full read &amp; write access to Supabase Tracks, Papers, Benchmarks, Survey Collections, LM-Studio, Library &amp; Backups.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedProfile('guest');
                setError(null);
              }}
              className={`flex items-start gap-3.5 rounded-xl border p-4 text-left transition ${
                selectedProfile === 'guest'
                  ? 'border-primary bg-primary/5 ring-2 ring-primary/30'
                  : 'border-borderc bg-surface-alt/50 hover:border-primary/50'
              }`}
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-borderc bg-surface text-ink">
                <User className="h-5 w-5 text-muted" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-heading text-sm font-bold text-ink">
                    Guest
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-borderc bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-muted">
                    Read-Only
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  Browse live synced research tracks, papers, benchmark charts, survey collections, LM-Studio, and library documents in view-only mode.
                </p>
              </div>
            </button>
          </div>

          {/* Active Profile Action Panel */}
          {selectedProfile === 'shounak' ? (
            <form
              onSubmit={handleAdminSubmit}
              className="rounded-xl border border-borderc bg-surface-alt/50 p-5 space-y-4"
            >
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                <Lock className="h-3.5 w-3.5 text-primary" />
                <span>Admin Sign-In — Shounak Shelke (Supabase Auth)</span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-muted">Admin Email</span>
                  <input
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mclm-input w-full px-3 py-2 font-mono text-xs"
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-medium text-muted">Password</span>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter Supabase password"
                      className="mclm-input w-full py-2 pl-3 pr-9 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute right-2.5 top-2 text-muted hover:text-ink"
                      title={showPass ? 'Hide password' : 'Show password'}
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>
              </div>

              {error && (
                <div className="rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-xs font-medium text-ink">
                  {error}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-xs font-semibold text-white dark:text-slate-950 transition hover:opacity-90 disabled:opacity-50"
                >
                  <span>{busy ? 'Signing In...' : 'Sign In as Shounak Shelke'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-xl border border-borderc bg-surface-alt/50 p-5">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-ink">
                  Guest Session (Read-Only)
                </div>
                <p className="text-xs text-muted">
                  No password required. Reads live Supabase records; editing, deleting, importing, and recording are blocked by RLS.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleGuestEnter}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-xs font-semibold text-white dark:text-slate-950 transition hover:opacity-90 disabled:opacity-50"
              >
                <span>{busy ? 'Entering...' : 'Login as Guest'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center text-xs text-muted">
        Made with <Heart className="inline h-3.5 w-3.5 fill-red-500 text-red-500 align-text-bottom" /> by Shounak Shelke
      </footer>
    </div>
  );
};
