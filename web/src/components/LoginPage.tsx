import React, { useState } from 'react';
import {
  ArrowRight,
  Database,
  Eye,
  EyeOff,
  FileCode2,
  FlaskConical,
  Heart,
  Library,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import { supabase } from '../storage/supabaseClient';
import type { SessionRole, ThemeMode } from '../types';
import { InstallAppButton } from './InstallAppButton';
import { McLMLogo } from './McLMLogo';
import { ThemeCycleButton } from './ui/ActionDialogs';
import {
  AmbientInkOrbs,
  MagneticButton,
  ToggleSquashButton,
} from './ui/MotionPrimitives';
import {
  BentoCard,
  HeroAppFrame,
  KineticText,
  LiveStatusDot,
} from './ui/ObsidianPrimitives';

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
    <div className="relative min-h-screen min-h-[100dvh] flex flex-col justify-between px-4 py-6 sm:px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <AmbientInkOrbs mode="research" active />

      {/* Top Chrome Bar */}
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3">
        <div className="mclm-liquid-glass inline-flex items-center gap-2 rounded-full border border-ink-border px-4 py-1.5 font-mono text-xs font-semibold text-ink-secondary">
          <LiveStatusDot color="accent" />
          <span>Project McLM · v3.1</span>
        </div>
        <div className="flex items-center gap-2">
          <InstallAppButton />
          <ThemeCycleButton
            theme={theme}
            onToggle={onToggleTheme}
            showLabel={false}
            className="h-10 w-10"
          />
        </div>
      </div>

      {/* Main Centered Hero App-Frame */}
      <main className="mx-auto my-8 w-full max-w-4xl space-y-6">
        <div className="text-center space-y-2.5">
          <div className="flex justify-center">
            <McLMLogo variant="hero" />
          </div>
          <KineticText
            as="h1"
            text="Project McLM v3.1"
            className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-ink-primary"
          />
          <p className="mx-auto max-w-xl text-xs sm:text-sm leading-relaxed text-ink-secondary">
            Zero-backend research portal, LaTeX/Markdown studio, benchmark suite, and document archive.
            Guest access is strictly read-only; admin writes are enforced via Supabase Auth &amp; RLS.
          </p>
        </div>

        <HeroAppFrame title="Project McLM · Profile Gate" badge="v3.1 Live" showBeam>
          <div className="p-5 sm:p-7 space-y-6">
            {/* Two Profile Cards */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <ToggleSquashButton
                onClick={() => {
                  setSelectedProfile('shounak');
                  setError(null);
                }}
                aria-pressed={selectedProfile === 'shounak'}
                className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition ${
                  selectedProfile === 'shounak'
                    ? 'border-ink-accent/60 bg-ink-accent/10 ring-1 ring-ink-accent/35'
                    : 'border-ink-border bg-ink-base/60 hover:border-ink-accent/40'
                }`}
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink-accent text-ink-accent-contrast font-heading text-sm font-extrabold shadow-sm">
                  SS
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading text-sm font-bold text-ink-primary">
                      Shounak Shelke
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-ink-accent/40 bg-ink-accent/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-accent">
                      <ShieldCheck className="h-3 w-3" /> Admin
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    Full read &amp; write access to Supabase Tracks, Papers, Benchmarks, Surveys, Library &amp; 4B-Instruct.
                  </p>
                </div>
              </ToggleSquashButton>

              <ToggleSquashButton
                onClick={() => {
                  setSelectedProfile('guest');
                  setError(null);
                }}
                aria-pressed={selectedProfile === 'guest'}
                className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition ${
                  selectedProfile === 'guest'
                    ? 'border-ink-accent/60 bg-ink-accent/10 ring-1 ring-ink-accent/35'
                    : 'border-ink-border bg-ink-base/60 hover:border-ink-accent/40'
                }`}
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-ink-border bg-ink-elevated text-ink-secondary">
                  <User className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading text-sm font-bold text-ink-primary">
                      Guest
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-ink-border bg-ink-base px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-secondary">
                      Read-Only
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    Browse live synced research tracks, papers, benchmark charts, surveys, LM-Studio &amp; Library in view-only mode.
                  </p>
                </div>
              </ToggleSquashButton>
            </div>

            {/* Active Profile Action Panel */}
            {selectedProfile === 'shounak' ? (
              <form
                onSubmit={handleAdminSubmit}
                className="rounded-2xl border border-ink-border bg-ink-base/75 p-5 space-y-4"
              >
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                  <Lock className="h-3.5 w-3.5 text-ink-accent" />
                  <span>Admin Sign-In — Shounak Shelke (Supabase Auth)</span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="space-y-1.5 text-xs">
                    <span className="font-medium text-ink-secondary">Admin Email</span>
                    <input
                      type="email"
                      autoComplete="username"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="mclm-input w-full px-3 py-2 font-mono text-xs"
                    />
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <span className="font-medium text-ink-secondary">Password</span>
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
                        className="absolute right-2.5 top-2 text-ink-secondary hover:text-ink-primary"
                        aria-label={showPass ? 'Hide password' : 'Show password'}
                        title={showPass ? 'Hide password' : 'Show password'}
                      >
                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </label>
                </div>

                {error && (
                  <div className="rounded-xl border border-ink-danger/40 bg-ink-danger/10 px-3.5 py-2.5 text-xs font-medium text-ink-danger">
                    {error}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[10px] text-ink-tertiary">
                    <kbd className="ink-kbd">↵</kbd> to authenticate
                  </span>
                  <MagneticButton
                    type="submit"
                    shimmer
                    disabled={busy}
                    className="ink-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold disabled:opacity-50"
                  >
                    <span>{busy ? 'Signing In...' : 'Sign In as Shounak Shelke'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </MagneticButton>
                </div>
              </form>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-ink-border bg-ink-base/75 p-5">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-ink-primary">
                    Guest Session (Read-Only)
                  </div>
                  <p className="text-xs text-ink-secondary">
                    No password required. Reads live Supabase records; editing, deleting, importing, and saving are blocked by RLS.
                  </p>
                </div>
                <MagneticButton
                  type="button"
                  shimmer
                  disabled={busy}
                  onClick={handleGuestEnter}
                  className="ink-btn-primary inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold disabled:opacity-50"
                >
                  <span>{busy ? 'Entering...' : 'Login as Guest'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </MagneticButton>
              </div>
            )}
          </div>
        </HeroAppFrame>

        {/* Mini Bento Capability Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <BentoCard
            label="Research"
            value="Tracks"
            hint="Papers, NLP search & bulk ops"
            accent="cobalt"
            icon={<FlaskConical className="h-4 w-4" />}
          />
          <BentoCard
            label="Authoring"
            value="LM-Studio"
            hint="IEEE, Springer & ACL A4"
            accent="emerald"
            icon={<FileCode2 className="h-4 w-4" />}
          />
          <BentoCard
            label="Archive"
            value="Library"
            hint=".md, .tex, .pdf & .docx"
            accent="amber"
            icon={<Library className="h-4 w-4" />}
          />
          <BentoCard
            label="Storage"
            value="Supabase"
            hint="Live RLS + SQLite vault"
            accent="rose"
            icon={<Database className="h-4 w-4" />}
          />
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center font-mono text-[11px] text-ink-tertiary">
        Project McLM v3.1 · Made with{' '}
        <Heart className="inline h-3 w-3 fill-ink-danger text-ink-danger align-text-bottom" /> by
        Shounak Shelke
      </footer>
    </div>
  );
};
