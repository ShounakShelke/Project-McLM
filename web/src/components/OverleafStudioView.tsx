import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bold,
  BookMarked,
  Download,
  Edit3,
  FilePlus2,
  FileText,
  Italic,
  ListTree,
  Play,
  Plus,
  Save,
  Sigma,
  Sparkles,
  Table2,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  LibraryDocument,
  LiteratureDraft,
  Paper,
  PaperTemplate,
  StudioFile,
  Survey,
} from '../types';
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
  onDeleteDraft: (id: string) => Promise<void>;
  onSaveToLibrary: (doc: LibraryDocument) => Promise<void>;
  onOpenLitWriter: () => void;
}

function buildStarterTemplate(
  template: PaperTemplate,
  meta: { title: string; author: string; affiliation: string; email: string; keywords: string }
): string {
  if (template === 'springer') {
    return `\\documentclass[pdflatex,sn-mathphys-num]{sn-jnl}
\\begin{document}

\\title{${meta.title}}
\\author{${meta.author}}

\\begin{abstract}
The abstract serves both as a general introduction to the topic and as a brief, non-technical summary of the main results and their implications. Summarize your hallucination detection problem, method, and key AUROC findings clearly.
\\end{abstract}

\\section{Introduction}
Large Language Models (LLMs) exhibit hallucinations that contradict source contexts or world facts. This work investigates uncertainty-aware fact-level verification for 4-bit quantized small LLMs \\cite{sawczyn2026factselfcheck}.

\\section{Results}
Present quantitative comparisons across HaluEval-QA-500, RAGTruth, and HalluLens using 5-fold Stratified CV and 1,000-iteration paired bootstrap significance testing.

\\subsection{Baseline Validation}
Explain why raw FactSelfCheck yielded AUROC $0.3905 \\pm 0.0052$ and how verbalized triple extraction resolves the short-span failure mode.

\\subsection{Equations and Verification Score}
\\begin{equation}
s_{\\text{base}} = \\operatorname{clip}\\!\\left(0.55\\,(1 - s_{\\cos}) + 0.45\\,\\frac{1 - p_E + p_C}{2},\\; 0,\\; 1\\right)
\\end{equation}

\\begin{table}[h]
\\centering
\\caption{Comparative summary on HaluEval-QA-500.}
\\begin{tabular}{lcc}
\\toprule
Method & AUROC & Latency (ms) \\\\
\\midrule
Baseline (FactSelfCheck) & 0.3905 & 1349.00 \\\\
Mod B (Hybrid 8-Feat CV) & 0.7585 & 1352.76 \\\\
\\bottomrule
\\end{tabular}
\\end{table}

\\section{Methods}
Describe datasets, 4-bit NF4 quantization settings, and cross-encoder NLI verification models.

\\section{Conclusion}
Summarize key takeaways, limitations, and future multi-LLM generalization plans.

\\section{Declarations}
Funding: Not applicable. Conflict of interest: None. Data availability: Public benchmarks. Code availability: Project McLM repository.
\\end{document}`;
  }

  // IEEE Conference (default 2-column) or ACL
  return `\\documentclass[conference]{IEEEtran}
\\begin{document}

\\title{${meta.title}}
\\author{${meta.author}}

\\begin{abstract}
This paper presents a lightweight, uncertainty-aware fact-level hallucination verification pipeline for 4-bit quantized small language models. Fusing greedy token-level entropy and top-2 logit margin with verbalized DeBERTa NLI grounding improves AUROC from $0.3905 \\pm 0.0052$ to $0.7585 \\pm 0.0066$ ($p = 0.001$) at only $+3.76$ ms verifier overhead.
\\end{abstract}

\\section{Introduction}
Large Language Models (LLMs) generate fluent yet factually inconsistent outputs \\cite{sawczyn2026factselfcheck}. Existing single-signal detectors fail to unify internal uncertainty with context-level grounding \\cite{yeh2026lumina}.

\\section{Methodology}
\\subsection{Short-Span Verbalization}
We wrap short candidate spans ($<4$ words) into question-conditioned declarative claims and protect abbreviations before triple extraction.

\\subsection{Hybrid Risk Formulation}
\\begin{equation}
s_{\\text{base}} = \\operatorname{clip}\\!\\left(0.55\\,(1 - s_{\\cos}) + 0.45\\,\\frac{1 - p_E + p_C}{2},\\; 0,\\; 1\\right)
\\end{equation}

\\begin{table*}[t]
\\centering
\\begin{tabular}{lccc}
\\toprule
Configuration & AUROC & F1 (@0.5) & Latency (ms) \\\\
\\midrule
Raw Baseline (Triple) & 0.3905 & 0.4768 & 1349.00 \\\\
Mod B (Hybrid 8-Feat CV) & 0.7585 & 0.6921 & 1352.76 \\\\
\\bottomrule
\\end{tabular}
\\caption{Performance comparison on HaluEval-QA-500 across seeds [42, 101, 2026].}
\\end{table*}

\\section{Conclusion}
Our hybrid verifier provides a calibrated, low-latency solution suited for single-GPU deployment.

\\end{document}`;
}

