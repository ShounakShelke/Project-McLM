import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  Database,
  ExternalLink,
  FileJson,
  FlaskConical,
  FolderGit2,
  FolderKanban,
  Globe,
  HardDrive,
  Layers,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { ThemeMode, WorkspaceData } from '../types';
import { formatDateTime } from '../utils/helpers';
import {
  buildJsonBackup,
  exportSqliteBytes,
  importSqliteBytes,
  parseJsonBackup,
  triggerFileDownload,
} from '../storage/backup';
import { DownloadMenuButton } from './ui/ActionDialogs';
import { MagneticButton, SPRING_FLUID } from './ui/MotionPrimitives';
import { AnimatedCounter, LiveStatusDot } from './ui/ObsidianPrimitives';

interface BackupDrawerProps {
  open: boolean;
  onClose: () => void;
  data: WorkspaceData;
  libraryCount: number;
  draftCount: number;
  theme: ThemeMode;
  lastSyncedAt: string | null;
  onRestoreData: (next: WorkspaceData) => Promise<void>;
  onOpenCommand?: () => void;
}

const GITHUB_REPO_URL = 'https://github.com/ShounakShelke/Project-McLM';
const LIVE_SITE_URL = 'https://shounakshelke.github.io/Project-McLM/';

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
    detail: 'Instant jump across Home Gallery, Library Studio, Storage Tree, Research & live Supabase Sync.',
  },
  {
    title: 'Expanded Topbar & 4B-Instruct Stats',
    detail: 'Roomier command taskbar with live workspace metrics organized inside 4B-Instruct.',
  },
];

