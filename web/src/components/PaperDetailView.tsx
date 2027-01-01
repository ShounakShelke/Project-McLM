import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Code2,
  ExternalLink as ExternalLinkIcon,
  FileText,
  FolderGit2,
  HardDrive,
  Link2,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  BenchmarkSuite,
  ExternalLink,
  Paper,
  PaperStatus,
  ThemeMode,
  Track,
} from '../types';
import { formatDateTime, normalizeExternalUrl, uid } from '../utils/helpers';
import { BenchmarkDashboard } from './BenchmarkDashboard';
import { MarkdownLite } from './MarkdownLite';
import { ConfirmDeleteButton, DownloadMenuButton } from './ui/ActionDialogs';
import { MagneticButton } from './ui/MotionPrimitives';
import { TapPillGlide, TracingBeamSteps } from './ui/ObsidianPrimitives';

interface PaperDetailViewProps {
  paper: Paper;
  tracks: Track[];
  theme: ThemeMode;
  readOnly?: boolean;
  onBack: () => void;
  onSavePaper: (next: Paper) => Promise<Paper | void>;
  onDeletePaper: (id: string) => Promise<void>;
}

const PAPER_STATUSES: PaperStatus[] = [
  'Literature Review',
  'Resurrecting Baseline',
  'Modifying',
  'Writing',
  'Submitted',
];