export const OverleafStudioView: React.FC<OverleafStudioViewProps> = ({
  drafts,
  activeDraftId,
  papers,
  surveys,
  readOnly,
  onSelectDraft,
  onSaveDraft,
  onDeleteDraft,
  onSaveToLibrary,
  onOpenLitWriter,
}) => {
  const activeDraft = useMemo(
    () => drafts.find((d) => d.id === activeDraftId) || drafts[0] || null,
    [drafts, activeDraftId]
  );

  const [activeFileId, setActiveFileId] = useState<string>(activeDraft?.files[0]?.id || '');
  const [template, setTemplate] = useState<PaperTemplate>(activeDraft?.template || 'ieee');
  const [zoom, setZoom] = useState(62);
  const [citeModalOpen, setCiteModalOpen] = useState(false);
  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const [metaMode, setMetaMode] = useState<'create' | 'edit'>('create');

  // Create/Edit draft metadata form
  const [formTitle, setFormTitle] = useState('');
  const [formAuthor, setFormAuthor] = useState('Shounak Shelke');
  const [formAffiliation, setFormAffiliation] = useState('Department of Computer Engineering, Project McLM');
  const [formEmail, setFormEmail] = useState('shounak@project-mclm.dev');
  const [formKeywords, setFormKeywords] = useState('LLM Hallucinations, Fact Verification, Uncertainty Quantification, 4-bit NF4');
  const [formVenue, setFormVenue] = useState('IEEE / Springer Nature / ACL');
  const [formTemplate, setFormTemplate] = useState<PaperTemplate>('ieee');

  const [compiledNonce, setCompiledNonce] = useState(0);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (activeDraft) {
      setTemplate(activeDraft.template || (activeDraft.layoutMode === 'onecolumn' ? 'springer' : 'ieee'));
      if (!activeDraft.files.some((f) => f.id === activeFileId) && activeDraft.files[0]) {
        setActiveFileId(activeDraft.files[0].id);
      }
    }
  }, [activeDraft, activeFileId]);

  const layoutMode: 'twocolumn' | 'onecolumn' = template === 'springer' ? 'onecolumn' : 'twocolumn';

  const activeFile: StudioFile | null = useMemo(() => {
    if (!activeDraft || activeDraft.files.length === 0) return null;
    return activeDraft.files.find((f) => f.id === activeFileId) || activeDraft.files[0];
  }, [activeDraft, activeFileId]);

  // Decoupled local editor state to prevent parent re-renders & scroll jumps while typing
  const [localContent, setLocalContent] = useState<string>('');
  const [previewSource, setPreviewSource] = useState<string>('');
  const [isDirty, setIsDirty] = useState(false);
  const loadedFileIdRef = useRef<string>('');
  const saveTimerRef = useRef<number | null>(null);
  const previewTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const nextId = activeFile?.id || '';
    if (nextId !== loadedFileIdRef.current) {
      loadedFileIdRef.current = nextId;
      const initial = activeFile?.content || '';
      setLocalContent(initial);
      setPreviewSource(initial);
      setIsDirty(false);
    }
  }, [activeFile?.id, activeFile?.content]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);
    };
  }, []);

  const bibContent = useMemo(() => {
    if (!activeDraft) return '';
    return (
      activeDraft.files.find((f) => f.language === 'bibtex')?.content ||
      activeDraft.bibtexContent ||
      ''
    );
  }, [activeDraft]);

  const compiled = useMemo(() => {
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
      return compileLatexToHtml(previewSource, bibContent);
    }
    if (activeFile.language === 'markdown') {
      return compileMarkdownToAcademicHtml(previewSource);
    }
    return {
      html: `<pre class="mclm-tex-code whitespace-pre-wrap">${previewSource.replace(/</g, '&lt;')}</pre>`,
      title: activeFile.name,
      author: 'BibTeX Bibliography',
      abstractText: '',
      outline: [],
      warnings: [],
      citationCount: 0,
      wordCount: previewSource.split(/\s+/).filter(Boolean).length,
    };
  }, [activeFile, previewSource, bibContent, compiledNonce]);

  const outline = useMemo(() => {
    if (!activeFile) return [];
    return extractOutline(previewSource, activeFile.language);
  }, [activeFile, previewSource]);

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 2400);
  };

  const openCreatePaper = () => {
    setMetaMode('create');
    setFormTitle('New Research Paper Draft');
    setFormAuthor('Shounak Shelke');
    setFormAffiliation('Department of Computer Engineering, Project McLM');
    setFormEmail('shounak@project-mclm.dev');
    setFormKeywords('LLM Hallucinations, Fact Verification, Uncertainty Estimation');
    setFormVenue('IEEE / Springer Nature');
    setFormTemplate(template);
    setMetaModalOpen(true);
  };

  const openEditPaper = () => {
    if (!activeDraft) return;
    setMetaMode('edit');
    setFormTitle(activeDraft.title);
    setFormAuthor(activeDraft.author || 'Shounak Shelke');
    setFormAffiliation(activeDraft.affiliation || 'Department of Computer Engineering, Project McLM');
    setFormEmail(activeDraft.email || 'shounak@project-mclm.dev');
    setFormKeywords(activeDraft.keywords || 'LLM Hallucinations, Fact Verification');
    setFormVenue(activeDraft.targetVenue || 'IEEE / Springer Nature');
    setFormTemplate(activeDraft.template || template);
    setMetaModalOpen(true);
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const now = new Date().toISOString();
    const nextLayout: 'twocolumn' | 'onecolumn' =
      formTemplate === 'springer' ? 'onecolumn' : 'twocolumn';

    if (metaMode === 'create') {
      const id = `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const tex = buildStarterTemplate(formTemplate, {
        title: formTitle,
        author: formAuthor,
        affiliation: formAffiliation,
        email: formEmail,
        keywords: formKeywords,
      });
      const newDraft: LiteratureDraft = {
        id,
        trackId: 'track-1',
        title: formTitle.trim() || 'Untitled Paper',
        subtitle: formVenue,
        author: formAuthor,
        affiliation: formAffiliation,
        email: formEmail,
        keywords: formKeywords,
        template: formTemplate,
        targetVenue: formVenue,
        paperIds: [],
        surveyIds: [],
        markdownContent: `# ${formTitle}\n\n${formAuthor}\n`,
        latexContent: tex,
        bibtexContent: '',
        files: [
          { id: `${id}-main-tex`, name: 'main.tex', language: 'latex', content: tex, updatedAt: now },
          { id: `${id}-refs-bib`, name: 'references.bib', language: 'bibtex', content: '', updatedAt: now },
        ],
        layoutMode: nextLayout,
        status: 'Draft',
        tags: ['LM-Studio', formTemplate.toUpperCase()],
        createdAt: now,
        updatedAt: now,
      };
      await onSaveDraft(newDraft);
      setActiveFileId(newDraft.files[0].id);
      setTemplate(formTemplate);
      flashNotice('New paper created');
    } else if (activeDraft) {
      const updated: LiteratureDraft = {
        ...activeDraft,
        title: formTitle.trim() || activeDraft.title,
        author: formAuthor,
        affiliation: formAffiliation,
        email: formEmail,
        keywords: formKeywords,
        targetVenue: formVenue,
        template: formTemplate,
        layoutMode: nextLayout,
        updatedAt: now,
      };
      await onSaveDraft(updated);
      setTemplate(formTemplate);
      flashNotice('Paper details updated');
    }
    setMetaModalOpen(false);
  };

  const handleDeleteCurrentDraft = async () => {
    if (readOnly || !activeDraft) return;
    if (!window.confirm(`Delete paper "${activeDraft.title}" from LM-Studio?`)) return;
    await onDeleteDraft(activeDraft.id);
    flashNotice('Paper deleted');
  };

  const handleSwitchTemplate = (next: PaperTemplate) => {
    setTemplate(next);
    if (!readOnly && activeDraft) {
      void onSaveDraft({
        ...activeDraft,
        template: next,
        layoutMode: next === 'springer' ? 'onecolumn' : 'twocolumn',
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const persistContent = (nextContent: string) => {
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
    setIsDirty(false);
  };

  const handleEditorChange = (nextContent: string) => {
    if (readOnly || !activeFile) return;
    setLocalContent(nextContent);
    setIsDirty(true);

    if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);
    previewTimerRef.current = window.setTimeout(() => {
      setPreviewSource(nextContent);
    }, 350);

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      persistContent(nextContent);
    }, 900);
  };

  const insertAtCursor = (snippet: string) => {
    if (readOnly || !activeFile) return;
    const ta = editorRef.current;
    if (!ta) {
      handleEditorChange(localContent + '\n' + snippet);
      return;
    }
    const start = ta.selectionStart ?? localContent.length;
    const end = ta.selectionEnd ?? start;
    const next = localContent.slice(0, start) + snippet + localContent.slice(end);
    handleEditorChange(next);
    window.requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(start + snippet.length, start + snippet.length);
    });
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
    if (!window.confirm('Delete this file from LM-Studio?')) return;
    const nextFiles = activeDraft.files.filter((f) => f.id !== id);
    void onSaveDraft({ ...activeDraft, files: nextFiles, updatedAt: new Date().toISOString() });
    if (activeFileId === id) setActiveFileId(nextFiles[0].id);
  };

  const handleSnapshotToLibrary = async () => {
    if (readOnly || !activeDraft || !activeFile) return;
    const now = new Date().toISOString();
    await onSaveToLibrary({
      id: `lib-${activeDraft.id}-${activeFile.name.replace(/[^a-z0-9]/gi, '_')}`,
      trackId: activeDraft.trackId || 'track-1',
      filename: activeFile.name,
      title: `${activeDraft.title} (${activeFile.name})`,
      category: activeFile.name.includes('method') ? 'Methodology' : 'Lit Survey',
      format: activeFile.language === 'latex' ? 'latex' : 'markdown',
      content: localContent,
      tags: ['LM-Studio', template.toUpperCase()],
      summary: `Saved from LM-Studio (${template.toUpperCase()} format).`,
      createdAt: now,
      updatedAt: now,
    });
    flashNotice('Saved to Library');
  };

  const scrollToHeading = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="mclm-card overflow-hidden flex flex-col min-h-[78vh]">
      {/* Top LM-Studio Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface-alt/70 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-heading text-xs font-bold text-primary tracking-tight">
            LM-Studio
          </span>
          {drafts.length > 0 && (
            <select
              value={activeDraft?.id || ''}
              onChange={(e) => {
                onSelectDraft(e.target.value);
                const target = drafts.find((d) => d.id === e.target.value);
                if (target?.files[0]) setActiveFileId(target.files[0].id);
              }}
              className="mclm-input px-2.5 py-1 text-xs font-semibold max-w-[230px]"
            >
              {drafts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          )}

          {/* Template format switcher (IEEE / Springer Nature / ACL) */}
          <select
            value={template}
            onChange={(e) => handleSwitchTemplate(e.target.value as PaperTemplate)}
            title="Document Format Template"
            className="mclm-input px-2 py-1 text-[11px] font-semibold"
          >
            <option value="ieee">IEEE Conference (2-Col)</option>
            <option value="springer">Springer Nature (1-Col)</option>
            <option value="acl">ACL / Standard (2-Col)</option>
          </select>

          {!readOnly && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={openCreatePaper}
                title="Add new paper"
                className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2 py-1 text-[11px] font-semibold text-ink hover:border-primary hover:text-primary"
              >
                <Plus className="h-3.5 w-3.5" /> New
              </button>
              {activeDraft && (
                <>
                  <button
                    type="button"
                    onClick={openEditPaper}
                    title="Edit paper title / authors / template"
                    className="rounded-md border border-borderc bg-surface p-1 text-muted hover:border-primary hover:text-primary"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteCurrentDraft()}
                    title="Delete current paper"
                    className="rounded-md border border-borderc bg-surface p-1 text-muted hover:border-accent hover:text-accent"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          )}

          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
              readOnly
                ? 'bg-surface border border-borderc text-muted'
                : 'bg-primary/10 border border-primary/40 text-primary'
            }`}
          >
            {readOnly ? 'Read-Only (Guest)' : 'Admin Edit'}
          </span>
          {savedNotice && (
            <span className="text-[11px] font-semibold text-positive">{savedNotice}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenLitWriter}
            className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/20"
          >
            <Sparkles className="h-3 w-3" /> LIT-Writer
          </button>
          {!readOnly && activeDraft && (
            <>
              <button
                type="button"
                onClick={() => setCiteModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-primary"
              >
                <BookMarked className="h-3.5 w-3.5 text-primary" /> Cite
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
            onClick={() => {
              setPreviewSource(localContent);
              if (isDirty) persistContent(localContent);
              setCompiledNonce((n) => n + 1);
            }}
            className="inline-flex items-center gap-1 rounded-md bg-positive px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90"
          >
            <Play className="h-3 w-3" /> {isDirty ? 'Save & Recompile' : 'Recompile'}
          </button>
        </div>
      </div>

      {!activeDraft ? (
        <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-3">
          <h2 className="font-heading text-lg font-bold text-ink">Welcome to LM-Studio</h2>
          <p className="text-xs text-muted max-w-md">
            Create a formatted <strong>IEEE Conference</strong> or <strong>Springer Nature</strong> paper from scratch, or open <strong>LIT-Writer</strong> to auto-draft from your Track-1 papers.
          </p>
          <div className="flex gap-2">
            {!readOnly && (
              <button
                type="button"
                onClick={openCreatePaper}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white dark:text-slate-950"
              >
                + New Paper
              </button>
            )}
            <button
              type="button"
              onClick={onOpenLitWriter}
              className="rounded-lg border border-primary bg-primary/10 px-4 py-2 text-xs font-semibold text-primary"
            >
              Open LIT-Writer
            </button>
          </div>
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-1 lg:grid-cols-12 min-h-0 lg:h-[72vh]" style={{ overflowAnchor: 'none' }}>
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
              value={localContent}
              onChange={(e) => handleEditorChange(e.target.value)}
              spellCheck={false}
              style={{ overflowAnchor: 'none' }}
              className="flex-1 min-h-[380px] lg:min-h-0 w-full resize-none bg-canvas p-3 font-mono text-[12px] leading-relaxed text-ink focus:outline-none overflow-y-auto"
            />
          </section>

          {/* Right Pane: Live IEEE / Springer Nature / ACL A4 Paper Preview */}
          <section className="lg:col-span-5 flex flex-col mclm-a4-desk min-h-0">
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
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono text-[10px] text-ink">{zoom}%</span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(130, z + 10))}
                  className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    downloadPdfFromText(compiled.title, localContent, `${activeFile?.name || 'paper'}.pdf`)
                  }
                  className="inline-flex items-center gap-1 rounded border border-borderc bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink hover:border-primary"
                >
                  <Download className="h-3 w-3" /> PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void downloadDocxFromText(compiled.title, localContent, `${activeFile?.name || 'paper'}.docx`)
                  }
                  className="inline-flex items-center gap-1 rounded border border-borderc bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink hover:border-primary"
                >
                  <FileText className="h-3 w-3" /> DOCX
                </button>
                <button
                  type="button"
                  onClick={() => downloadLatex(localContent, activeFile?.name || 'main.tex')}
                  className="rounded border border-borderc bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink hover:border-primary"
                >
                  .tex
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4">
              <div
                style={{
                  width: `${Math.round(794 * (zoom / 100))}px`,
                  margin: '0 auto',
                  position: 'relative',
                }}
              >
              <div
                className={`mclm-paper-sheet mclm-template-${template}`}
                style={{
                  transform: `scale(${zoom / 100})`,
                  transformOrigin: 'top left',
                  marginBottom: `${Math.round(1123 * (zoom / 100 - 1))}px`,
                }}
              >
                <div className="mclm-a4-header">
                  <span>{template === 'springer' ? 'Springer Nature · Manuscript Draft' : template === 'ieee' ? 'IEEE Conference Proceedings · A4' : 'ACL / Academic Manuscript · A4'}</span>
                  <span>210 × 297 mm (A4)</span>
                </div>
                {/* Template-authentic Header Block */}
                {template === 'springer' ? (
                  <div className="text-center mb-4">
                    <h1 className="mclm-paper-title">{compiled.title}</h1>
                    <p className="text-[11px] text-slate-900 mt-3">
                      {activeDraft.author || compiled.author}<sup>1*</sup>
                    </p>
                    <p className="text-[9px] text-slate-700 mt-1">
                      <sup>1*</sup>{activeDraft.affiliation || 'Department of Computer Engineering, Project McLM.'}
                    </p>
                    <p className="text-[8.5px] text-slate-600 mt-1.5">
                      *Corresponding author(s). E-mail(s):{' '}
                      <span className="text-blue-700">{activeDraft.email || 'shounak@project-mclm.dev'}</span>
                    </p>
                    {compiled.abstractText && (
                      <div className="mclm-springer-abstract text-left">
                        <div className="font-bold text-center text-[9.5px] mb-1">Abstract</div>
                        <div dangerouslySetInnerHTML={{ __html: compiled.abstractText }} />
                      </div>
                    )}
                    <div className="mclm-springer-keywords text-left">
                      <strong>Keywords:</strong> {activeDraft.keywords || 'LLM Hallucinations, Fact Verification, Uncertainty'}
                    </div>
                  </div>
                ) : template === 'ieee' ? (
                  <div className="mb-3">
                    <div className="text-center mb-3">
                      <h1 className="mclm-paper-title">{compiled.title}</h1>
                      <div className="mt-2.5 inline-block text-center mclm-paper-author">
                        <div className="font-semibold">{activeDraft.author || compiled.author}</div>
                        <div className="italic text-[9.2px]">
                          {activeDraft.affiliation || 'Department of Computer Engineering, Project McLM'}
                        </div>
                        <div className="text-[8.8px] text-slate-600">
                          {activeDraft.email || 'shounak@project-mclm.dev'}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center mb-4 pb-3 border-b border-slate-200">
                    <h1 className="text-lg font-bold text-slate-900 leading-snug">{compiled.title}</h1>
                    <p className="text-[11px] text-slate-600 mt-1">{activeDraft.author || compiled.author}</p>
                  </div>
                )}

                {template === 'ieee' && (
                  <div className="mclm-paper-body twocol">
                    {compiled.abstractText && (
                      <p className="mclm-ieee-abstract">
                        <strong><em>Abstract</em>—</strong>
                        <span dangerouslySetInnerHTML={{ __html: compiled.abstractText }} />
                      </p>
                    )}
                    <p className="mclm-ieee-abstract">
                      <strong><em>Index Terms</em>—</strong>
                      {activeDraft.keywords || 'LLM Hallucinations, Fact Verification, Uncertainty'}
                    </p>
                    <div dangerouslySetInnerHTML={{ __html: compiled.html }} />
                  </div>
                )}

                {template !== 'ieee' && (
                  <>
                    {template === 'acl' && compiled.abstractText && (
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
                  </>
                )}
                <div className="mclm-a4-footer">
                  <span>{activeDraft.author || compiled.author}</span>
                  <span>Project McLM · LM-Studio</span>
                </div>
              </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Create / Edit Paper Metadata Modal */}
      {metaModalOpen && !readOnly && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <form onSubmit={(e) => void handleSaveMeta(e)} className="mclm-card w-full max-w-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-sm font-bold text-ink">
                {metaMode === 'create' ? 'Create New Paper in LM-Studio' : 'Edit Paper Details'}
              </h3>
              <button type="button" onClick={() => setMetaModalOpen(false)} className="text-muted hover:text-ink">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-muted mb-1">Paper Title</label>
                <input required value={formTitle} onChange={(e) => setFormTitle(e.target.value)} className="mclm-input w-full px-3 py-1.5" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-muted mb-1">Author(s)</label>
                  <input value={formAuthor} onChange={(e) => setFormAuthor(e.target.value)} className="mclm-input w-full px-3 py-1.5" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-muted mb-1">Format Template</label>
                  <select value={formTemplate} onChange={(e) => setFormTemplate(e.target.value as PaperTemplate)} className="mclm-input w-full px-2 py-1.5">
                    <option value="ieee">IEEE Conference (2-Col)</option>
                    <option value="springer">Springer Nature (1-Col)</option>
                    <option value="acl">ACL / Standard (2-Col)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-muted mb-1">Affiliation</label>
                  <input value={formAffiliation} onChange={(e) => setFormAffiliation(e.target.value)} className="mclm-input w-full px-3 py-1.5" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-muted mb-1">Email</label>
                  <input value={formEmail} onChange={(e) => setFormEmail(e.target.value)} className="mclm-input w-full px-3 py-1.5" />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-muted mb-1">Keywords / Index Terms</label>
                <input value={formKeywords} onChange={(e) => setFormKeywords(e.target.value)} className="mclm-input w-full px-3 py-1.5" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-muted mb-1">Target Venue</label>
                <input value={formVenue} onChange={(e) => setFormVenue(e.target.value)} className="mclm-input w-full px-3 py-1.5" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setMetaModalOpen(false)} className="rounded-lg border border-borderc px-3 py-1.5 text-xs font-medium text-muted hover:text-ink">
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-white dark:text-slate-950">
                {metaMode === 'create' ? 'Create Paper' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Extract Citation Modal (Shounak only) */}
      {citeModalOpen && !readOnly && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="mclm-card w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-borderc px-4 py-3">
              <h3 className="font-heading text-sm font-bold text-ink">
                Insert Citation / Summary from Track-1 Papers
              </h3>
              <button type="button" onClick={() => setCiteModalOpen(false)} className="text-xs text-muted hover:text-ink">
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