export const BackupDrawer: React.FC<BackupDrawerProps> = ({
  open,
  onClose,
  data,
  libraryCount,
  draftCount,
  theme,
  lastSyncedAt,
  onRestoreData,
  onOpenCommand,
}) => {
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const sqliteInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);

  const stamp = new Date().toISOString().slice(0, 10);
  const activeTracksCount = data.tracks.filter((t) => t.isActive).length;
  const submittedCount = data.papers.filter((p) => p.status === 'Submitted').length;
  const summarizedCount = data.surveys.filter((s) => s.status === 'Summarized').length;
  const totalBenchmarkRuns = data.papers.reduce(
    (acc, p) => acc + (p.benchmark?.runs?.length || 0),
    0
  );
  const themeLabel =
    theme === 'eink' ? 'Dark E-Ink Paper' : theme === 'dark' ? 'Studio Dark' : 'General Light';

  const handleExportJson = () => {
    try {
      const jsonStr = buildJsonBackup(data);
      triggerFileDownload(
        new Blob([jsonStr], { type: 'application/json' }),
        `mclm-backup-${stamp}.json`
      );
      setStatusMsg({
        kind: 'ok',
        text: 'Exported .json backup with all tracks, papers & survey collections.',
      });
    } catch (err) {
      setStatusMsg({ kind: 'err', text: String(err) });
    }
  };

  const handleExportSqlite = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const bytes = await exportSqliteBytes(data);
      triggerFileDownload(
        new Blob([new Uint8Array(bytes)], { type: 'application/x-sqlite3' }),
        `mclm-backup-${stamp}.sqlite`
      );
      setStatusMsg({
        kind: 'ok',
        text: 'Exported .sqlite database (table: research_records).',
      });
    } catch (err) {
      setStatusMsg({ kind: 'err', text: `SQLite export failed: ${String(err)}` });
    } finally {
      setBusy(false);
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const text = await file.text();
      const restored = parseJsonBackup(text);
      await onRestoreData(restored);
      setStatusMsg({
        kind: 'ok',
        text: `Restored ${restored.tracks.length} tracks, ${restored.papers.length} papers, ${restored.surveys.length} survey collections from JSON.`,
      });
    } catch (err) {
      setStatusMsg({ kind: 'err', text: `JSON import failed: ${String(err)}` });
    } finally {
      setBusy(false);
    }
  };

  const handleImportSqlite = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const buffer = await file.arrayBuffer();
      const restored = await importSqliteBytes(buffer);
      await onRestoreData(restored);
      setStatusMsg({
        kind: 'ok',
        text: `Imported SQLite DB (${restored.tracks.length} tracks, ${restored.papers.length} papers, ${restored.surveys.length} survey collections).`,
      });
    } catch (err) {
      setStatusMsg({ kind: 'err', text: `SQLite import failed: ${String(err)}` });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          style={{ backgroundColor: 'var(--ink-scrim)' }}
          className="fixed inset-0 z-50 flex justify-end backdrop-blur-md"
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={SPRING_FLUID}
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: 'var(--ink-popover-bg)',
              boxShadow: 'inset 0 1px 0 var(--ink-border-specular), var(--ink-popover-shadow)',
            }}
            className="flex h-[100dvh] sm:h-full w-full max-w-md flex-col border-l border-ink-border pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
          >
            <div className="flex items-center justify-between border-b border-ink-border bg-ink-base/80 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-ink-accent/35 bg-ink-accent/12 text-ink-accent">
                  <Database className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="font-heading text-base font-bold text-ink-primary leading-tight">
                    4B-Instruct
                  </h2>
                  <p className="font-mono text-[10px] text-ink-secondary">
                    Project McLM v3.1 · Control, Command &amp; Backup Vault
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close 4B-Instruct"
                className="rounded-lg p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* Command Palette Search (moved from topbar into 4B-Instruct) */}
              {onOpenCommand && (
                <button
                  type="button"
                  onClick={onOpenCommand}
                  data-testid="drawer-command-trigger"
                  className="mclm-card flex w-full items-center justify-between gap-2 border-ink-border bg-ink-base/60 px-3.5 py-2.5 text-left transition hover:border-ink-accent/50 hover:bg-ink-elevated"
                >
                  <span className="flex items-center gap-2.5 text-xs font-medium text-ink-secondary">
                    <Search className="h-4 w-4 text-ink-accent" />
                    <span>Command Search — Papers, Surveys &amp; Docs…</span>
                  </span>
                  <kbd className="ink-kbd">⌘K</kbd>
                </button>
              )}

              {/* GitHub Repository Card */}
              <div className="mclm-card border-ink-accent/30 bg-ink-accent/5 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink-accent text-ink-accent-contrast">
                      <FolderGit2 className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-heading text-sm font-bold text-ink-primary">
                        GitHub Repository
                      </h3>
                      <p className="font-mono text-[10px] text-ink-secondary">
                        ShounakShelke/Project-McLM
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowChangelog((v) => !v)}
                    aria-expanded={showChangelog}
                    title="View what's new in Project McLM v3.1"
                    className="ink-hover-slide inline-flex h-7 items-center gap-1.5 rounded-full border border-ink-accent/45 bg-ink-accent/12 px-2.5 font-mono text-[10.5px] font-semibold text-ink-accent transition hover:border-ink-accent/75 hover:bg-ink-accent/20"
                  >
                    <LiveStatusDot color="success" />
                    <span>v3.1</span>
                    <Sparkles className="h-3 w-3 opacity-85" />
                  </button>
                </div>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  Source code, GitHub Pages CI/CD deployment, Supabase SQL migrations, and
                  research notebooks.
                </p>

                <AnimatePresence initial={false}>
                  {showChangelog && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="mt-1 rounded-xl border border-ink-border bg-ink-elevated p-3 space-y-2.5">
                        <div className="flex items-center justify-between border-b border-ink-border pb-2">
                          <div className="flex items-center gap-1.5">
                            <Layers className="h-3.5 w-3.5 text-ink-accent" />
                            <span className="font-heading text-xs font-bold text-ink-primary">
                              Release Highlights · v3.1
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowChangelog(false)}
                            aria-label="Close release notes"
                            className="rounded p-0.5 text-ink-secondary hover:text-ink-primary"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <ul className="space-y-1.5">
                          {V3_HIGHLIGHTS.map((item) => (
                            <li
                              key={item.title}
                              className="flex items-start gap-2 rounded-lg border border-ink-border bg-ink-base/70 px-2.5 py-1.5"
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
                        <div className="flex items-center justify-between border-t border-ink-border pt-1.5 font-mono text-[10px] text-ink-tertiary">
                          <span>Ref guide: design.md</span>
                          <span className="inline-flex items-center gap-1 text-ink-success">
                            <LiveStatusDot color="success" /> 100% Parity
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={GITHUB_REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                  >
                    <MagneticButton
                      type="button"
                      shimmer
                      className="ink-btn-primary w-full inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
                    >
                      <FolderGit2 className="h-3.5 w-3.5" />
                      <span>Open GitHub</span>
                      <ExternalLink className="h-3 w-3" />
                    </MagneticButton>
                  </a>
                  <a
                    href={LIVE_SITE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-ink-border bg-ink-elevated px-3 py-2 text-xs font-semibold text-ink-primary hover:border-ink-accent/50 hover:text-ink-accent"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>Live Portal</span>
                  </a>
                </div>
              </div>

              {/* Workspace Stats & Snapshot (Moved from Research View) */}
              <div className="mclm-card bg-ink-base/75 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  <span className="inline-flex items-center gap-1.5">
                    <HardDrive className="h-3.5 w-3.5 text-ink-accent" />
                    Workspace Stats &amp; Snapshot
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] normal-case text-ink-success">
                    <LiveStatusDot color="success" /> Active Sync
                  </span>
                </div>

                {/* Primary KPI Grid moved from Research */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-ink-border bg-ink-elevated p-3 space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-ink-tertiary">
                      <span>Active Tracks</span>
                      <FolderKanban className="h-3.5 w-3.5 text-ink-accent" />
                    </div>
                    <div className="font-heading text-xl font-bold text-ink-primary">
                      <AnimatedCounter value={data.tracks.length} />
                    </div>
                    <div className="text-[11px] text-ink-secondary">
                      {activeTracksCount} highlighted
                    </div>
                  </div>

                  <div className="rounded-xl border border-ink-border bg-ink-elevated p-3 space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-ink-tertiary">
                      <span>Tracked Papers</span>
                      <FlaskConical className="h-3.5 w-3.5 text-ink-success" />
                    </div>
                    <div className="font-heading text-xl font-bold text-ink-primary">
                      <AnimatedCounter value={data.papers.length} />
                    </div>
                    <div className="text-[11px] text-ink-secondary">
                      {submittedCount} submitted
                    </div>
                  </div>

                  <div className="rounded-xl border border-ink-border bg-ink-elevated p-3 space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-ink-tertiary">
                      <span>Survey Collection</span>
                      <BookMarked className="h-3.5 w-3.5 text-ink-warning" />
                    </div>
                    <div className="font-heading text-xl font-bold text-ink-primary">
                      <AnimatedCounter value={data.surveys.length} />
                    </div>
                    <div className="text-[11px] text-ink-secondary">
                      {summarizedCount} summarized
                    </div>
                  </div>

                  <div className="rounded-xl border border-ink-border bg-ink-elevated p-3 space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-ink-tertiary">
                      <span>Benchmark Runs</span>
                      <Sparkles className="h-3.5 w-3.5 text-ink-danger" />
                    </div>
                    <div className="font-heading text-xl font-bold text-ink-primary">
                      <AnimatedCounter value={totalBenchmarkRuns} />
                    </div>
                    <div className="text-[11px] text-ink-secondary">
                      Across all papers
                    </div>
                  </div>
                </div>

                {/* Secondary Counts */}
                <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                  <div className="rounded-xl border border-ink-border bg-ink-elevated p-2.5">
                    <div className="text-ink-tertiary text-[10px]">Library</div>
                    <div className="text-base font-bold text-ink-primary tabular-nums">
                      {libraryCount}
                    </div>
                  </div>
                  <div className="rounded-xl border border-ink-border bg-ink-elevated p-2.5">
                    <div className="text-ink-tertiary text-[10px]">Drafts</div>
                    <div className="text-base font-bold text-ink-primary tabular-nums">
                      {draftCount}
                    </div>
                  </div>
                  <div className="rounded-xl border border-ink-border bg-ink-elevated p-2.5">
                    <div className="text-ink-tertiary text-[10px]">Theme</div>
                    <div className="text-[12px] font-bold text-ink-primary truncate pt-0.5">
                      {theme === 'eink' ? 'E-Ink' : theme === 'dark' ? 'Dark' : 'Light'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-ink-border font-mono text-[10px] text-ink-tertiary">
                  <span>Mode: {themeLabel}</span>
                  <span>
                    {lastSyncedAt ? `Synced ${formatDateTime(lastSyncedAt)}` : 'Pending sync'}
                  </span>
                </div>
              </div>

              {/* Export & Restore Vault */}
              <div className="mclm-card p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <FileJson className="h-4 w-4 text-ink-accent" />
                  <h3 className="font-heading text-sm font-semibold text-ink-primary">
                    Export &amp; Restore Vault
                  </h3>
                </div>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  Download a portable snapshot in <code className="font-mono text-ink-primary">.json</code> or{' '}
                  <code className="font-mono text-ink-primary">.sqlite</code> (via{' '}
                  <code className="font-mono text-ink-primary">sql.js</code>), or import an existing backup.
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <DownloadMenuButton
                    magnetic
                    disabled={busy}
                    origin="top left"
                    buttonLabel="Download Backup"
                    options={[
                      {
                        id: 'json',
                        label: 'JSON Snapshot',
                        ext: '.json',
                        description: 'Tracks, papers & survey collections',
                        onDownload: handleExportJson,
                      },
                      {
                        id: 'sqlite',
                        label: 'SQLite Database',
                        ext: '.sqlite',
                        description: 'Inspectable in DB Browser / Python',
                        onDownload: handleExportSqlite,
                      },
                    ]}
                    className="ink-btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold disabled:opacity-50"
                  />

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => jsonInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-ink-border bg-ink-base px-3 py-2 text-xs font-semibold text-ink-primary transition hover:border-ink-accent/50 disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Import .json
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => sqliteInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-ink-border bg-ink-base px-3 py-2 text-xs font-semibold text-ink-primary transition hover:border-ink-accent/50 disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Import .sqlite
                  </button>
                </div>

                <input
                  ref={jsonInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportJson}
                  className="hidden"
                />
                <input
                  ref={sqliteInputRef}
                  type="file"
                  accept=".sqlite,.db,.sqlite3,application/x-sqlite3"
                  onChange={handleImportSqlite}
                  className="hidden"
                />
              </div>

              {statusMsg && (
                <div
                  className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                    statusMsg.kind === 'ok'
                      ? 'border-ink-success/40 bg-ink-success/10 text-ink-primary'
                      : 'border-ink-danger/40 bg-ink-danger/10 text-ink-primary'
                  }`}
                >
                  {statusMsg.kind === 'ok' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ink-success" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-ink-danger" />
                  )}
                  <span>{statusMsg.text}</span>
                </div>
              )}

            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