export const PaperDetailView: React.FC<PaperDetailViewProps> = ({
  paper,
  tracks,
  theme,
  readOnly = false,
  onBack,
  onSavePaper,
  onDeletePaper,
}) => {
  const [draft, setDraft] = useState<Paper>(paper);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [editingRedirectUrls, setEditingRedirectUrls] = useState(false);
  const [notesMode, setNotesMode] = useState<'preview' | 'edit'>('preview');

  const dirtyRef = useRef(false);
  const latestDraftRef = useRef<Paper>(paper);
  const timerRef = useRef<number | null>(null);
  const onSaveRef = useRef(onSavePaper);
  onSaveRef.current = onSavePaper;

  useEffect(() => {
    dirtyRef.current = false;
    latestDraftRef.current = paper;
    setDraft(paper);
    setSaveState('idle');
    setSaveError(null);
  }, [paper.id]);

  // Sync external updates (e.g. window refocus) when not actively editing
  useEffect(() => {
    if (!dirtyRef.current) {
      latestDraftRef.current = paper;
      setDraft(paper);
    }
  }, [paper]);

  const flushSave = useCallback(async (overrideDraft?: Paper, rethrow = false) => {
    if (readOnly) return;
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const target = overrideDraft || latestDraftRef.current;
    const updated: Paper = {
      ...target,
      updatedAt: new Date().toISOString(),
    };
    latestDraftRef.current = updated;
    setDraft(updated);
    setSaveState('saving');
    setSaveError(null);
    try {
      const saved = await onSaveRef.current(updated);
      // Only mark clean once Postgres confirms the save!
      dirtyRef.current = false;
      if (saved) {
        latestDraftRef.current = saved;
        setDraft(saved);
      }
      setSaveState('saved');
    } catch (err) {
      dirtyRef.current = true;
      setSaveState('error');
      setSaveError(err instanceof Error ? err.message : String(err));
      if (rethrow) throw err;
    }
  }, [readOnly]);

  // Flush pending edits on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (dirtyRef.current && !readOnly) {
        const updated: Paper = {
          ...latestDraftRef.current,
          updatedAt: new Date().toISOString(),
        };
        void onSaveRef.current(updated);
      }
    };
  }, [readOnly]);

  const updateDraft = (next: Paper) => {
    if (readOnly) return;
    dirtyRef.current = true;
    latestDraftRef.current = next;
    setDraft(next);
    setSaveState('saving');
    setSaveError(null);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      void flushSave(latestDraftRef.current);
    }, 600);
  };

  const handleBenchmarkUpdate = async (nextBenchmark: BenchmarkSuite) => {
    const updated: Paper = {
      ...latestDraftRef.current,
      benchmark: nextBenchmark,
      updatedAt: new Date().toISOString(),
    };
    await flushSave(updated, true);
  };

  const handleBackClick = async () => {
    if (dirtyRef.current && !readOnly) {
      await flushSave();
    }
    onBack();
  };

  const addCustomLink = () => {
    const nextLinks: ExternalLink[] = [
      ...(draft.links || []),
      { id: uid('link'), label: '', url: '' },
    ];
    updateDraft({ ...draft, links: nextLinks });
  };

  const updateCustomLink = (id: string, field: 'label' | 'url', value: string) => {
    updateDraft({
      ...draft,
      links: (draft.links || []).map((l) => (l.id === id ? { ...l, [field]: value } : l)),
    });
  };

  const removeCustomLink = (id: string) => {
    updateDraft({
      ...draft,
      links: (draft.links || []).filter((l) => l.id !== id),
    });
  };

  const redirectButtons: Array<{
    key: 'colabUrl' | 'driveUrl' | 'githubUrl' | 'overleafUrl';
    label: string;
    icon: React.ReactNode;
    placeholder: string;
  }> = [
    {
      key: 'colabUrl',
      label: 'Open Google Colab',
      icon: <Sparkles className="h-3.5 w-3.5" />,
      placeholder: 'https://colab.research.google.com/drive/...',
    },
    {
      key: 'driveUrl',
      label: 'Open Google Drive',
      icon: <HardDrive className="h-3.5 w-3.5" />,
      placeholder: 'https://drive.google.com/drive/folders/...',
    },
    {
      key: 'githubUrl',
      label: 'Open GitHub',
      icon: <FolderGit2 className="h-3.5 w-3.5" />,
      placeholder: 'https://github.com/...',
    },
    {
      key: 'overleafUrl',
      label: 'Open Overleaf',
      icon: <FileText className="h-3.5 w-3.5" />,
      placeholder: 'https://www.overleaf.com/project/...',
    },
  ];

  const handleExportPaperOrchestra = () => {
    const trackName = tracks.find((t) => t.id === draft.trackId)?.name || 'Unassigned Track';
    const slug = (draft.code || draft.id || 'paper').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const sections = [
      `# ${draft.title || 'Untitled Paper'}`,
      '',
      `- **Paper Code:** ${draft.code || 'N/A'}`,
      `- **Track:** ${trackName}`,
      `- **Status:** ${draft.status}`,
      `- **Target Venue:** ${draft.targetVenue || 'TBD'}`,
      `- **Paper / arXiv URL:** ${draft.paperUrl || 'N/A'}`,
      `- **Benchmark:** ${draft.benchmarkName || 'N/A'} (${draft.benchmarkUrl || 'N/A'})`,
      '',
      '## Dataset & Auditing Notes',
      draft.datasetNotes?.trim() || '_No dataset notes recorded yet._',
      '',
      '## Methodology & Idea Notes',
      draft.methodologyNotes?.trim() || '_No methodology notes recorded yet._',
      '',
      '## Experimental Log (`benchmark_results.json`)',
      '```json',
      JSON.stringify(draft.benchmark, null, 2),
      '```',
      '',
      '## Run with PaperOrchestra',
      'Save this file into a folder (e.g. `raw_materials/idea.md`), then run:',
      '```bash',
      `python paper_writing_cli.py \\`,
      `  --raw_materials_dir ./raw_materials \\`,
      `  --latex_template_dir templates/cvpr2025 \\`,
      `  --output_dir ./outputs/${slug} \\`,
      `  --use_plotting true`,
      '```',
      '',
    ].join('\n');

    const blob = new Blob([sections], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-paper-orchestra-materials.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportBenchmarkJson = () => {
    const slug = (draft.code || draft.id || 'paper').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const blob = new Blob([JSON.stringify(draft.benchmark, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-benchmark.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => void handleBackClick()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-primary hover:text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Tracks &amp; Papers
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] text-muted">
            Updated {formatDateTime(draft.updatedAt)}
          </span>
          <DownloadMenuButton
            magnetic
            origin="top right"
            buttonLabel="Download"
            options={[
              {
                id: 'md',
                label: 'PaperOrchestra Bundle',
                ext: '.md',
                description: 'Notes + benchmark JSON for writing',
                onDownload: handleExportPaperOrchestra,
              },
              {
                id: 'json',
                label: 'Benchmark Data',
                ext: '.json',
                description: 'Raw experiment runs & metrics',
                onDownload: handleExportBenchmarkJson,
              },
            ]}
            className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
          />
          {!readOnly && (
            <>
              <MagneticButton
                type="button"
                shimmer
                onClick={() => void flushSave()}
                className="ink-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition"
              >
                {saveState === 'saving' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : saveState === 'saved' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                {saveState === 'saving'
                  ? 'Saving to Supabase...'
                  : saveState === 'saved'
                    ? 'Synced to Supabase'
                    : 'Save Changes'}
              </MagneticButton>
              <ConfirmDeleteButton
                itemTitle={draft.title || draft.code || 'this paper'}
                itemType="paper"
                label="Delete"
                title="Delete paper"
                onConfirm={() => onDeletePaper(paper.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-borderc bg-surface px-2.5 py-1.5 text-xs font-medium text-muted hover:border-accent hover:text-accent"
              />
            </>
          )}
        </div>
      </div>

      {saveError && (
        <div className="rounded-xl border border-accent/50 bg-accent/10 px-4 py-2.5 text-xs text-ink flex items-center justify-between gap-3">
          <span>Failed to sync paper to Supabase: {saveError}</span>
          <button
            type="button"
            onClick={() => void flushSave()}
            className="rounded-md border border-borderc bg-surface px-2.5 py-1 font-semibold hover:border-primary"
          >
            Retry Save
          </button>
        </div>
      )}

      {/* Ref #6 — ui.aceternity.com Tracing Beam Paper Lifecycle Pipeline */}
      <section className="mclm-card px-4 py-3">
        <div className="mb-1 flex items-center justify-between">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-tertiary">
            Paper Pipeline · Tracing Beam
          </span>
          <span className="font-mono text-[10px] text-ink-accent">
            {draft.status}
          </span>
        </div>
        <TracingBeamSteps
          steps={PAPER_STATUSES}
          activeStep={draft.status}
          disabled={readOnly}
          onSelectStep={(step) => updateDraft({ ...draft, status: step as PaperStatus })}
        />
      </section>

      {/* Metadata & External Redirects Card */}
      <section className="mclm-card p-5 space-y-5">
        <fieldset disabled={readOnly} className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <label className="md:col-span-2 space-y-1 text-xs">
            <span className="font-medium text-muted">Paper Code</span>
            <input
              type="text"
              value={draft.code}
              onChange={(e) => updateDraft({ ...draft, code: e.target.value })}
              placeholder="Paper-1"
              className="mclm-input w-full px-3 py-2 font-mono"
            />
          </label>

          <label className="md:col-span-6 space-y-1 text-xs">
            <span className="font-medium text-muted">Paper Title (Optional)</span>
            <input
              type="text"
              value={draft.title}
              onChange={(e) => updateDraft({ ...draft, title: e.target.value })}
              placeholder="Untitled Paper"
              className="mclm-input w-full px-3 py-2 font-heading text-sm font-semibold"
            />
          </label>

          <label className="md:col-span-4 space-y-1 text-xs">
            <span className="font-medium text-muted">Status</span>
            <select
              value={draft.status}
              onChange={(e) => updateDraft({ ...draft, status: e.target.value as PaperStatus })}
              className="mclm-input w-full px-3 py-2"
            >
              {PAPER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="md:col-span-4 space-y-1 text-xs">
            <span className="font-medium text-muted">Track</span>
            <select
              value={draft.trackId}
              onChange={(e) => updateDraft({ ...draft, trackId: e.target.value })}
              className="mclm-input w-full px-3 py-2"
            >
              <option value="">Unassigned Track</option>
              {tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name || t.id}
                </option>
              ))}
            </select>
          </label>

          <label className="md:col-span-4 space-y-1 text-xs">
            <span className="font-medium text-muted">Target Venue</span>
            <input
              type="text"
              value={draft.targetVenue}
              onChange={(e) => updateDraft({ ...draft, targetVenue: e.target.value })}
              placeholder="e.g. EMNLP / ACL / COLING"
              className="mclm-input w-full px-3 py-2"
            />
          </label>

          <label className="md:col-span-4 space-y-1 text-xs">
            <span className="font-medium text-muted">Paper / arXiv URL</span>
            <div className="flex gap-1.5">
              <input
                type="url"
                value={draft.paperUrl}
                onChange={(e) => updateDraft({ ...draft, paperUrl: e.target.value })}
                placeholder="https://arxiv.org/abs/..."
                className="mclm-input w-full px-3 py-2 font-mono text-xs"
              />
              {draft.paperUrl?.trim() && (
                <a
                  href={normalizeExternalUrl(draft.paperUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center justify-center rounded-lg border border-borderc bg-surface-alt px-2.5 text-primary hover:border-primary"
                  title="Open Paper URL"
                >
                  <ExternalLinkIcon className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </label>

          <label className="md:col-span-6 space-y-1 text-xs">
            <span className="font-medium text-muted">Benchmark Name</span>
            <input
              type="text"
              value={draft.benchmarkName}
              onChange={(e) => updateDraft({ ...draft, benchmarkName: e.target.value })}
              placeholder="e.g. HalluLens"
              className="mclm-input w-full px-3 py-2"
            />
          </label>

          <label className="md:col-span-6 space-y-1 text-xs">
            <span className="font-medium text-muted">Benchmark URL</span>
            <div className="flex gap-1.5">
              <input
                type="url"
                value={draft.benchmarkUrl}
                onChange={(e) => updateDraft({ ...draft, benchmarkUrl: e.target.value })}
                placeholder="https://aclanthology.org/..."
                className="mclm-input w-full px-3 py-2 font-mono text-xs"
              />
              {draft.benchmarkUrl?.trim() && (
                <a
                  href={normalizeExternalUrl(draft.benchmarkUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center justify-center rounded-lg border border-borderc bg-surface-alt px-2.5 text-primary hover:border-primary"
                  title="Open Benchmark URL"
                >
                  <ExternalLinkIcon className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </label>
        </fieldset>

        {/* External Redirect Buttons */}
        <div className="border-t border-borderc pt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              External Workspace Redirects
            </span>
            {!readOnly && (
              <button
                type="button"
                onClick={() => setEditingRedirectUrls((v) => !v)}
                className="text-xs font-medium text-primary hover:underline"
              >
                {editingRedirectUrls ? 'Hide URL Inputs' : 'Edit Redirect URLs'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {redirectButtons.map((btn) => {
              const rawUrl = draft[btn.key] || '';
              const hasUrl = Boolean(rawUrl.trim());
              return hasUrl ? (
                <a
                  key={btn.key}
                  href={normalizeExternalUrl(rawUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary hover:text-ink-void"
                >
                  {btn.icon}
                  <span>{btn.label}</span>
                  <ExternalLinkIcon className="h-3 w-3 opacity-70" />
                </a>
              ) : readOnly ? (
                <span
                  key={btn.key}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-borderc bg-surface-alt px-3 py-1.5 text-xs font-medium text-muted opacity-65"
                >
                  {btn.icon}
                  <span>{btn.label} (Not Set)</span>
                </span>
              ) : (
                <button
                  key={btn.key}
                  type="button"
                  onClick={() => setEditingRedirectUrls(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-borderc bg-surface-alt px-3 py-1.5 text-xs font-medium text-muted hover:border-primary hover:text-primary"
                >
                  {btn.icon}
                  <span>{btn.label} (Set URL)</span>
                </button>
              );
            })}
          </div>

          {!readOnly && editingRedirectUrls && (
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-borderc bg-surface-alt/60 p-3 md:grid-cols-2">
              {redirectButtons.map((btn) => (
                <label key={btn.key} className="space-y-1 text-xs">
                  <span className="font-medium text-muted">{btn.label} URL</span>
                  <input
                    type="url"
                    value={draft[btn.key] || ''}
                    onChange={(e) => updateDraft({ ...draft, [btn.key]: e.target.value })}
                    placeholder={btn.placeholder}
                    className="mclm-input w-full px-2.5 py-1.5 font-mono text-xs"
                  />
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Custom Links CRUD */}
        <div className="border-t border-borderc pt-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
              <Link2 className="h-3.5 w-3.5 text-primary" />
              Additional Links
            </span>
            {!readOnly && (
              <button
                type="button"
                onClick={addCustomLink}
                className="inline-flex items-center gap-1 rounded-md border border-borderc px-2.5 py-1 text-xs font-medium text-ink hover:border-primary hover:text-primary"
              >
                <Plus className="h-3 w-3" /> Add Link
              </button>
            )}
          </div>

          {(draft.links || []).length > 0 && (
            <div className="space-y-2">
              {(draft.links || []).map((link) => (
                <div key={link.id} className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    readOnly={readOnly}
                    value={link.label}
                    onChange={(e) => updateCustomLink(link.id, 'label', e.target.value)}
                    placeholder="Label (optional)"
                    className="mclm-input flex-1 min-w-[140px] px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="url"
                    readOnly={readOnly}
                    value={link.url}
                    onChange={(e) => updateCustomLink(link.id, 'url', e.target.value)}
                    placeholder="https://..."
                    className="mclm-input flex-[2] min-w-[200px] px-2.5 py-1.5 font-mono text-xs"
                  />
                  {link.url?.trim() && (
                    <a
                      href={normalizeExternalUrl(link.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-borderc p-1.5 text-primary hover:border-primary"
                    >
                      <ExternalLinkIcon className="h-3.5 w-3.5" />
                    </a>
                  )}
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => removeCustomLink(link.id)}
                      className="rounded-lg border border-borderc p-1.5 text-muted hover:border-accent hover:text-accent"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Dataset & Methodology Notes */}
      <section className="mclm-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-primary" />
            <h3 className="font-heading text-base font-bold text-ink">
              Dataset &amp; Methodology Notes
            </h3>
          </div>
          {!readOnly && (
            <TapPillGlide<'preview' | 'edit'>
              layoutId="paper-notes-mode-pill"
              ariaLabel="Notes view mode"
              value={notesMode}
              onChange={async (next) => {
                if (next === 'preview' && dirtyRef.current) await flushSave();
                setNotesMode(next);
              }}
              tabs={[
                { value: 'preview', label: 'Preview' },
                { value: 'edit', label: 'Edit Markdown' },
              ]}
            />
          )}
        </div>

        {!readOnly && notesMode === 'edit' ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-muted">Dataset &amp; Audit Notes</span>
              <textarea
                rows={6}
                value={draft.datasetNotes}
                onChange={(e) => updateDraft({ ...draft, datasetNotes: e.target.value })}
                placeholder="Dataset slices, Drive paths, audit rules..."
                className="mclm-input w-full p-3 font-mono text-xs"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-muted">Methodology &amp; Ablation Notes</span>
              <textarea
                rows={6}
                value={draft.methodologyNotes}
                onChange={(e) => updateDraft({ ...draft, methodologyNotes: e.target.value })}
                placeholder="Baseline resurrection steps, modifications, model configs..."
                className="mclm-input w-full p-3 font-mono text-xs"
              />
            </label>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-borderc bg-surface-alt/40 p-4">
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                Dataset &amp; Audit
              </div>
              <MarkdownLite content={draft.datasetNotes} />
            </div>
            <div className="rounded-xl border border-borderc bg-surface-alt/40 p-4">
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                Methodology &amp; Ablations
              </div>
              <MarkdownLite content={draft.methodologyNotes} />
            </div>
          </div>
        )}
      </section>

      {/* Comparison & Benchmark Dashboard */}
      <BenchmarkDashboard
        paperId={draft.id}
        benchmark={draft.benchmark || { paper_id: draft.id, dataset: '', seeds: [], runs: [] }}
        theme={theme}
        readOnly={readOnly}
        onUpdateBenchmark={handleBenchmarkUpdate}
      />
    </div>
  );
};
