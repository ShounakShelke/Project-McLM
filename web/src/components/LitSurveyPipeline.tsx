import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  Plus,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import type { LiteratureDraft, Paper, Survey } from '../types';
import {
  downloadBibtex,
  downloadCsv,
  downloadDocxFromText,
  downloadLatex,
  downloadMarkdown,
  downloadPdfFromText,
  downloadStandaloneHtmlReport,
} from '../utils/documentExporters';
import { compileMarkdownToAcademicHtml } from '../utils/latexRenderer';
import {
  appendPapersToDraft,
  generateComparativeCsv,
  synthesizeLiteratureDraft,
} from '../utils/litSurveyEngine';

interface LitSurveyPipelineProps {
  papers: Paper[];
  surveys: Survey[];
  drafts: LiteratureDraft[];
  readOnly: boolean;
  onSaveDraft: (draft: LiteratureDraft) => Promise<void>;
  onDeleteDraft: (id: string) => Promise<void>;
  onOpenInStudio: (draft: LiteratureDraft) => void;
}

type PreviewTab = 'markdown' | 'latex' | 'table' | 'bibtex' | 'gaps';

export const LitSurveyPipeline: React.FC<LitSurveyPipelineProps> = ({
  papers,
  surveys,
  drafts,
  readOnly,
  onSaveDraft,
  onDeleteDraft,
  onOpenInStudio,
}) => {
  const track1Papers = useMemo(
    () => papers.filter((p) => p.trackId === 'track-1' || p.code.startsWith('MRLS-') || p.code.startsWith('T1-')),
    [papers]
  );
  const track1Surveys = useMemo(
    () => surveys.filter((s) => s.trackId === 'track-1'),
    [surveys]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    track1Papers.filter((p) => p.isTopMrls).map((p) => p.id)
  );
  const [selectedSurveyIds, setSelectedSurveyIds] = useState<string[]>(() =>
    track1Surveys.map((s) => s.id)
  );
  const [title, setTitle] = useState(
    'Literature Survey: Uncertainty-Aware Fact-Level Hallucination Verification (2025–2026)'
  );
  const [targetVenue, setTargetVenue] = useState('EMNLP / ACL Findings');
  const [focusPrompt, setFocusPrompt] = useState(
    'Prioritize 2026 papers, highlight short-span triple collapse (0.3905 AUROC audit), and position Paper-1 on 4-bit quantized SLMs.'
  );
  const [activeDraftId, setActiveDraftId] = useState<string | null>(drafts[0]?.id || null);
  const [previewTab, setPreviewTab] = useState<PreviewTab>('markdown');
  const [busy, setBusy] = useState(false);

  const activeDraft = useMemo(
    () => drafts.find((d) => d.id === activeDraftId) || drafts[0] || null,
    [drafts, activeDraftId]
  );

  const togglePaper = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleGenerate = async () => {
    if (readOnly) return;
    setBusy(true);
    try {
      const chosenPapers = track1Papers.filter((p) => selectedIds.includes(p.id));
      const chosenSurveys = track1Surveys.filter((s) => selectedSurveyIds.includes(s.id));
      const draft = synthesizeLiteratureDraft(
        chosenPapers.length ? chosenPapers : track1Papers,
        chosenSurveys.length ? chosenSurveys : track1Surveys,
        {
          title: title.trim() || 'Track-1 Literature Survey (2025–2026)',
          author: 'Shounak Shelke',
          targetVenue,
          focusPrompt,
          layoutMode: 'twocolumn',
        }
      );
      await onSaveDraft(draft);
      setActiveDraftId(draft.id);
    } finally {
      setBusy(false);
    }
  };

  const handleAppendSelected = async () => {
    if (readOnly || !activeDraft) return;
    const chosenPapers = track1Papers.filter((p) => selectedIds.includes(p.id));
    const updated = appendPapersToDraft(activeDraft, chosenPapers, track1Surveys);
    await onSaveDraft(updated);
  };

  const handleDelete = async (id: string) => {
    if (readOnly) return;
    if (!window.confirm('Delete this literature survey draft?')) return;
    await onDeleteDraft(id);
    if (activeDraftId === id) setActiveDraftId(null);
  };

  return (
    <div className="space-y-4">
      <div className="mclm-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold text-ink flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Zero-API Literature Survey Pipeline
            </h2>
            <p className="text-xs text-muted mt-0.5">
              100% client-side deterministic extraction & synthesis across {track1Papers.length} Track-1 papers and {track1Surveys.length} surveys.
              {readOnly && ' (Guest Read-Only Mode)'}
            </p>
          </div>
          {!readOnly && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || track1Papers.length === 0}
                onClick={() => void handleGenerate()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 shadow-sm hover:opacity-90 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {busy ? 'Synthesizing...' : 'Generate New Draft'}
              </button>
              {activeDraft && (
                <button
                  type="button"
                  onClick={() => void handleAppendSelected()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                >
                  Append Checked Papers
                </button>
              )}
            </div>
          )}
        </div>

        {!readOnly && (
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-2.5">
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Survey Title"
                  className="mclm-input px-3 py-2 text-xs sm:col-span-2"
                />
                <input
                  value={targetVenue}
                  onChange={(e) => setTargetVenue(e.target.value)}
                  placeholder="Target Venue"
                  className="mclm-input px-3 py-2 text-xs"
                />
              </div>
              <textarea
                rows={2}
                value={focusPrompt}
                onChange={(e) => setFocusPrompt(e.target.value)}
                placeholder="Optional focus directive or research gap lens..."
                className="mclm-input w-full px-3 py-2 text-xs"
              />
            </div>

            <div className="rounded-lg border border-borderc bg-surface-alt/50 p-2.5 max-h-36 overflow-y-auto">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-semibold text-ink">
                  Source Selection ({selectedIds.length}/{track1Papers.length})
                </span>
                <div className="flex gap-1.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setSelectedIds(track1Papers.filter((p) => p.isTopMrls).map((p) => p.id))}
                    className="text-primary hover:underline"
                  >
                    Top MRLS
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds(track1Papers.map((p) => p.id))}
                    className="text-muted hover:text-ink"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="text-muted hover:text-ink"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="space-y-1">
                {track1Papers.map((p) => {
                  const checked = selectedIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => togglePaper(p.id)}
                      className="flex w-full items-center gap-1.5 rounded px-1.5 py-0.5 text-left text-[11px] hover:bg-surface"
                    >
                      {checked ? (
                        <CheckSquare className="h-3.5 w-3.5 shrink-0 text-primary" />
                      ) : (
                        <Square className="h-3.5 w-3.5 shrink-0 text-muted" />
                      )}
                      <span className="font-mono text-[10px] font-semibold text-primary shrink-0">
                        {p.code}
                      </span>
                      <span className="truncate text-ink">{p.title}</span>
                    </button>
                  );
                })}
                {track1Surveys.map((s) => {
                  const checked = selectedSurveyIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        setSelectedSurveyIds((prev) =>
                          prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                        )
                      }
                      className="flex w-full items-center gap-1.5 rounded px-1.5 py-0.5 text-left text-[11px] hover:bg-surface"
                    >
                      {checked ? (
                        <CheckSquare className="h-3.5 w-3.5 shrink-0 text-positive" />
                      ) : (
                        <Square className="h-3.5 w-3.5 shrink-0 text-muted" />
                      )}
                      <span className="font-mono text-[10px] font-semibold text-positive shrink-0">
                        {s.code || 'Survey'}
                      </span>
                      <span className="truncate text-ink">{s.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Draft list + live preview */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-3 space-y-2">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted px-1">
            Saved Drafts ({drafts.length})
          </div>
          {drafts.length === 0 ? (
            <div className="mclm-card p-4 text-xs text-muted">
              No survey drafts yet. {readOnly ? 'Switch to Admin to generate one.' : 'Click "Generate New Draft" above.'}
            </div>
          ) : (
            drafts.map((d) => (
              <div
                key={d.id}
                onClick={() => setActiveDraftId(d.id)}
                className={`mclm-card cursor-pointer p-3 transition ${
                  activeDraft?.id === d.id
                    ? 'border-primary bg-primary/5'
                    : 'hover:border-primary/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-ink">{d.title}</div>
                    <div className="mt-1 flex flex-wrap gap-1 font-mono text-[10px] text-muted">
                      <span>{d.paperIds.length} papers</span>
                      <span>·</span>
                      <span>{d.status}</span>
                    </div>
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDelete(d.id);
                      }}
                      className="text-muted hover:text-accent p-0.5"
                      title="Delete draft"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-9">
          {activeDraft ? (
            <div className="mclm-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface-alt/60 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-1">
                  {(['markdown', 'latex', 'table', 'bibtex', 'gaps'] as PreviewTab[]).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setPreviewTab(tab)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition ${
                        previewTab === tab
                          ? 'bg-primary text-white dark:text-slate-950'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {tab === 'table' ? 'Comparative Table' : tab === 'gaps' ? 'Gap Synthesis' : tab}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenInStudio(activeDraft)}
                    className="inline-flex items-center gap-1 rounded-md bg-positive px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90"
                  >
                    <FileCode2 className="h-3.5 w-3.5" /> Open in Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadMarkdown(activeDraft.markdownContent, `${activeDraft.id}.md`)}
                    className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2 py-1 text-[11px] font-medium text-ink hover:border-primary"
                  >
                    .md
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadLatex(activeDraft.latexContent, `${activeDraft.id}.tex`)}
                    className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2 py-1 text-[11px] font-medium text-ink hover:border-primary"
                  >
                    .tex
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadBibtex(activeDraft.bibtexContent, 'references.bib')}
                    className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2 py-1 text-[11px] font-medium text-ink hover:border-primary"
                  >
                    .bib
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        generateComparativeCsv(
                          track1Papers.filter((p) => activeDraft.paperIds.includes(p.id))
                        ),
                        'comparative_matrix.csv'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2 py-1 text-[11px] font-medium text-ink hover:border-primary"
                  >
                    .csv
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadPdfFromText(activeDraft.title, activeDraft.markdownContent, `${activeDraft.id}.pdf`)
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2 py-1 text-[11px] font-medium text-ink hover:border-primary"
                  >
                    <Download className="h-3 w-3" /> PDF
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void downloadDocxFromText(activeDraft.title, activeDraft.markdownContent, `${activeDraft.id}.docx`)
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2 py-1 text-[11px] font-medium text-ink hover:border-primary"
                  >
                    <FileText className="h-3 w-3" /> DOCX
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const compiled = compileMarkdownToAcademicHtml(activeDraft.markdownContent);
                      downloadStandaloneHtmlReport(activeDraft.title, compiled.html, 'S1_LitSurvey_Report.html');
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2 py-1 text-[11px] font-medium text-ink hover:border-primary"
                  >
                    <ExternalLink className="h-3 w-3" /> S1 HTML
                  </button>
                </div>
              </div>

              <div className="max-h-[560px] overflow-auto p-4">
                {previewTab === 'markdown' && (
                  <pre className="whitespace-pre-wrap font-mono text-xs text-ink leading-relaxed">
                    {activeDraft.markdownContent}
                  </pre>
                )}
                {previewTab === 'latex' && (
                  <pre className="whitespace-pre-wrap font-mono text-xs text-ink leading-relaxed">
                    {activeDraft.latexContent}
                  </pre>
                )}
                {previewTab === 'bibtex' && (
                  <pre className="whitespace-pre-wrap font-mono text-xs text-ink leading-relaxed">
                    {activeDraft.bibtexContent}
                  </pre>
                )}
                {previewTab === 'table' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-borderc bg-surface-alt">
                          <th className="p-2 font-semibold">Code</th>
                          <th className="p-2 font-semibold">Paper</th>
                          <th className="p-2 font-semibold">Year/Venue</th>
                          <th className="p-2 font-semibold">Ext. KB</th>
                          <th className="p-2 font-semibold">Research Gap</th>
                        </tr>
                      </thead>
                      <tbody>
                        {track1Papers
                          .filter((p) => activeDraft.paperIds.includes(p.id))
                          .map((p) => (
                            <tr key={p.id} className="border-b border-borderc/60 hover:bg-surface-alt/40">
                              <td className="p-2 font-mono font-semibold text-primary whitespace-nowrap">{p.code}</td>
                              <td className="p-2">
                                <a href={p.paperUrl} target="_blank" rel="noreferrer" className="hover:underline font-medium text-ink">
                                  {p.title}
                                </a>
                              </td>
                              <td className="p-2 text-muted whitespace-nowrap">
                                {p.year} · {p.targetVenue}
                              </td>
                              <td className="p-2 text-muted">{p.externalKb || 'No'}</td>
                              <td className="p-2 text-muted">{p.researchGap || p.keyLimitation}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {previewTab === 'gaps' && (
                  <div className="space-y-3 text-xs text-ink">
                    {track1Papers
                      .filter((p) => activeDraft.paperIds.includes(p.id))
                      .map((p) => (
                        <div key={p.id} className="rounded-lg border border-borderc bg-surface-alt/40 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold">
                              <span className="font-mono text-primary mr-1.5">{p.code}</span>
                              {p.title}
                            </span>
                            <span className="font-mono text-[10px] text-muted">{p.year}</span>
                          </div>
                          <p className="mt-1 text-muted">
                            <strong className="text-ink">Research Gap:</strong> {p.researchGap || p.keyLimitation}
                          </p>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="mclm-card p-10 text-center text-xs text-muted">
              Select or generate a literature survey draft to preview and export.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
