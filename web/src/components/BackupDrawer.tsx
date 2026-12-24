import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  ExternalLink,
  FileJson,
  FolderGit2,
  Globe,
  HardDrive,
  RotateCcw,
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
import { ConfirmDeleteButton, DownloadMenuButton } from './ui/ActionDialogs';
import { MagneticButton } from './ui/MotionPrimitives';

interface BackupDrawerProps {
  open: boolean;
  onClose: () => void;
  data: WorkspaceData;
  libraryCount: number;
  draftCount: number;
  theme: ThemeMode;
  lastSyncedAt: string | null;
  onRestoreData: (next: WorkspaceData) => Promise<void>;
  onResetSeed: () => Promise<void>;
}

const GITHUB_REPO_URL = 'https://github.com/ShounakShelke/Project-McLM';
const LIVE_SITE_URL = 'https://shounakshelke.github.io/Project-McLM/';

export const BackupDrawer: React.FC<BackupDrawerProps> = ({
  open,
  onClose,
  data,
  libraryCount,
  draftCount,
  theme,
  lastSyncedAt,
  onRestoreData,
  onResetSeed,
}) => {
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const sqliteInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const stamp = new Date().toISOString().slice(0, 10);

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

  const handleReset = async () => {
    setBusy(true);
    try {
      await onResetSeed();
      setStatusMsg({ kind: 'ok', text: 'Workspace reset to starter seed.' });
    } catch (err) {
      setStatusMsg({ kind: 'err', text: String(err) });
    } finally {
      setBusy(false);
    }
  };

  const themeLabel =
    theme === 'eink' ? 'Dark E-Ink Paper' : theme === 'dark' ? 'Studio Dark' : 'General Light';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm"
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col border-l border-borderc bg-surface shadow-2xl"
          >
            <div className="mclm-liquid-glass flex items-center justify-between border-b px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Database className="h-5 w-5 text-primary" />
                <div>
                  <h2 className="font-heading text-base font-bold text-ink leading-tight">
                    The Skrewer
                  </h2>
                  <p className="font-mono text-[10px] text-muted">
                    Project McLM v2.1 · Control &amp; Backup Vault
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close The Skrewer"
                className="rounded-lg p-1.5 text-muted hover:bg-surface-alt hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* Dedicated GitHub Repository Card */}
              <div className="rounded-xl border border-primary/35 bg-primary/5 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white dark:text-slate-950">
                      <FolderGit2 className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-heading text-sm font-bold text-ink">
                        GitHub Repository
                      </h3>
                      <p className="font-mono text-[10px] text-muted">
                        ShounakShelke/Project-McLM
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-positive/40 bg-positive/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-positive">
                    v2.1
                  </span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  Source code, GitHub Pages CI/CD deployment, Supabase SQL migrations, and
                  research notebooks.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={GITHUB_REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                  >
                    <MagneticButton
                      type="button"
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white dark:text-slate-950 hover:opacity-90"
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
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-borderc bg-surface px-3 py-2 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>Live Portal</span>
                  </a>
                </div>
              </div>

              {/* Workspace Snapshot */}
              <div className="rounded-xl border border-borderc bg-surface-alt p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <HardDrive className="h-3.5 w-3.5 text-primary" />
                    Workspace Snapshot
                  </span>
                  <span className="font-mono text-[10px] normal-case text-positive">
                    Active Sync
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                  <div className="rounded-lg border border-borderc bg-surface p-2">
                    <div className="text-muted text-[10px]">Tracks</div>
                    <div className="text-base font-bold text-ink">{data.tracks.length}</div>
                  </div>
                  <div className="rounded-lg border border-borderc bg-surface p-2">
                    <div className="text-muted text-[10px]">Papers</div>
                    <div className="text-base font-bold text-ink">{data.papers.length}</div>
                  </div>
                  <div className="rounded-lg border border-borderc bg-surface p-2">
                    <div className="text-muted text-[10px]">Surveys</div>
                    <div className="text-base font-bold text-ink">{data.surveys.length}</div>
                  </div>
                  <div className="rounded-lg border border-borderc bg-surface p-2">
                    <div className="text-muted text-[10px]">Library</div>
                    <div className="text-base font-bold text-ink">{libraryCount}</div>
                  </div>
                  <div className="rounded-lg border border-borderc bg-surface p-2">
                    <div className="text-muted text-[10px]">Drafts</div>
                    <div className="text-base font-bold text-ink">{draftCount}</div>
                  </div>
                  <div className="rounded-lg border border-borderc bg-surface p-2">
                    <div className="text-muted text-[10px]">Theme</div>
                    <div className="text-[11px] font-bold text-ink truncate pt-0.5">
                      {themeLabel.split(' ')[0]}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-borderc font-mono text-[10px] text-muted">
                  <span>Mode: {themeLabel}</span>
                  <span>
                    {lastSyncedAt ? `Synced ${formatDateTime(lastSyncedAt)}` : 'Pending sync'}
                  </span>
                </div>
              </div>

              {/* Single Unified Backup Download + Import */}
              <div className="rounded-xl border border-borderc p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <FileJson className="h-4 w-4 text-primary" />
                  <h3 className="font-heading text-sm font-semibold text-ink">
                    Export &amp; Restore Vault
                  </h3>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  Download a portable snapshot in <code className="font-mono">.json</code> or{' '}
                  <code className="font-mono">.sqlite</code> (via <code className="font-mono">sql.js</code>
                  ), or import an existing backup.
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
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-950 transition hover:opacity-90 disabled:opacity-50"
                  />

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => jsonInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-borderc bg-surface-alt px-3 py-2 text-xs font-semibold text-ink transition hover:border-primary disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Import .json
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => sqliteInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-borderc bg-surface-alt px-3 py-2 text-xs font-semibold text-ink transition hover:border-primary disabled:opacity-50"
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

              {/* Architecture Info Card */}
              <div className="rounded-xl border border-borderc bg-surface-alt/50 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  <span>Stack &amp; Capabilities</span>
                </div>
                <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                  {[
                    'React 19',
                    'TypeScript',
                    'Vite 6',
                    'Tailwind',
                    'Framer Motion',
                    'GSAP',
                    'Supabase RLS',
                    'KaTeX',
                    'pdf.js',
                    'mammoth',
                    'sql.js',
                  ].map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md border border-borderc bg-surface px-2 py-0.5 text-muted"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {statusMsg && (
                <div
                  className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${
                    statusMsg.kind === 'ok'
                      ? 'border-positive/40 bg-positive/10 text-ink'
                      : 'border-accent/40 bg-accent/10 text-ink'
                  }`}
                >
                  {statusMsg.kind === 'ok' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-positive" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  )}
                  <span>{statusMsg.text}</span>
                </div>
              )}

              {/* Reset to Starter Seed (Popup + Hold-to-Confirm) */}
              <div className="rounded-xl border border-borderc p-4 space-y-2.5">
                <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-muted">
                  Danger Zone · Starter Seed
                </h3>
                <p className="text-xs text-muted">
                  Replaces all Supabase tracks, papers, and surveys with the default starter seed.
                </p>
                <ConfirmDeleteButton
                  itemTitle="all live workspace records"
                  itemType="workspace & reset seed"
                  description="This replaces all current Supabase records with the 3 starter tracks & papers. Export a backup from above first if needed. Hold to confirm."
                  label="Reset to Starter Seed"
                  title="Reset Workspace to Starter Seed"
                  onConfirm={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-3 py-1.5 text-xs font-semibold text-muted hover:border-accent hover:text-accent"
                />
                <div className="hidden">
                  <RotateCcw />
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
