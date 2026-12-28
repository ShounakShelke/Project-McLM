import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart,
  Bar,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Check,
  Edit3,
  Plus,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmDeleteButton } from './ui/ActionDialogs';
import type {
  BenchmarkRun,
  BenchmarkSuite,
  ImportedBenchmarkJson,
  ThemeMode,
} from '../types';
import { fmtMetric, uid } from '../utils/helpers';

interface BenchmarkDashboardProps {
  paperId: string;
  benchmark: BenchmarkSuite;
  theme: ThemeMode;
  readOnly?: boolean;
  onUpdateBenchmark: (next: BenchmarkSuite) => Promise<void>;
}

const EMPTY_RUN: Omit<BenchmarkRun, 'id'> = {
  name: '',
  auroc_mean: null,
  auroc_std: null,
  f1_mean: null,
  f1_std: null,
  precision: null,
  recall: null,
  latency_ms: null,
  p_value_vs_baseline: null,
  notes: '',
};

function parseNum(val: string): number | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export const BenchmarkDashboard: React.FC<BenchmarkDashboardProps> = ({
  paperId,
  benchmark,
  theme,
  readOnly = false,
  onUpdateBenchmark,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importOk, setImportOk] = useState<string | null>(null);
  const [editingMeta, setEditingMeta] = useState(false);
  const [datasetInput, setDatasetInput] = useState(benchmark.dataset || '');
  const [seedsInput, setSeedsInput] = useState((benchmark.seeds || []).join(', '));

  const [editingRunId, setEditingRunId] = useState<string | null>(null);
  const [runDraft, setRunDraft] = useState<Omit<BenchmarkRun, 'id'>>(EMPTY_RUN);
  const [showRunModal, setShowRunModal] = useState(false);

  const runs = benchmark.runs || [];

  const palette = useMemo(
    () =>
      theme === 'dark'
        ? ['#638CFF', '#34D399', '#FBBF24', '#FB7185']
        : theme === 'eink'
          ? ['#D9D4C8', '#8FB39B', '#C7926A', '#9FA8B2']
          : ['#B7202E', '#ED1C24', '#1F2937', '#D97706'],
    [theme]
  );

  // Build Recharts grouped bar chart data: 1 category per metric, 1 bar per run
  const chartData = useMemo(() => {
    if (runs.length === 0) return [];
    const metrics: Array<{ key: keyof BenchmarkRun; label: string }> = [
      { key: 'auroc_mean', label: 'AUROC' },
      { key: 'f1_mean', label: 'F1' },
      { key: 'precision', label: 'Precision' },
      { key: 'recall', label: 'Recall' },
    ];
    return metrics.map((m) => {
      const row: Record<string, string | number> = { metric: m.label };
      runs.forEach((r, idx) => {
        const label = r.name?.trim() || `Run ${idx + 1}`;
        const rawVal = r[m.key];
        row[label] = typeof rawVal === 'number' && Number.isFinite(rawVal) ? Number(rawVal.toFixed(4)) : 0;
      });
      return row;
    });
  }, [runs]);

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    setImportOk(null);
    try {
      const text = await file.text();
      const rawParsed = JSON.parse(text) as ImportedBenchmarkJson & {
        benchmark?: ImportedBenchmarkJson;
      };
      const parsed: ImportedBenchmarkJson =
        Array.isArray(rawParsed?.runs)
          ? rawParsed
          : rawParsed?.benchmark && Array.isArray(rawParsed.benchmark.runs)
            ? rawParsed.benchmark
            : rawParsed;

      if (!parsed || !Array.isArray(parsed.runs)) {
        throw new Error('Expected JSON with a "runs" array (or { benchmark: { runs: [...] } }).');
      }

      const toFinite = (v: unknown): number | null => {
        if (v === null || v === undefined || v === '') return null;
        const n = Number(v);
        return Number.isFinite(n) ? n : null;
      };

      const importedRuns: BenchmarkRun[] = parsed.runs.map((r, idx) => ({
        id: uid('run'),
        name: r.name || `Run ${idx + 1}`,
        auroc_mean: toFinite(r.auroc_mean),
        auroc_std: toFinite(r.auroc_std),
        f1_mean: toFinite(r.f1_mean),
        f1_std: toFinite(r.f1_std),
        precision: toFinite(r.precision),
        recall: toFinite(r.recall),
        latency_ms: toFinite(r.latency_ms),
        p_value_vs_baseline: toFinite(r.p_value_vs_baseline),
        notes: typeof r.notes === 'string' ? r.notes : '',
      }));

      const next: BenchmarkSuite = {
        paper_id: parsed.paper_id || paperId,
        dataset: parsed.dataset || benchmark.dataset || '',
        seeds: Array.isArray(parsed.seeds)
          ? parsed.seeds.map((s) => Number(s)).filter((n) => Number.isFinite(n))
          : benchmark.seeds || [],
        model: parsed.model || benchmark.model || '',
        verifier: parsed.verifier || benchmark.verifier || '',
        hardware: parsed.hardware || benchmark.hardware || '',
        samples_raw: toFinite(parsed.samples_raw) ?? benchmark.samples_raw ?? null,
        samples_audited: toFinite(parsed.samples_audited) ?? benchmark.samples_audited ?? null,
        samples_removed: toFinite(parsed.samples_removed) ?? benchmark.samples_removed ?? null,
        bootstrap_iterations:
          toFinite(parsed.bootstrap_iterations) ?? benchmark.bootstrap_iterations ?? null,
        generated_at: parsed.generated_at || benchmark.generated_at || '',
        notes: parsed.notes || benchmark.notes || '',
        importedAt: new Date().toISOString(),
        source_filename: file.name,
        runs: importedRuns,
      };
      setDatasetInput(next.dataset || '');
      setSeedsInput((next.seeds || []).join(', '));
      await onUpdateBenchmark(next);
      setImportOk(
        `Saved permanently to database: ${importedRuns.length} benchmark runs from ${file.name}.`
      );
    } catch (err) {
      setImportError(
        err instanceof Error ? `Failed to save benchmark JSON: ${err.message}` : String(err)
      );
    }
  };

  const handleSaveMeta = async () => {
    const parsedSeeds = seedsInput
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n));
    await onUpdateBenchmark({
      ...benchmark,
      paper_id: benchmark.paper_id || paperId,
      dataset: datasetInput,
      seeds: parsedSeeds,
    });
    setEditingMeta(false);
  };

  const openAddRun = () => {
    setEditingRunId(null);
    setRunDraft({ ...EMPTY_RUN });
    setShowRunModal(true);
  };

  const openEditRun = (run: BenchmarkRun) => {
    setEditingRunId(run.id);
    setRunDraft({
      name: run.name,
      auroc_mean: run.auroc_mean ?? null,
      auroc_std: run.auroc_std ?? null,
      f1_mean: run.f1_mean ?? null,
      f1_std: run.f1_std ?? null,
      precision: run.precision ?? null,
      recall: run.recall ?? null,
      latency_ms: run.latency_ms ?? null,
      p_value_vs_baseline: run.p_value_vs_baseline ?? null,
      notes: run.notes || '',
    });
    setShowRunModal(true);
  };

  const handleSaveRun = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextRun: BenchmarkRun = {
      id: editingRunId || uid('run'),
      ...runDraft,
    };
    const nextRuns = editingRunId
      ? runs.map((r) => (r.id === editingRunId ? nextRun : r))
      : [...runs, nextRun];
    await onUpdateBenchmark({
      ...benchmark,
      paper_id: benchmark.paper_id || paperId,
      runs: nextRuns,
    });
    setShowRunModal(false);
  };

  const handleDeleteRun = async (runId: string) => {
    await onUpdateBenchmark({
      ...benchmark,
      runs: runs.filter((r) => r.id !== runId),
    });
  };

  const baseline = runs[0];

  return (
    <section className="mclm-card p-5 space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            <h3 className="font-heading text-base font-bold text-ink">
              Comparison &amp; Benchmark Dashboard
            </h3>
            {runs.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-positive/40 bg-positive/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-positive">
                <Check className="h-3 w-3" />
                Saved in DB · {benchmark.source_filename || `${runs.length} runs`}
              </span>
            )}
          </div>
          {!editingMeta ? (
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
              <span>
                Dataset:{' '}
                <strong className="font-mono text-ink">
                  {benchmark.dataset?.trim() || 'Not specified'}
                </strong>
              </span>
              <span>·</span>
              <span>
                Seeds:{' '}
                <strong className="font-mono text-ink">
                  {benchmark.seeds && benchmark.seeds.length > 0
                    ? `[${benchmark.seeds.join(', ')}]`
                    : '—'}
                </strong>
              </span>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setDatasetInput(benchmark.dataset || '');
                    setSeedsInput((benchmark.seeds || []).join(', '));
                    setEditingMeta(true);
                  }}
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  <Edit3 className="h-3 w-3" /> Edit
                </button>
              )}
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={datasetInput}
                onChange={(e) => setDatasetInput(e.target.value)}
                placeholder="Dataset label (optional)"
                className="mclm-input px-2.5 py-1 text-xs"
              />
              <input
                type="text"
                value={seedsInput}
                onChange={(e) => setSeedsInput(e.target.value)}
                placeholder="Seeds e.g. 42, 101, 2026"
                className="mclm-input px-2.5 py-1 font-mono text-xs"
              />
              <button
                type="button"
                onClick={handleSaveMeta}
                className="ink-btn-primary inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold"
              >
                <Check className="h-3 w-3" /> Save
              </button>
              <button
                type="button"
                onClick={() => setEditingMeta(false)}
                className="rounded-md border border-borderc px-2 py-1 text-xs text-muted"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="ink-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition"
            >
              <Upload className="h-3.5 w-3.5" />
              Import benchmark_results.json
            </button>
            <button
              type="button"
              onClick={openAddRun}
              className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface-alt px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-primary hover:text-primary"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Run
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportJson}
              className="hidden"
            />
          </div>
        )}
      </div>

      {importOk && (
        <div className="rounded-lg border border-positive/40 bg-positive/10 px-3 py-2 text-xs text-ink">
          {importOk}
        </div>
      )}
      {importError && (
        <div className="rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-xs text-ink">
          {importError}
        </div>
      )}

      {(benchmark.model ||
        benchmark.hardware ||
        benchmark.verifier ||
        benchmark.samples_raw !== undefined && benchmark.samples_raw !== null ||
        benchmark.notes) && (
        <div className="rounded-xl border border-borderc bg-surface-alt/50 p-3.5 space-y-2 text-xs">
          <div className="flex flex-wrap gap-2 font-mono text-[11px]">
            {benchmark.model && (
              <span className="rounded-md border border-borderc bg-surface px-2 py-1 text-ink">
                Model: <strong className="text-primary">{benchmark.model}</strong>
              </span>
            )}
            {benchmark.hardware && (
              <span className="rounded-md border border-borderc bg-surface px-2 py-1 text-ink">
                Hardware: <strong>{benchmark.hardware}</strong>
              </span>
            )}
            {benchmark.samples_raw !== null && benchmark.samples_raw !== undefined && (
              <span className="rounded-md border border-borderc bg-surface px-2 py-1 text-ink">
                Audit: <strong>{benchmark.samples_audited ?? '—'}</strong>/{benchmark.samples_raw} kept
                {benchmark.samples_removed !== null && benchmark.samples_removed !== undefined
                  ? ` (-${benchmark.samples_removed})`
                  : ''}
              </span>
            )}
            {benchmark.bootstrap_iterations !== null &&
              benchmark.bootstrap_iterations !== undefined && (
                <span className="rounded-md border border-borderc bg-surface px-2 py-1 text-ink">
                  Bootstrap: <strong>{benchmark.bootstrap_iterations} iters</strong>
                </span>
              )}
          </div>
          {benchmark.verifier && (
            <div className="text-muted">
              Verifier: <span className="font-mono text-ink">{benchmark.verifier}</span>
            </div>
          )}
          {benchmark.notes && (
            <div className="text-muted leading-relaxed">{benchmark.notes}</div>
          )}
        </div>
      )}

      {runs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-borderc bg-surface-alt/60 p-6 text-center">
          <p className="text-sm font-medium text-ink">No benchmark runs recorded yet.</p>
          <p className="mt-1 text-xs text-muted">
            Import <code className="font-mono">benchmark_results.json</code> from Colab/Track-1 or add a manual run to visualize AUROC, F1, Precision, Recall, Latency &amp; p-values.
          </p>
        </div>
      ) : (
        <>
          {/* Recharts Grouped Bar Chart */}
          <div className="h-72 w-full rounded-xl border border-borderc bg-surface-alt/40 p-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={
                    theme === 'dark'
                      ? 'rgba(255, 255, 255, 0.07)'
                      : theme === 'eink'
                        ? 'rgba(235, 230, 220, 0.12)'
                        : '#E5E7EB'
                  }
                />
                <XAxis
                  dataKey="metric"
                  tick={{
                    fill: theme === 'dark' ? '#9BA3B5' : theme === 'eink' ? '#ACA79B' : '#4B5563',
                    fontSize: 12,
                  }}
                />
                <YAxis
                  domain={[0, 1]}
                  tick={{
                    fill: theme === 'dark' ? '#9BA3B5' : theme === 'eink' ? '#ACA79B' : '#4B5563',
                    fontSize: 11,
                  }}
                />
                <Tooltip
                  cursor={{ fill: 'var(--ink-accent-glow)' }}
                  contentStyle={{
                    backgroundColor:
                      theme === 'dark' ? '#0B0D13' : theme === 'eink' ? '#1C1C1A' : '#FFFFFF',
                    borderColor:
                      theme === 'dark'
                        ? 'rgba(255,255,255,0.14)'
                        : theme === 'eink'
                          ? 'rgba(235,230,220,0.2)'
                          : '#E5E7EB',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                    color:
                      theme === 'dark' ? '#F4F6FB' : theme === 'eink' ? '#EBE6DC' : '#111827',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                {runs.map((run, idx) => {
                  const key = run.name?.trim() || `Run ${idx + 1}`;
                  return (
                    <Bar
                      key={run.id}
                      dataKey={key}
                      fill={palette[idx % palette.length]}
                      radius={[4, 4, 0, 0]}
                    />
                  );
                })}
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Metrics Comparison Table */}
          <div className="overflow-x-auto rounded-xl border border-borderc">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-borderc bg-surface-alt text-[11px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-3 py-2.5">Run</th>
                  <th className="px-3 py-2.5">AUROC (Mean ± Std)</th>
                  <th className="px-3 py-2.5">F1 (Mean ± Std)</th>
                  <th className="px-3 py-2.5">Precision</th>
                  <th className="px-3 py-2.5">Recall</th>
                  <th className="px-3 py-2.5">Latency (ms)</th>
                  <th className="px-3 py-2.5">p-value</th>
                  {!readOnly && <th className="px-3 py-2.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-borderc">
                {runs.map((run, idx) => {
                  const aurocDelta =
                    idx > 0 &&
                    typeof run.auroc_mean === 'number' &&
                    typeof baseline?.auroc_mean === 'number'
                      ? run.auroc_mean - baseline.auroc_mean
                      : null;
                  const f1Delta =
                    idx > 0 &&
                    typeof run.f1_mean === 'number' &&
                    typeof baseline?.f1_mean === 'number'
                      ? run.f1_mean - baseline.f1_mean
                      : null;

                  return (
                    <tr key={run.id} className="hover:bg-surface-alt/50">
                      <td className="px-3 py-2.5 font-medium text-ink">
                        <div>{run.name?.trim() || `Untitled Run ${idx + 1}`}</div>
                        {run.notes && (
                          <div className="text-[11px] text-muted">{run.notes}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-ink">
                        <span>{fmtMetric(run.auroc_mean, 4)}</span>
                        {run.auroc_std !== null && run.auroc_std !== undefined && (
                          <span className="text-muted"> ± {fmtMetric(run.auroc_std, 4)}</span>
                        )}
                        {aurocDelta !== null && (
                          <span
                            className={`ml-1.5 rounded px-1 py-0.5 text-[10px] font-semibold ${
                              aurocDelta >= 0
                                ? 'bg-positive/15 text-positive'
                                : 'bg-accent/15 text-accent'
                            }`}
                          >
                            {aurocDelta >= 0 ? '+' : ''}
                            {aurocDelta.toFixed(3)}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-ink">
                        <span>{fmtMetric(run.f1_mean, 4)}</span>
                        {run.f1_std !== null && run.f1_std !== undefined && (
                          <span className="text-muted"> ± {fmtMetric(run.f1_std, 4)}</span>
                        )}
                        {f1Delta !== null && (
                          <span
                            className={`ml-1.5 rounded px-1 py-0.5 text-[10px] font-semibold ${
                              f1Delta >= 0
                                ? 'bg-positive/15 text-positive'
                                : 'bg-accent/15 text-accent'
                            }`}
                          >
                            {f1Delta >= 0 ? '+' : ''}
                            {f1Delta.toFixed(3)}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-ink">
                        {fmtMetric(run.precision, 4)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-ink">
                        {fmtMetric(run.recall, 4)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-ink">
                        {run.latency_ms !== null && run.latency_ms !== undefined
                          ? `${run.latency_ms.toFixed(1)}`
                          : '—'}
                      </td>
                      <td className="px-3 py-2.5 font-mono">
                        {run.p_value_vs_baseline !== null &&
                        run.p_value_vs_baseline !== undefined ? (
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              run.p_value_vs_baseline < 0.05
                                ? 'bg-positive/15 text-positive'
                                : 'bg-surface-alt text-muted'
                            }`}
                          >
                            p={run.p_value_vs_baseline.toFixed(4)}
                          </span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      {!readOnly && (
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditRun(run)}
                              className="rounded p-1 text-muted hover:bg-surface-alt hover:text-primary"
                              title="Edit run"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <ConfirmDeleteButton
                              iconOnly
                              itemTitle={run.name || 'this benchmark run'}
                              itemType="benchmark run"
                              title="Delete run"
                              onConfirm={() => handleDeleteRun(run.id)}
                              className="rounded p-1 text-muted hover:bg-surface-alt hover:text-accent inline-flex items-center"
                            />
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Add / Edit Benchmark Run Modal (All fields optional) */}
      {showRunModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveRun}
            className="mclm-card w-full max-w-lg p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-heading text-base font-bold text-ink">
                {editingRunId ? 'Edit Benchmark Run' : 'New Benchmark Run'}
              </h4>
              <button
                type="button"
                onClick={() => setShowRunModal(false)}
                className="rounded p-1 text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-muted">All fields are optional — save partial results anytime.</p>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="col-span-2 space-y-1">
                <span className="font-medium text-muted">Run Name</span>
                <input
                  type="text"
                  value={runDraft.name}
                  onChange={(e) => setRunDraft({ ...runDraft, name: e.target.value })}
                  placeholder="e.g. Baseline (FactSelfCheck Triple)"
                  className="mclm-input w-full px-3 py-2"
                />
              </label>

              <label className="space-y-1">
                <span className="font-medium text-muted">AUROC Mean</span>
                <input
                  type="number"
                  step="any"
                  value={runDraft.auroc_mean ?? ''}
                  onChange={(e) =>
                    setRunDraft({ ...runDraft, auroc_mean: parseNum(e.target.value) })
                  }
                  className="mclm-input w-full px-3 py-2 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-muted">AUROC Std</span>
                <input
                  type="number"
                  step="any"
                  value={runDraft.auroc_std ?? ''}
                  onChange={(e) =>
                    setRunDraft({ ...runDraft, auroc_std: parseNum(e.target.value) })
                  }
                  className="mclm-input w-full px-3 py-2 font-mono"
                />
              </label>

              <label className="space-y-1">
                <span className="font-medium text-muted">F1 Mean</span>
                <input
                  type="number"
                  step="any"
                  value={runDraft.f1_mean ?? ''}
                  onChange={(e) =>
                    setRunDraft({ ...runDraft, f1_mean: parseNum(e.target.value) })
                  }
                  className="mclm-input w-full px-3 py-2 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-muted">F1 Std</span>
                <input
                  type="number"
                  step="any"
                  value={runDraft.f1_std ?? ''}
                  onChange={(e) =>
                    setRunDraft({ ...runDraft, f1_std: parseNum(e.target.value) })
                  }
                  className="mclm-input w-full px-3 py-2 font-mono"
                />
              </label>

              <label className="space-y-1">
                <span className="font-medium text-muted">Precision</span>
                <input
                  type="number"
                  step="any"
                  value={runDraft.precision ?? ''}
                  onChange={(e) =>
                    setRunDraft({ ...runDraft, precision: parseNum(e.target.value) })
                  }
                  className="mclm-input w-full px-3 py-2 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-muted">Recall</span>
                <input
                  type="number"
                  step="any"
                  value={runDraft.recall ?? ''}
                  onChange={(e) =>
                    setRunDraft({ ...runDraft, recall: parseNum(e.target.value) })
                  }
                  className="mclm-input w-full px-3 py-2 font-mono"
                />
              </label>

              <label className="space-y-1">
                <span className="font-medium text-muted">Latency (ms)</span>
                <input
                  type="number"
                  step="any"
                  value={runDraft.latency_ms ?? ''}
                  onChange={(e) =>
                    setRunDraft({ ...runDraft, latency_ms: parseNum(e.target.value) })
                  }
                  className="mclm-input w-full px-3 py-2 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-muted">p-value vs Baseline</span>
                <input
                  type="number"
                  step="any"
                  value={runDraft.p_value_vs_baseline ?? ''}
                  onChange={(e) =>
                    setRunDraft({
                      ...runDraft,
                      p_value_vs_baseline: parseNum(e.target.value),
                    })
                  }
                  className="mclm-input w-full px-3 py-2 font-mono"
                />
              </label>

              <label className="col-span-2 space-y-1">
                <span className="font-medium text-muted">Notes</span>
                <input
                  type="text"
                  value={runDraft.notes ?? ''}
                  onChange={(e) => setRunDraft({ ...runDraft, notes: e.target.value })}
                  placeholder="Optional ablation or hardware note"
                  className="mclm-input w-full px-3 py-2"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRunModal(false)}
                className="rounded-lg border border-borderc px-3 py-1.5 text-xs font-medium text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="ink-btn-primary rounded-lg px-4 py-1.5 text-xs font-semibold"
              >
                Save Run
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
