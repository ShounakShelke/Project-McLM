import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  HardDrive,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import type { WorkspaceData } from '../types';
import {
  buildJsonBackup,
  exportSqliteBytes,
  importSqliteBytes,
  parseJsonBackup,
  triggerFileDownload,
} from '../storage/backup';

interface BackupDrawerProps {
  open: boolean;
  onClose: () => void;
  data: WorkspaceData;
  onRestoreData: (next: WorkspaceData) => Promise<void>;
  onResetSeed: () => Promise<void>;
}

export const BackupDrawer: React.FC<BackupDrawerProps> = ({
  open,
  onClose,
  data,
  onRestoreData,
  onResetSeed,
}) => {
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const sqliteInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open) return null;

  const totalImages = data.journalEntries.reduce((acc, j) => acc + (j.images?.length || 0), 0);
  const totalAudios = data.journalEntries.reduce((acc, j) => acc + (j.audioNotes?.length || 0), 0);
  const stamp = new Date().toISOString().slice(0, 10);

  const handleExportJson = () => {
    try {
      const jsonStr = buildJsonBackup(data);
      triggerFileDownload(
        new Blob([jsonStr], { type: 'application/json' }),
        `mclm-backup-${stamp}.json`
      );
      setStatusMsg({ kind: 'ok', text: 'Exported .json backup with all tracks, papers, surveys & media.' });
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
        text: 'Exported .sqlite database (tables: research_records, journal_entries).',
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
        text: `Restored ${restored.tracks.length} tracks, ${restored.papers.length} papers, ${restored.journalEntries.length} journal entries from JSON.`,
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
        text: `Imported SQLite DB (${restored.papers.length} papers, ${restored.journalEntries.length} journal entries).`,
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
      setConfirmReset(false);
      setStatusMsg({ kind: 'ok', text: 'Workspace reset to starter seed.' });
    } catch (err) {
      setStatusMsg({ kind: 'err', text: String(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-borderc bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-borderc px-5 py-4">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" />
            <h2 className="font-heading text-base font-bold text-ink">
              Zero-Backend Backup Drawer
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-surface-alt hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* IndexedDB Live Inventory */}
          <div className="rounded-xl border border-borderc bg-surface-alt p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
              <HardDrive className="h-3.5 w-3.5 text-primary" />
              <span>IndexedDB Local Snapshot</span>
            </div>
            <div className="grid grid-cols-3 gap-2 font-mono text-xs">
              <div className="rounded-lg border border-borderc bg-surface p-2">
                <div className="text-muted">Tracks</div>
                <div className="text-base font-bold text-ink">{data.tracks.length}</div>
              </div>
              <div className="rounded-lg border border-borderc bg-surface p-2">
                <div className="text-muted">Papers</div>
                <div className="text-base font-bold text-ink">{data.papers.length}</div>
              </div>
              <div className="rounded-lg border border-borderc bg-surface p-2">
                <div className="text-muted">Surveys</div>
                <div className="text-base font-bold text-ink">{data.surveys.length}</div>
              </div>
              <div className="rounded-lg border border-borderc bg-surface p-2">
                <div className="text-muted">Logs</div>
                <div className="text-base font-bold text-ink">{data.journalEntries.length}</div>
              </div>
              <div className="rounded-lg border border-borderc bg-surface p-2">
                <div className="text-muted">Images</div>
                <div className="text-base font-bold text-ink">{totalImages}</div>
              </div>
              <div className="rounded-lg border border-borderc bg-surface p-2">
                <div className="text-muted">Voice</div>
                <div className="text-base font-bold text-ink">{totalAudios}</div>
              </div>
            </div>
          </div>

          {/* JSON Backup */}
          <div className="rounded-xl border border-borderc p-4 space-y-3">
            <div className="flex items-center gap-2">
              <FileJson className="h-4 w-4 text-primary" />
              <h3 className="font-heading text-sm font-semibold text-ink">
                JSON Snapshot (.json)
              </h3>
            </div>
            <p className="text-xs text-muted">
              Portable JSON export including Research Mode records and Journal Mode logs with embedded images &amp; audio clips.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleExportJson}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white dark:text-slate-950 transition hover:opacity-90 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export .json
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => jsonInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-borderc bg-surface-alt px-3 py-2 text-xs font-semibold text-ink transition hover:border-primary disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                Import .json
              </button>
            </div>
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportJson}
              className="hidden"
            />
          </div>

          {/* SQLite WebAssembly Backup */}
          <div className="rounded-xl border border-borderc p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-accent" />
              <h3 className="font-heading text-sm font-semibold text-ink">
                SQLite WebAssembly (.sqlite)
              </h3>
            </div>
            <p className="text-xs text-muted">
              Built in-browser via <code className="font-mono">sql.js</code> with separate{' '}
              <code className="font-mono">research_records</code> and{' '}
              <code className="font-mono">journal_entries</code> tables. Inspectable with DB Browser for SQLite or Python{' '}
              <code className="font-mono">sqlite3</code>.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleExportSqlite}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white dark:text-slate-950 transition hover:opacity-90 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export .sqlite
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
              ref={sqliteInputRef}
              type="file"
              accept=".sqlite,.db,.sqlite3,application/x-sqlite3"
              onChange={handleImportSqlite}
              className="hidden"
            />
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

          {/* Reset to Starter Seed */}
          <div className="rounded-xl border border-borderc p-4 space-y-2">
            <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-muted">
              Starter Seed Controls
            </h3>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-borderc px-3 py-1.5 text-xs font-medium text-muted hover:border-accent hover:text-accent"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Workspace to Starter Seed
              </button>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-muted">
                  This replaces all current IndexedDB records with the 4 starter tracks &amp; welcome log. Export a backup first if needed.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleReset}
                    className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-lg border border-borderc px-3 py-1.5 text-xs font-medium text-ink"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
