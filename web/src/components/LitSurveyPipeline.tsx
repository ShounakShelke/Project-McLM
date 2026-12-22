import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckSquare,
  Download,
  FileCode2,
  FileText,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import type { LiteratureDraft, Paper, PaperTemplate, Survey } from '../types';
import {
  downloadBibtex,
  downloadCsv,
  downloadDocxFromText,
  downloadLatex,
  downloadMarkdown,
  downloadPdfFromText,
} from '../utils/documentExporters';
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
    () =>
      papers.filter(
        (p) =>
          p.trackId === 'track-1' || p.code.startsWith('MRLS-') || p.code.startsWith('T1-')
      ),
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
    'Uncertainty-Aware Fact-Level Hallucination Verification: A 2025–2026 Literature Survey'
  );
  const [template, setTemplate] = useState<PaperTemplate>('ieee');
  const [focusPrompt, setFocusPrompt] = useState(
    'Prioritize 2026 anchor papers, highlight the 0.3905 AUROC forensic audit, and compare research gaps.'
  );
  const [busy, setBusy] = useState(false);

  const togglePaper = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleGenerateAndOpen = async () => {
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
          targetVenue:
            template === 'springer'
              ? 'Springer Nature'
              : template === 'ieee'
                ? 'IEEE Conference'
                : 'ACL / EMNLP Findings',
          focusPrompt,
          layoutMode: template === 'springer' ? 'onecolumn' : 'twocolumn',
        }
      );
      const enriched: LiteratureDraft = {
        ...draft,
        template,
        keywords:
          'LLM Hallucinations, Fact-Level Verification, Uncertainty Estimation, 4-bit Quantization',
        affiliation: 'Department of Computer Engineering, Project McLM',
        email: 'shounak@project-mclm.dev',
      };
      await onSaveDraft(enriched);
      onOpenInStudio(enriched);
    } finally {
      setBusy(false);
    }
  };

  const handleAppend = async (draft: LiteratureDraft) => {
    if (readOnly) return;
    const chosenPapers = track1Papers.filter((p) => selectedIds.includes(p.id));
    const updated = appendPapersToDraft(draft, chosenPapers, track1Surveys);
    await onSaveDraft(updated);
    onOpenInStudio(updated);
  };

  const handleDelete = async (id: string) => {
    if (readOnly) return;
    if (!window.confirm('Delete this draft?')) return;
    await onDeleteDraft(id);
  };

  return (
    <div className="space-y-4">
      {/* Clean 3-Step LIT-Writer Header */}
      <div className="mclm-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-xl font-bold text-ink flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              LIT-Writer
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Pick papers, choose IEEE or Springer Nature format, and launch straight into <strong>LM-Studio</strong>.
            </p>
          </div>
          {!readOnly && (
            <button
              type="button"
              disabled={busy || track1Papers.length === 0}
              onClick={() => void handleGenerateAndOpen()}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 shadow-sm hover:opacity-90 disabled:opacity-50"
            >
              <FileCode2 className="h-4 w-4" />
              {busy ? 'Creating...' : 'Create & Open in LM-Studio'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {!readOnly && (
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Step 1: Title & Template */}
            <div className="lg:col-span-5 rounded-xl border border-borderc bg-surface-alt/40 p-3.5 space-y-3">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary">
                Step 1 · Paper Details &amp; Format
              </div>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter paper / survey title..."
                className="mclm-input w-full px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  ['ieee', 'IEEE (2-Col)'],
                  ['springer', 'Springer (1-Col)'],
                  ['acl', 'ACL (2-Col)'],
                ] as Array<[PaperTemplate, string]>).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTemplate(id)}
                    className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                      template === id
                        ? 'border-primary bg-primary text-white dark:text-slate-950'
                        : 'border-borderc bg-surface text-muted hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                value={focusPrompt}
                onChange={(e) => setFocusPrompt(e.target.value)}
                placeholder="Optional note or focus angle..."
                className="mclm-input w-full px-3 py-2 text-xs"
              />
            </div>

            {/* Step 2: Pick Papers */}
            <div className="lg:col-span-7 rounded-xl border border-borderc bg-surface-alt/40 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary">
                  Step 2 · Choose Track-1 Papers ({selectedIds.length} selected)
                </span>
                <div className="flex gap-2 text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(track1Papers.filter((p) => p.isTopMrls).map((p) => p.id))
                    }
                    className="text-primary hover:underline"
                  >
                    Top MRLS-01..07
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds(track1Papers.map((p) => p.id))}
                    className="text-muted hover:text-ink"
                  >
                    Select All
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
              <div className="grid sm:grid-cols-2 gap-1 max-h-44 overflow-y-auto pr-1">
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
                      className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-left text-[11px] transition ${
                        checked
                          ? 'border-positive/40 bg-positive/10'
                          : 'border-borderc/60 bg-surface hover:border-primary/40'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="h-3.5 w-3.5 shrink-0 text-positive" />
                      ) : (
                        <Square className="h-3.5 w-3.5 shrink-0 text-muted" />
                      )}
                      <span className="font-mono text-[10px] font-bold text-positive shrink-0">
                        {s.code || 'Survey'}
                      </span>
                      <span className="truncate text-ink">{s.title}</span>
                    </button>
                  );
                })}
                {track1Papers.map((p) => {
                  const checked = selectedIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => togglePaper(p.id)}
                      className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-left text-[11px] transition ${
                        checked
                          ? 'border-primary/40 bg-primary/10'
                          : 'border-borderc/60 bg-surface hover:border-primary/40'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="h-3.5 w-3.5 shrink-0 text-primary" />
                      ) : (
                        <Square className="h-3.5 w-3.5 shrink-0 text-muted" />
                      )}
                      <span className="font-mono text-[10px] font-bold text-primary shrink-0">
                        {p.code}
                      </span>
                      <span className="truncate text-ink">{p.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Step 3: Existing Drafts Cards */}
      <div className="space-y-2">
        <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted px-1">
          Your Drafts ({drafts.length}) — Click to open in LM-Studio
        </div>
        {drafts.length === 0 ? (
          <div className="mclm-card p-8 text-center text-xs text-muted">
            No drafts yet. Select papers above and click <strong>Create &amp; Open in LM-Studio</strong>.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {drafts.map((d) => (
              <div key={d.id} className="mclm-card p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-primary uppercase">
                      {d.template || 'IEEE'}
                    </span>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(d.id)}
                        className="text-muted hover:text-accent p-0.5"
                        title="Delete draft"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <h3 className="font-heading text-sm font-bold text-ink mt-2 line-clamp-2">
                    {d.title}
                  </h3>
                  <p className="text-[11px] text-muted mt-1">
                    {d.paperIds.length} papers · {d.targetVenue}
                  </p>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => onOpenInStudio(d)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 hover:opacity-90"
                  >
                    <FileCode2 className="h-3.5 w-3.5" /> Open in LM-Studio
                  </button>
                  <div className="flex flex-wrap gap-1 justify-between">
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => void handleAppend(d)}
                        className="rounded border border-borderc px-2 py-0.5 text-[10px] font-medium text-ink hover:border-primary"
                      >
                        + Append Checked
                      </button>
                    )}
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => downloadMarkdown(d.markdownContent, `${d.id}.md`)}
                        className="rounded border border-borderc px-1.5 py-0.5 text-[10px] text-muted hover:text-ink"
                      >
                        .md
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadLatex(d.latexContent, `${d.id}.tex`)}
                        className="rounded border border-borderc px-1.5 py-0.5 text-[10px] text-muted hover:text-ink"
                      >
                        .tex
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadBibtex(d.bibtexContent, 'references.bib')}
                        className="rounded border border-borderc px-1.5 py-0.5 text-[10px] text-muted hover:text-ink"
                      >
                        .bib
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadCsv(
                            generateComparativeCsv(
                              track1Papers.filter((p) => d.paperIds.includes(p.id))
                            ),
                            'matrix.csv'
                          )
                        }
                        className="rounded border border-borderc px-1.5 py-0.5 text-[10px] text-muted hover:text-ink"
                      >
                        .csv
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadPdfFromText(d.title, d.markdownContent, `${d.id}.pdf`)}
                        className="inline-flex items-center gap-0.5 rounded border border-borderc px-1.5 py-0.5 text-[10px] text-muted hover:text-ink"
                      >
                        <Download className="h-2.5 w-2.5" /> PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => void downloadDocxFromText(d.title, d.markdownContent, `${d.id}.docx`)}
                        className="inline-flex items-center gap-0.5 rounded border border-borderc px-1.5 py-0.5 text-[10px] text-muted hover:text-ink"
                      >
                        <FileText className="h-2.5 w-2.5" /> DOCX
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
