import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bold,
  BookMarked,
  Columns2,
  Download,
  FilePlus2,
  FileText,
  Italic,
  ListTree,
  Play,
  Save,
  Sigma,
  Table2,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { LibraryDocument, LiteratureDraft, Paper, StudioFile, Survey } from '../types';
import {
  downloadDocxFromText,
  downloadLatex,
  downloadPdfFromText,
} from '../utils/documentExporters';
import {
  compileLatexToHtml,
  compileMarkdownToAcademicHtml,
  extractOutline,
} from '../utils/latexRenderer';

interface OverleafStudioViewProps {
  drafts: LiteratureDraft[];
  activeDraftId: string | null;
  papers: Paper[];
  surveys: Survey[];
  readOnly: boolean;
  onSelectDraft: (id: string) => void;
  onSaveDraft: (draft: LiteratureDraft) => Promise<void>;
  onSaveToLibrary: (doc: LibraryDocument) => Promise<void>;
}

export const OverleafStudioView: React.FC<OverleafStudioViewProps> = ({
  drafts,
  activeDraftId,
  papers,
  surveys,
  readOnly,
  onSelectDraft,
  onSaveDraft,
  onSaveToLibrary,
}) => {
  const activeDraft = useMemo(
    () => drafts.find((d) => d.id === activeDraftId) || drafts[0] || null,
    [drafts, activeDraftId]
  );

  const [activeFileId, setActiveFileId] = useState<string>(activeDraft?.files[0]?.id || '');
  const [layoutMode, setLayoutMode] = useState<'twocolumn' | 'onecolumn'>(
    activeDraft?.layoutMode || 'twocolumn'
  );
  const [zoom, setZoom] = useState(90);
  const [citeModalOpen, setCiteModalOpen] = useState(false);
  const [compiledNonce, setCompiledNonce] = useState(0);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);

  const activeFile: StudioFile | null = useMemo(() => {
    if (!activeDraft || activeDraft.files.length === 0) return null;
    return activeDraft.files.find((f) => f.id === activeFileId) || activeDraft.files[0];
  }, [activeDraft, activeFileId]);

  const bibContent = useMemo(() => {
    if (!activeDraft) return '';
    return (
      activeDraft.files.find((f) => f.language === 'bibtex')?.content ||
      activeDraft.bibtexContent ||
      ''
    );
  }, [activeDraft]);

  const compiled = useMemo(() => {
    // Include compiledNonce to allow manual Recompile trigger
    void compiledNonce;
    if (!activeFile) {
      return {
        html: '',
        title: 'Untitled',
        author: 'Shounak Shelke',
        abstractText: '',
        outline: [],
        warnings: [],
        citationCount: 0,
        wordCount: 0,
      };
    }
    if (activeFile.language === 'latex') {
      return compileLatexToHtml(activeFile.content, bibContent);
    }
    if (activeFile.language === 'markdown') {
      return compileMarkdownToAcademicHtml(activeFile.content);
    }
    return {
      html: `<pre class="mclm-tex-code whitespace-pre-wrap">${activeFile.content.replace(/</g, '&lt;')}</pre>`,
      title: activeFile.name,
      author: 'BibTeX Bibliography',
      abstractText: '',
      outline: [],
      warnings: [],
      citationCount: 0,
      wordCount: activeFile.content.split(/\s+/).filter(Boolean).length,
    };
  }, [activeFile, bibContent, compiledNonce]);

  const outline = useMemo(() => {
    if (!activeFile) return [];
    return extractOutline(activeFile.content, activeFile.language);
  }, [activeFile]);

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 2200);
  };

  const updateFileContent = (nextContent: string) => {
    if (readOnly || !activeDraft || !activeFile) return;
    const now = new Date().toISOString();
    const nextFiles = activeDraft.files.map((f) =>
      f.id === activeFile.id ? { ...f, content: nextContent, updatedAt: now } : f
    );
    const updated: LiteratureDraft = {
      ...activeDraft,
      files: nextFiles,
      latexContent: activeFile.name === 'main.tex' ? nextContent : activeDraft.latexContent,
      markdownContent:
        activeFile.name === 'lit_survey.md' ? nextContent : activeDraft.markdownContent,
      bibtexContent:
        activeFile.language === 'bibtex' ? nextContent : activeDraft.bibtexContent,
      updatedAt: now,
    };
    void onSaveDraft(updated);
  };

  const insertAtCursor = (snippet: string) => {
    if (readOnly || !activeFile) return;
    const ta = editorRef.current;
    if (!ta) {
      updateFileContent(activeFile.content + '\n' + snippet);
      return;
    }
    const start = ta.selectionStart ?? activeFile.content.length;
    const end = ta.selectionEnd ?? start;
    const next = activeFile.content.slice(0, start) + snippet + activeFile.content.slice(end);
    updateFileContent(next);
  };

  const handleAddFile = () => {
    if (readOnly || !activeDraft) return;
    const name = window.prompt('New filename (e.g., methodology.tex or notes.md):');
    if (!name) return;
    const language: StudioFile['language'] = name.endsWith('.bib')
      ? 'bibtex'
      : name.endsWith('.md')
        ? 'markdown'
        : 'latex';
    const file: StudioFile = {
      id: `file-${Date.now()}`,
      name: name.trim(),
      language,
      content: language === 'latex' ? `\\section{${name.replace(/\.tex$/, '')}}\n\n` : `# ${name}\n\n`,
      updatedAt: new Date().toISOString(),
    };
    void onSaveDraft({
      ...activeDraft,
      files: [...activeDraft.files, file],
      updatedAt: new Date().toISOString(),
    });
    setActiveFileId(file.id);
  };

  const handleDeleteFile = (id: string) => {
    if (readOnly || !activeDraft || activeDraft.files.length <= 1) return;
    if (!window.confirm('Delete this file from the Studio project?')) return;
    const nextFiles = activeDraft.files.filter((f) => f.id !== id);
    void onSaveDraft({ ...activeDraft, files: nextFiles, updatedAt: new Date().toISOString() });
    if (activeFileId === id) setActiveFileId(nextFiles[0].id);
  };

  const handleSnapshotToLibrary = async () => {
    if (readOnly || !activeDraft || !activeFile) return;
    const now = new Date().toISOString();
    await onSaveToLibrary({
      id: `lib-studio-${Date.now()}`,
      trackId: activeDraft.trackId || 'track-1',
      filename: activeFile.name,
      title: `${activeDraft.title} (${activeFile.name})`,
      category: activeFile.name.includes('method') ? 'Methodology' : 'Lit Survey',
      format: activeFile.language === 'latex' ? 'latex' : 'markdown',
      content: activeFile.content,
      tags: ['Studio-Snapshot', 'Track-1'],
      summary: `Saved from Overleaf Studio (${layoutMode} layout).`,
      createdAt: now,
      updatedAt: now,
    });
    flashNotice('Saved to Library');
  };

  const scrollToHeading = (id: string) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (!activeDraft) {
    return (
      <div className="mclm-card p-10 text-center space-y-2">
        <h2 className="font-heading text-lg font-bold text-ink">Overleaf Studio</h2>
        <p className="text-xs text-muted">
          No active drafts yet. Go to <strong>Research → Lit Pipeline</strong> to generate your first Track-1 LaTeX/Markdown draft.
        </p>
      </div>
    );
  }

  return (
    <div className="mclm-card overflow-hidden flex flex-col min-h-[76vh]">
      {/* Top Studio Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface-alt/70 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeDraft.id}
            onChange={(e) => {
              onSelectDraft(e.target.value);
              const target = drafts.find((d) => d.id === e.target.value);
              if (target?.files[0]) setActiveFileId(target.files[0].id);
            }}
            className="mclm-input px-2.5 py-1 text-xs font-semibold max-w-[260px]"
          >
            {drafts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setLayoutMode((m) => (m === 'twocolumn' ? 'onecolumn' : 'twocolumn'))}
            className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2 py-1 text-[11px] font-medium text-ink hover:border-primary"
          >
            <Columns2 className="h-3.5 w-3.5 text-primary" />
            {layoutMode === 'twocolumn' ? '2-Col (ACL)' : '1-Col (Report)'}
          </button>

          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
              readOnly
                ? 'bg-surface border border-borderc text-muted'
                : 'bg-primary/10 border border-primary/40 text-primary'
            }`}
          >
            {readOnly ? 'Read-Only Preview (Guest)' : 'Editing (Shounak)'}
          </span>
          {savedNotice && (
            <span className="text-[11px] font-semibold text-positive">{savedNotice}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!readOnly && (
            <>
              <button
                type="button"
                onClick={() => setCiteModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-primary"
              >
                <BookMarked className="h-3.5 w-3.5 text-primary" /> Extract Citation
              </button>
              <button
                type="button"
                onClick={() => void handleSnapshotToLibrary()}
                className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-positive"
              >
                <Save className="h-3.5 w-3.5 text-positive" /> Save to Library
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setCompiledNonce((n) => n + 1)}
            className="inline-flex items-center gap-1 rounded-md bg-positive px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90"
          >
            <Play className="h-3 w-3" /> Recompile
          </button>
        </div>
      </div>

      {/* 3-Pane Split Workspace */}
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-12 min-h-[68vh]">
        {/* Left Pane: File Tree + Outline */}
        <aside className="lg:col-span-2 border-b lg:border-b-0 lg:border-r border-borderc bg-surface-alt/40 p-2.5 space-y-4 overflow-y-auto max-h-[75vh]">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                Files
              </span>
              {!readOnly && (
                <button
                  type="button"
                  onClick={handleAddFile}
                  className="text-primary hover:opacity-80"
                  title="Add file"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="space-y-1">
              {activeDraft.files.map((f) => (
                <div
                  key={f.id}
                  onClick={() => setActiveFileId(f.id)}
                  className={`flex items-center justify-between gap-1 rounded-md px-2 py-1 text-xs cursor-pointer transition ${
                    activeFile?.id === f.id
                      ? 'bg-primary/15 text-primary font-semibold'
                      : 'text-ink hover:bg-surface'
                  }`}
                >
                  <span className="truncate font-mono text-[11px]">{f.name}</span>
                  {!readOnly && activeDraft.files.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteFile(f.id);
                      }}
                      className="text-muted hover:text-accent"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1 mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
              <ListTree className="h-3 w-3" /> Outline
            </div>
            {outline.length === 0 ? (
              <p className="text-[11px] text-muted">No headings detected.</p>
            ) : (
              <div className="space-y-0.5">
                {outline.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => scrollToHeading(h.id)}
                    style={{ paddingLeft: `${(h.level - 1) * 10 + 4}px` }}
                    className="block w-full truncate rounded py-0.5 text-left text-[11px] text-muted hover:bg-surface hover:text-ink"
                  >
                    {h.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Center Pane: Code Editor */}
        <section className="lg:col-span-5 flex flex-col border-b lg:border-b-0 lg:border-r border-borderc">
          <div className="flex flex-wrap items-center justify-between gap-1 border-b border-borderc bg-surface px-2.5 py-1.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={readOnly}
                onClick={() => insertAtCursor(activeFile?.language === 'latex' ? '\\textbf{bold}' : '**bold**')}
                className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                title="Bold"
              >
                <Bold className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={readOnly}
                onClick={() => insertAtCursor(activeFile?.language === 'latex' ? '\\textit{italic}' : '*italic*')}
                className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                title="Italic"
              >
                <Italic className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={readOnly}
                onClick={() => insertAtCursor('\\begin{equation}\n  E = mc^2\n\\end{equation}\n')}
                className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                title="Insert Equation"
              >
                <Sigma className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={readOnly}
                onClick={() =>
                  insertAtCursor(
                    '\\begin{table*}[t]\n\\centering\n\\begin{tabular}{lcc}\n\\toprule\nMethod & AUROC & Latency \\\\\n\\midrule\nBaseline & 0.3905 & 1349ms \\\\\nMod B & 0.7585 & 1353ms \\\\\n\\bottomrule\n\\end{tabular}\n\\caption{Benchmark comparison.}\n\\end{table*}\n'
                  )
                }
                className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                title="Insert Table"
              >
                <Table2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="font-mono text-[10px] text-muted">
              {compiled.wordCount} words · {compiled.citationCount} cites
            </div>
          </div>

          <textarea
            ref={editorRef}
            readOnly={readOnly}
            value={activeFile?.content || ''}
            onChange={(e) => updateFileContent(e.target.value)}
            spellCheck={false}
            className="flex-1 min-h-[380px] lg:min-h-[60vh] w-full resize-none bg-canvas p-3 font-mono text-[12px] leading-relaxed text-ink focus:outline-none"
          />
        </section>

        {/* Right Pane: Live A4 Academic PDF Preview */}
        <section className="lg:col-span-5 flex flex-col bg-slate-200/70 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface px-2.5 py-1.5">
            <div className="flex items-center gap-1.5">
              {compiled.warnings.length > 0 && (
                <span
                  title={compiled.warnings.map((w) => w.message).join('\n')}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-700 dark:text-amber-300"
                >
                  <AlertTriangle className="h-3 w-3" /> {compiled.warnings.length} lint
                </span>
              )}
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(55, z - 10))}
                className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink"
                title="Zoom out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="font-mono text-[10px] text-ink">{zoom}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(130, z + 10))}
                className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink"
                title="Zoom in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  downloadPdfFromText(compiled.title, activeFile?.content || '', `${activeFile?.name || 'paper'}.pdf`)
                }
                className="inline-flex items-center gap-1 rounded border border-borderc bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink hover:border-primary"
              >
                <Download className="h-3 w-3" /> PDF
              </button>
              <button
                type="button"
                onClick={() =>
                  void downloadDocxFromText(compiled.title, activeFile?.content || '', `${activeFile?.name || 'paper'}.docx`)
                }
                className="inline-flex items-center gap-1 rounded border border-borderc bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink hover:border-primary"
              >
                <FileText className="h-3 w-3" /> DOCX
              </button>
              <button
                type="button"
                onClick={() => downloadLatex(activeFile?.content || '', activeFile?.name || 'main.tex')}
                className="rounded border border-borderc bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink hover:border-primary"
              >
                .tex
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-4">
            <div
              className="mclm-paper-sheet mx-auto p-8 transition-transform origin-top"
              style={{
                width: '100%',
                maxWidth: '680px',
                transform: `scale(${zoom / 100})`,
              }}
            >
              <div className="text-center mb-4 pb-3 border-b border-slate-200">
                <h1 className="text-lg font-bold text-slate-900 leading-snug">{compiled.title}</h1>
                <p className="text-[11px] text-slate-600 mt-1">{compiled.author}</p>
              </div>
              {compiled.abstractText && (
                <div className="mb-4 px-4 py-2.5 rounded bg-slate-50 border border-slate-200 text-[10px] text-slate-800">
                  <div className="font-bold text-center uppercase tracking-wider text-[9px] mb-1">
                    Abstract
                  </div>
                  <div dangerouslySetInnerHTML={{ __html: compiled.abstractText }} />
                </div>
              )}
              <div
                className={`mclm-paper-body ${layoutMode === 'twocolumn' ? 'twocol' : ''}`}
                dangerouslySetInnerHTML={{ __html: compiled.html }}
              />
            </div>
          </div>
        </section>
      </div>

      {/* Extract Citation Modal (Shounak only) */}
      {citeModalOpen && !readOnly && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="mclm-card w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-borderc px-4 py-3">
              <h3 className="font-heading text-sm font-bold text-ink">
                Insert Citation / Summary from Track-1 Papers
              </h3>
              <button
                type="button"
                onClick={() => setCiteModalOpen(false)}
                className="text-xs text-muted hover:text-ink"
              >
                Close
              </button>
            </div>
            <div className="overflow-y-auto p-3 space-y-1.5">
              {surveys.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2 rounded-lg border border-borderc p-2 text-xs">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] font-semibold text-positive mr-1.5">{s.code || 'Survey'}</span>
                    <span className="text-ink font-medium truncate">{s.title}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      insertAtCursor(`\\cite{${s.zoteroKey || s.id}}`);
                      setCiteModalOpen(false);
                    }}
                    className="shrink-0 rounded bg-primary px-2 py-1 text-[10px] font-semibold text-white dark:text-slate-950"
                  >
                    Insert \cite
                  </button>
                </div>
              ))}
              {papers.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg border border-borderc p-2 text-xs">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] font-semibold text-primary mr-1.5">{p.code}</span>
                    <span className="text-ink font-medium truncate">{p.title}</span>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        insertAtCursor(`\\cite{${p.bibtexKey || p.code.toLowerCase()}}`);
                        setCiteModalOpen(false);
                      }}
                      className="rounded border border-borderc px-2 py-1 text-[10px] font-semibold text-ink hover:border-primary"
                    >
                      \cite
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        insertAtCursor(
                          `\n\\textbf{${p.code}:} ${p.title} \\cite{${p.bibtexKey || p.code.toLowerCase()}}. \\textit{Gap:} ${p.researchGap || p.keyLimitation || ''}\n`
                        );
                        setCiteModalOpen(false);
                      }}
                      className="rounded bg-primary px-2 py-1 text-[10px] font-semibold text-white dark:text-slate-950"
                    >
                      + Summary
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
