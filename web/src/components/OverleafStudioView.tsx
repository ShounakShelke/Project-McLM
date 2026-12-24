import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Bold,
  Code2,
  Download,
  Edit3,
  FileCode2,
  FilePlus2,
  FileText,
  Heading2,
  Italic,
  ListTree,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Plus,
  Save,
  Scissors,
  Sigma,
  Table2,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  LibraryDocument,
  LiteratureDraft,
  PaperTemplate,
  StudioFile,
} from '../types';
import {
  convertDecodedTextToLatex,
  convertDecodedTextToMarkdown,
  decodeUploadedDocument,
  type DecodedFileResult,
} from '../utils/documentDecoders';
import {
  downloadDocxFromText,
  downloadLatex,
  downloadMarkdown,
  downloadPdfFromText,
} from '../utils/documentExporters';
import {
  compileLatexToHtml,
  compileMarkdownToAcademicHtml,
  extractOutline,
} from '../utils/latexRenderer';
import {
  HoldToConfirmButton,
  MagneticButton,
  OriginAwarePopover,
  ProgressActionButton,
  ToggleSquashButton,
} from './ui/MotionPrimitives';
import { PaginatedPaperPreview } from './PaginatedPaperPreview';

interface OverleafStudioViewProps {
  drafts: LiteratureDraft[];
  libraryDocs: LibraryDocument[];
  activeDraftId: string | null;
  readOnly: boolean;
  onSelectDraft: (id: string) => void;
  onSaveDraft: (draft: LiteratureDraft, syncToLibrary?: boolean) => Promise<void>;
  onDeleteDraft: (id: string) => Promise<void>;
  onOpenLibraryDoc: (doc: LibraryDocument, preferredFormat?: 'markdown' | 'latex') => void;
  onSaveLibraryDoc: (doc: LibraryDocument) => Promise<void>;
}

type StudioPreviewMode = 'rendered' | 'pdf' | 'docx';

function buildStarterLatexTemplate(
  template: PaperTemplate,
  meta: { title: string; author: string; affiliation: string; email: string; keywords: string }
): string {
  if (template === 'springer') {
    return `\\documentclass[pdflatex,sn-mathphys-num]{sn-jnl}
\\begin{document}

\\title{${meta.title}}
\\author{${meta.author}}

\\begin{abstract}
Summarize the research problem, methodology, experimental protocol, and primary findings concisely.
\\end{abstract}

\\section{Introduction}
Introduce the motivation, problem setting, and key contributions of this manuscript.

\\section{Methodology}
Describe datasets, model configurations, and mathematical formulations.

\\begin{equation}
s_{\\text{base}} = \\operatorname{clip}\\!\\left(0.55\\,(1 - s_{\\cos}) + 0.45\\,\\frac{1 - p_E + p_C}{2},\\; 0,\\; 1\\right)
\\end{equation}

\\begin{table}[h]
\\centering
\\caption{Comparative benchmark summary.}
\\begin{tabular}{lcc}
\\toprule
Method & AUROC & Latency (ms) \\\\
\\midrule
Baseline & 0.3905 & 1349.00 \\\\
Hybrid Verifier & 0.7585 & 1352.76 \\\\
\\bottomrule
\\end{tabular}
\\end{table}

\\section{Conclusion}
Summarize key takeaways, limitations, and future directions.
\\end{document}`;
  }

  return `\\documentclass[conference]{IEEEtran}
\\begin{document}

\\title{${meta.title}}
\\author{${meta.author}}

\\begin{abstract}
Write a concise abstract summarizing your core problem, approach, and verified empirical results.
\\end{abstract}

\\section{Introduction}
State the problem context, motivation, and main contributions here.

\\section{Methodology}
\\subsection{Core Formulation}
\\begin{equation}
s_{\\text{base}} = \\operatorname{clip}\\!\\left(0.55\\,(1 - s_{\\cos}) + 0.45\\,\\frac{1 - p_E + p_C}{2},\\; 0,\\; 1\\right)
\\end{equation}

\\begin{table*}[t]
\\centering
\\begin{tabular}{lccc}
\\toprule
Configuration & AUROC & F1 (@0.5) & Latency (ms) \\\\
\\midrule
Baseline & 0.3905 & 0.4768 & 1349.00 \\\\
Proposed Method & 0.7585 & 0.6921 & 1352.76 \\\\
\\bottomrule
\\end{tabular}
\\caption{Benchmark evaluation summary.}
\\end{table*}

\\section{Conclusion}
Present your concluding observations and next research steps.

\\end{document}`;
}

function buildStarterMarkdown(title: string, author: string): string {
  return `# ${title}

**Author:** ${author}

## Overview

Start writing your research note, protocol, or manuscript in Markdown. Preview and export live as **Rendered Markdown**, **A4 PDF**, or **Word DOCX**.

## Key Equations

$$
s_{\\text{base}} = \\operatorname{clip}\\!\\left(0.55\\,(1 - s_{\\cos}) + 0.45\\,\\frac{1 - p_E + p_C}{2},\\; 0,\\; 1\\right)
$$

## Summary Table

| Configuration | AUROC | F1 | Latency (ms) |
| --- | --- | --- | --- |
| Baseline | 0.3905 | 0.4768 | 1349.00 |
| Proposed Method | 0.7585 | 0.6921 | 1352.76 |
`;
}

export const OverleafStudioView: React.FC<OverleafStudioViewProps> = ({
  drafts,
  libraryDocs,
  activeDraftId,
  readOnly,
  onSelectDraft,
  onSaveDraft,
  onDeleteDraft,
  onOpenLibraryDoc,
  onSaveLibraryDoc,
}) => {
  const activeDraft = useMemo(
    () => drafts.find((d) => d.id === activeDraftId) || drafts[0] || null,
    [drafts, activeDraftId]
  );

  // Strict Format-Lock derived from the active draft or its primary file
  const lockedFormat: 'latex' | 'markdown' = useMemo(() => {
    if (!activeDraft) return 'latex';
    if (activeDraft.formatLock) return activeDraft.formatLock;
    const primary = activeDraft.files.find((f) => f.language !== 'bibtex') || activeDraft.files[0];
    return primary?.language === 'markdown' ? 'markdown' : 'latex';
  }, [activeDraft]);

  const isMarkdownLock = lockedFormat === 'markdown';

  const [activeFileId, setActiveFileId] = useState<string>(activeDraft?.files[0]?.id || '');
  const [template, setTemplate] = useState<PaperTemplate>(activeDraft?.template || 'ieee');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [previewMode, setPreviewMode] = useState<StudioPreviewMode>(
    isMarkdownLock ? 'rendered' : 'pdf'
  );
  const [zoom, setZoom] = useState(64);
  const [pageCount, setPageCount] = useState(1);
  const [metaModalOpen, setMetaModalOpen] = useState(false);
  const [metaMode, setMetaMode] = useState<'create' | 'edit'>('create');
  const [newMenuOpen, setNewMenuOpen] = useState(false);

  // Dual-way decoder modal for uploaded .pdf / .docx files
  const [pendingDecoded, setPendingDecoded] = useState<DecodedFileResult | null>(null);
  const [decodingBusy, setDecodingBusy] = useState(false);
  const [decodeError, setDecodeError] = useState<string | null>(null);

  // Create / Edit document metadata form
  const [formTitle, setFormTitle] = useState('');
  const [formFormat, setFormFormat] = useState<'latex' | 'markdown'>('latex');
  const [formAuthor, setFormAuthor] = useState('Shounak Shelke');
  const [formAffiliation, setFormAffiliation] = useState('Department of Computer Engineering, Project McLM');
  const [formEmail, setFormEmail] = useState('shounak@project-mclm.dev');
  const [formKeywords, setFormKeywords] = useState('LLM Hallucinations, Fact Verification, Uncertainty Quantification');
  const [formVenue, setFormVenue] = useState('IEEE / Springer Nature / ACL');
  const [formTemplate, setFormTemplate] = useState<PaperTemplate>('ieee');

  const [compiledNonce, setCompiledNonce] = useState(0);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [cursorInfo, setCursorInfo] = useState({ line: 1, col: 1 });
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const lineNumRef = useRef<HTMLDivElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeDraft) {
      setTemplate(activeDraft.template || (activeDraft.layoutMode === 'onecolumn' ? 'springer' : 'ieee'));
      if (!activeDraft.files.some((f) => f.id === activeFileId) && activeDraft.files[0]) {
        setActiveFileId(activeDraft.files[0].id);
      }
    }
  }, [activeDraft, activeFileId]);

  useEffect(() => {
    if (isMarkdownLock) {
      setPreviewMode((prev) => (prev === 'pdf' || prev === 'docx' ? prev : 'rendered'));
    } else {
      setPreviewMode((prev) => (prev === 'rendered' ? 'pdf' : prev));
    }
  }, [isMarkdownLock, activeDraft?.id]);

  const layoutMode: 'twocolumn' | 'onecolumn' =
    isMarkdownLock ? 'onecolumn' : template === 'springer' ? 'onecolumn' : 'twocolumn';

  const activeFile: StudioFile | null = useMemo(() => {
    if (!activeDraft || activeDraft.files.length === 0) return null;
    return activeDraft.files.find((f) => f.id === activeFileId) || activeDraft.files[0];
  }, [activeDraft, activeFileId]);

  // Decoupled local editor state (prevents scroll/cursor jump while typing)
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
      setCursorInfo({ line: 1, col: 1 });
    }
  }, [activeFile?.id, activeFile?.content]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);
    };
  }, []);

  const bibContent = useMemo(() => {
    if (!activeDraft || isMarkdownLock) return '';
    return (
      activeDraft.files.find((f) => f.language === 'bibtex')?.content ||
      activeDraft.bibtexContent ||
      ''
    );
  }, [activeDraft, isMarkdownLock]);

  const compiled = useMemo(() => {
    void compiledNonce;
    if (!activeFile) {
      return {
        html: '',
        title: 'Untitled',
        author: 'Shounak Shelke',
        authors: [],
        abstractText: '',
        keywords: '',
        outline: [],
        warnings: [],
        citationCount: 0,
        wordCount: 0,
        hasExplicitPageBreaks: false,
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
      authors: [],
      abstractText: '',
      keywords: '',
      outline: [],
      warnings: [],
      citationCount: 0,
      wordCount: previewSource.split(/\s+/).filter(Boolean).length,
      hasExplicitPageBreaks: false,
    };
  }, [activeFile, previewSource, bibContent, compiledNonce]);

  const outline = useMemo(() => {
    if (!activeFile) return [];
    return extractOutline(previewSource, activeFile.language);
  }, [activeFile, previewSource]);

  const lineCount = useMemo(() => Math.max(1, localContent.split('\n').length), [localContent]);

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 2400);
  };

  const openCreateDocument = (format: 'latex' | 'markdown') => {
    setNewMenuOpen(false);
    setMetaMode('create');
    setFormFormat(format);
    setFormTitle(format === 'latex' ? 'New LaTeX Manuscript' : 'New Markdown Note');
    setFormAuthor('Shounak Shelke');
    setFormAffiliation('Department of Computer Engineering, Project McLM');
    setFormEmail('shounak@project-mclm.dev');
    setFormKeywords('LLM Hallucinations, Fact Verification, Uncertainty');
    setFormVenue(format === 'latex' ? 'IEEE / Springer Nature' : 'Markdown Manuscript');
    setFormTemplate('ieee');
    setMetaModalOpen(true);
  };

  const openEditMeta = () => {
    if (!activeDraft) return;
    setMetaMode('edit');
    setFormFormat(lockedFormat);
    setFormTitle(activeDraft.title);
    setFormAuthor(activeDraft.author || 'Shounak Shelke');
    setFormAffiliation(activeDraft.affiliation || 'Department of Computer Engineering, Project McLM');
    setFormEmail(activeDraft.email || 'shounak@project-mclm.dev');
    setFormKeywords(activeDraft.keywords || '');
    setFormVenue(activeDraft.targetVenue || '');
    setFormTemplate(activeDraft.template || template);
    setMetaModalOpen(true);
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const now = new Date().toISOString();

    if (metaMode === 'create') {
      const id = `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const isTex = formFormat === 'latex';
      const content = isTex
        ? buildStarterLatexTemplate(formTemplate, {
            title: formTitle,
            author: formAuthor,
            affiliation: formAffiliation,
            email: formEmail,
            keywords: formKeywords,
          })
        : buildStarterMarkdown(formTitle, formAuthor);
      const slug = formTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'document';
      const files: StudioFile[] = isTex
        ? [
            { id: `${id}-main-tex`, name: 'main.tex', language: 'latex', content, updatedAt: now },
            { id: `${id}-refs-bib`, name: 'references.bib', language: 'bibtex', content: '', updatedAt: now },
          ]
        : [
            { id: `${id}-main-md`, name: `${slug}.md`, language: 'markdown', content, updatedAt: now },
          ];
      const newDraft: LiteratureDraft = {
        id,
        trackId: 'track-1',
        libraryDocId: `lib-studio-${id}`,
        title: formTitle.trim() || (isTex ? 'Untitled LaTeX Paper' : 'Untitled Markdown Note'),
        subtitle: isTex ? formVenue : `${slug}.md`,
        author: formAuthor,
        affiliation: formAffiliation,
        email: formEmail,
        keywords: formKeywords,
        template: isTex ? formTemplate : 'springer',
        targetVenue: formVenue,
        formatLock: formFormat,
        paperIds: [],
        surveyIds: [],
        markdownContent: isTex ? '' : content,
        latexContent: isTex ? content : '',
        bibtexContent: '',
        files,
        layoutMode: isTex && formTemplate !== 'springer' ? 'twocolumn' : 'onecolumn',
        status: 'Draft',
        tags: ['LM-Studio', isTex ? 'LaTeX' : 'Markdown'],
        createdAt: now,
        updatedAt: now,
      };
      await onSaveDraft(newDraft, true);
      setActiveFileId(files[0].id);
      if (isTex) setTemplate(formTemplate);
      flashNotice('Created & synced to Library');
    } else if (activeDraft) {
      const nextLayout: 'twocolumn' | 'onecolumn' =
        !isMarkdownLock && formTemplate !== 'springer' ? 'twocolumn' : 'onecolumn';
      const updated: LiteratureDraft = {
        ...activeDraft,
        title: formTitle.trim() || activeDraft.title,
        author: formAuthor,
        affiliation: formAffiliation,
        email: formEmail,
        keywords: formKeywords,
        targetVenue: formVenue,
        template: isMarkdownLock ? 'springer' : formTemplate,
        layoutMode: nextLayout,
        updatedAt: now,
      };
      await onSaveDraft(updated, true);
      if (!isMarkdownLock) setTemplate(formTemplate);
      flashNotice('Details saved & synced');
    }
    setMetaModalOpen(false);
  };

  const handleDeleteCurrentDraft = async () => {
    if (readOnly || !activeDraft) return;
    await onDeleteDraft(activeDraft.id);
    flashNotice('Draft deleted');
  };

  const handleSwitchTemplate = (next: PaperTemplate) => {
    if (isMarkdownLock) return;
    setTemplate(next);
    if (!readOnly && activeDraft) {
      void onSaveDraft(
        {
          ...activeDraft,
          template: next,
          layoutMode: next === 'springer' ? 'onecolumn' : 'twocolumn',
          updatedAt: new Date().toISOString(),
        },
        false
      );
    }
  };

  const persistContent = async (nextContent: string, syncLibrary = true) => {
    if (readOnly || !activeDraft || !activeFile) return;
    const now = new Date().toISOString();
    const nextFiles = activeDraft.files.map((f) =>
      f.id === activeFile.id ? { ...f, content: nextContent, updatedAt: now } : f
    );
    const updated: LiteratureDraft = {
      ...activeDraft,
      files: nextFiles,
      latexContent: activeFile.language === 'latex' ? nextContent : activeDraft.latexContent,
      markdownContent: activeFile.language === 'markdown' ? nextContent : activeDraft.markdownContent,
      bibtexContent: activeFile.language === 'bibtex' ? nextContent : activeDraft.bibtexContent,
      updatedAt: now,
    };
    await onSaveDraft(updated, syncLibrary);
    setIsDirty(false);
  };

  const handleEditorChange = (nextContent: string) => {
    if (readOnly || !activeFile) return;
    setLocalContent(nextContent);
    setIsDirty(true);

    if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);
    previewTimerRef.current = window.setTimeout(() => {
      setPreviewSource(nextContent);
    }, 320);

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void persistContent(nextContent, true);
    }, 1000);
  };

  const updateCursorInfo = () => {
    const ta = editorRef.current;
    if (!ta) return;
    const pos = ta.selectionStart ?? 0;
    const before = ta.value.slice(0, pos);
    const lines = before.split('\n');
    setCursorInfo({ line: lines.length, col: lines[lines.length - 1].length + 1 });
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
      updateCursorInfo();
    });
  };

  const handleAddCompanionFile = () => {
    if (readOnly || !activeDraft) return;
    const extHint = isMarkdownLock ? 'notes.md' : 'appendix.tex or references.bib';
    const raw = window.prompt(`New filename (${extHint}):`);
    if (!raw?.trim()) return;
    const trimmed = raw.trim();
    const language: StudioFile['language'] = isMarkdownLock
      ? 'markdown'
      : trimmed.endsWith('.bib')
        ? 'bibtex'
        : 'latex';
    const normalizedName =
      language === 'markdown' && !trimmed.endsWith('.md')
        ? `${trimmed}.md`
        : language === 'latex' && !trimmed.endsWith('.tex') && !trimmed.endsWith('.bib')
          ? `${trimmed}.tex`
          : trimmed;
    const file: StudioFile = {
      id: `file-${Date.now()}`,
      name: normalizedName,
      language,
      content:
        language === 'latex'
          ? `\\section{${normalizedName.replace(/\.tex$/, '')}}\n\n`
          : language === 'markdown'
            ? `# ${normalizedName.replace(/\.md$/, '')}\n\n`
            : '',
      updatedAt: new Date().toISOString(),
    };
    void onSaveDraft(
      { ...activeDraft, files: [...activeDraft.files, file], updatedAt: new Date().toISOString() },
      false
    );
    setActiveFileId(file.id);
  };

  const handleDeleteFile = (id: string) => {
    if (readOnly || !activeDraft || activeDraft.files.length <= 1) return;
    const nextFiles = activeDraft.files.filter((f) => f.id !== id);
    void onSaveDraft({ ...activeDraft, files: nextFiles, updatedAt: new Date().toISOString() }, false);
    if (activeFileId === id) setActiveFileId(nextFiles[0].id);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || readOnly) return;
    setDecodingBusy(true);
    setDecodeError(null);
    try {
      const decoded = await decodeUploadedDocument(file);
      if (decoded.format === 'pdf' || decoded.format === 'docx') {
        // Save source asset to Library and prompt user to choose .md OR .tex edit mode
        setPendingDecoded(decoded);
      } else {
        // Strict format-lock for .md and .tex
        const now = new Date().toISOString();
        const libDoc: LibraryDocument = {
          id: `lib-import-${Date.now()}`,
          trackId: 'track-1',
          filename: decoded.filename,
          title: decoded.title,
          category: 'Studio Draft',
          format: decoded.format,
          editableFormat: decoded.format === 'latex' ? 'latex' : 'markdown',
          content: decoded.rawText,
          tags: ['LM-Studio', 'Imported', decoded.format === 'latex' ? 'LaTeX' : 'Markdown'],
          summary: decoded.summary,
          createdAt: now,
          updatedAt: now,
        };
        await onSaveLibraryDoc(libDoc);
        onOpenLibraryDoc(libDoc, decoded.format === 'latex' ? 'latex' : 'markdown');
        flashNotice(`Imported ${decoded.filename} (${decoded.format === 'latex' ? '.tex' : '.md'} locked)`);
      }
    } catch (err) {
      setDecodeError(err instanceof Error ? err.message : 'Failed to decode uploaded file.');
    } finally {
      setDecodingBusy(false);
    }
  };

  const handleConfirmBinaryDecode = async (targetFormat: 'markdown' | 'latex') => {
    if (!pendingDecoded || readOnly) return;
    const decoded = pendingDecoded;
    setPendingDecoded(null);
    const now = new Date().toISOString();
    const libDoc: LibraryDocument = {
      id: `lib-import-${Date.now()}`,
      trackId: 'track-1',
      filename: decoded.filename,
      title: decoded.title,
      category: 'Studio Draft',
      format: decoded.format,
      editableFormat: targetFormat,
      content:
        targetFormat === 'latex'
          ? convertDecodedTextToLatex(decoded.title, decoded.rawText)
          : convertDecodedTextToMarkdown(decoded.title, decoded.rawText),
      sourceDataUrl: decoded.sourceDataUrl,
      tags: ['LM-Studio', 'Decoded', decoded.format.toUpperCase()],
      summary: decoded.summary,
      createdAt: now,
      updatedAt: now,
    };
    await onSaveLibraryDoc(libDoc);
    onOpenLibraryDoc(libDoc, targetFormat);
    flashNotice(`Decoded as ${targetFormat === 'latex' ? 'LaTeX (.tex)' : 'Markdown (.md)'}`);
  };

  const scrollToHeading = (headingId: string, line?: number) => {
    document.getElementById(headingId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (line && editorRef.current) {
      const approxTop = Math.max(0, (line - 2) * 19.5);
      editorRef.current.scrollTo({ top: approxTop, behavior: 'smooth' });
      if (lineNumRef.current) lineNumRef.current.scrollTop = approxTop;
    }
  };

  const handleRecompile = async () => {
    setPreviewSource(localContent);
    if (!readOnly && isDirty) {
      await persistContent(localContent, true);
    }
    setCompiledNonce((n) => n + 1);
  };

  const handleExplicitSave = async () => {
    if (readOnly || !activeDraft || !activeFile) return;
    await persistContent(localContent, true);
    flashNotice('Saved & synced to Library');
  };

  return (
    <div className="mclm-card overflow-hidden flex flex-col min-h-[78vh]">
      {/* Liquid Glass Top Toolbar */}
      <div className="mclm-liquid-glass flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            title={sidebarOpen ? 'Hide files & outline' : 'Show files & outline'}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-borderc bg-surface text-muted hover:text-ink"
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-3.5 w-3.5" />
            ) : (
              <PanelLeftOpen className="h-3.5 w-3.5" />
            )}
          </button>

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
              className="mclm-input px-2.5 py-1 text-xs font-semibold max-w-[220px]"
            >
              {drafts.map((d) => {
                const lock =
                  d.formatLock || (d.files[0]?.language === 'markdown' ? 'markdown' : 'latex');
                return (
                  <option key={d.id} value={d.id}>
                    [{lock === 'latex' ? '.tex' : '.md'}] {d.title}
                  </option>
                );
              })}
            </select>
          )}

          {/* Format-Lock Badge */}
          {activeDraft && (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                isMarkdownLock
                  ? 'border-primary/40 bg-primary/10 text-primary'
                  : 'border-positive/40 bg-positive/10 text-positive'
              }`}
              title="Strict Format Lock: .md opens in Markdown editor only, .tex opens in LaTeX editor only."
            >
              <Lock className="h-2.5 w-2.5" />
              {isMarkdownLock ? 'Markdown (.md)' : 'LaTeX (.tex)'}
            </span>
          )}

          {/* Template selector ONLY for LaTeX (.tex) documents */}
          {activeDraft && !isMarkdownLock && (
            <select
              value={template}
              onChange={(e) => handleSwitchTemplate(e.target.value as PaperTemplate)}
              title="LaTeX Layout Template"
              className="mclm-input px-2 py-1 text-[11px] font-semibold"
            >
              <option value="ieee">IEEE Conference (2-Col)</option>
              <option value="springer">Springer Nature (1-Col)</option>
              <option value="acl">ACL / Standard (2-Col)</option>
            </select>
          )}

          {!readOnly && (
            <div className="relative flex items-center gap-1">
              <button
                type="button"
                onClick={() => setNewMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2 py-1 text-[11px] font-semibold text-ink hover:border-primary hover:text-primary"
              >
                <Plus className="h-3.5 w-3.5" /> New
              </button>
              <OriginAwarePopover
                open={newMenuOpen}
                onClose={() => setNewMenuOpen(false)}
                origin="top left"
                className="absolute left-0 top-9 w-52 rounded-xl border border-borderc bg-surface p-1.5 shadow-lg"
              >
                <button
                  type="button"
                  onClick={() => openCreateDocument('latex')}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-surface-alt"
                >
                  <FileCode2 className="h-3.5 w-3.5 text-positive" />
                  <div>
                    <div className="font-semibold">New LaTeX (.tex)</div>
                    <div className="text-[10px] text-muted">IEEE / Springer / ACL + .bib</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => openCreateDocument('markdown')}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-surface-alt"
                >
                  <FileText className="h-3.5 w-3.5 text-primary" />
                  <div>
                    <div className="font-semibold">New Markdown (.md)</div>
                    <div className="text-[10px] text-muted">Clean prose, tables &amp; math</div>
                  </div>
                </button>
              </OriginAwarePopover>

              <input
                ref={uploadInputRef}
                type="file"
                accept=".md,.markdown,.tex,.latex,.pdf,.docx,.txt"
                onChange={(e) => void handleFileUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={decodingBusy}
                onClick={() => uploadInputRef.current?.click()}
                title="Import .md, .tex, .pdf, or .docx"
                className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2 py-1 text-[11px] font-semibold text-ink hover:border-primary hover:text-primary disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                {decodingBusy ? 'Decoding...' : 'Import'}
              </button>

              {activeDraft && (
                <>
                  <button
                    type="button"
                    onClick={openEditMeta}
                    title="Edit document title & metadata"
                    className="rounded-md border border-borderc bg-surface p-1 text-muted hover:border-primary hover:text-primary"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <HoldToConfirmButton
                    iconOnly
                    title="Hold to delete draft from LM-Studio"
                    label="Hold to delete draft"
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                    onConfirm={handleDeleteCurrentDraft}
                    className="rounded-md border border-borderc bg-surface p-1 text-muted hover:border-accent hover:text-accent"
                  />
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
          {!readOnly && activeDraft && (
            <ProgressActionButton
              magnetic
              onAction={handleExplicitSave}
              idleIcon={<Save className="h-3.5 w-3.5 text-primary" />}
              idleLabel={isDirty ? 'Save*' : 'Save'}
              loadingLabel="Saving..."
              successLabel="Synced"
              title="Save and automatically sync this document to the Library"
              className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-primary"
            />
          )}
          {activeDraft && (
            <ProgressActionButton
              magnetic
              onAction={handleRecompile}
              idleIcon={<Play className="h-3 w-3" />}
              idleLabel="Recompile"
              loadingLabel="Compiling..."
              successLabel="Compiled"
              className="inline-flex items-center gap-1 rounded-md bg-positive px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90"
            />
          )}
        </div>
      </div>

      {decodeError && (
        <div className="border-b border-accent/40 bg-accent/10 px-4 py-2 text-xs text-ink flex items-center justify-between">
          <span>Decode error: {decodeError}</span>
          <button type="button" onClick={() => setDecodeError(null)} className="text-muted hover:text-ink">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {!activeDraft ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 sm:p-12 text-center space-y-5">
          <div className="space-y-2 max-w-lg">
            <h2 className="font-heading text-xl font-bold text-ink">
              LM-Studio — Multi-Format Decoder &amp; Editor
            </h2>
            <p className="text-xs text-muted leading-relaxed">
              A distraction-free Overleaf-style editor for <strong>LaTeX (.tex)</strong>,{' '}
              <strong>Markdown (.md)</strong>, <strong>PDF</strong>, and <strong>DOCX</strong>.
              Every saved document automatically syncs to the <strong>Library</strong> grid.
            </p>
          </div>

          {!readOnly && (
            <div className="flex flex-wrap justify-center gap-2.5">
              <MagneticButton
                type="button"
                onClick={() => openCreateDocument('latex')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-positive px-4 py-2 text-xs font-semibold text-white"
              >
                <FileCode2 className="h-3.5 w-3.5" /> New LaTeX (.tex)
              </MagneticButton>
              <MagneticButton
                type="button"
                onClick={() => openCreateDocument('markdown')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white dark:text-slate-950"
              >
                <FileText className="h-3.5 w-3.5" /> New Markdown (.md)
              </MagneticButton>
              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-4 py-2 text-xs font-semibold text-ink hover:border-primary"
              >
                <Upload className="h-3.5 w-3.5" /> Import .md / .tex / .pdf / .docx
              </button>
            </div>
          )}

          {libraryDocs.length > 0 && (
            <div className="w-full max-w-3xl pt-4 border-t border-borderc space-y-2.5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-muted">
                Quick Open from Library
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-left">
                {libraryDocs.slice(0, 6).map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() =>
                      onOpenLibraryDoc(doc, doc.format === 'latex' ? 'latex' : 'markdown')
                    }
                    className="rounded-lg border border-borderc bg-surface p-3 transition hover:border-primary text-left"
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                          doc.format === 'latex'
                            ? 'bg-positive/10 text-positive'
                            : 'bg-primary/10 text-primary'
                        }`}
                      >
                        .{doc.format === 'latex' ? 'tex' : doc.format === 'markdown' ? 'md' : doc.format}
                      </span>
                      <span className="text-[10px] text-muted truncate">{doc.category}</span>
                    </div>
                    <div className="text-xs font-semibold text-ink line-clamp-1">{doc.title}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div
          className="grid flex-1 grid-cols-1 lg:grid-cols-12 min-h-0 lg:h-[74vh]"
          style={{ overflowAnchor: 'none' }}
        >
          {/* Left Pane: Collapsible File Tree + Outline */}
          {sidebarOpen && (
            <aside className="lg:col-span-2 border-b lg:border-b-0 lg:border-r border-borderc bg-surface-alt/40 p-2.5 space-y-4 overflow-y-auto max-h-[75vh]">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                    Files
                  </span>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={handleAddCompanionFile}
                      className="text-primary hover:opacity-80"
                      title="Add companion file"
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
                        <HoldToConfirmButton
                          iconOnly
                          title="Hold to delete file"
                          label="Hold to delete file"
                          icon={<Trash2 className="h-3 w-3" />}
                          onConfirm={() => handleDeleteFile(f.id)}
                          className="text-muted hover:text-accent p-0.5 rounded"
                        />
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
                        onClick={() => scrollToHeading(h.id, h.line)}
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
          )}

          {/* Center Pane: Format-Locked Line-Numbered Editor */}
          <section
            className={`${
              sidebarOpen ? 'lg:col-span-5' : 'lg:col-span-6'
            } flex flex-col border-b lg:border-b-0 lg:border-r border-borderc min-h-0`}
          >
            {/* Format-Specific Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-1 border-b border-borderc bg-surface px-2.5 py-1.5">
              <div className="flex items-center gap-1">
                {isMarkdownLock ? (
                  <>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => insertAtCursor('\n## Heading\n\n')}
                      className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                      title="Insert Heading"
                    >
                      <Heading2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => insertAtCursor('**bold**')}
                      className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                      title="Bold"
                    >
                      <Bold className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => insertAtCursor('*italic*')}
                      className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                      title="Italic"
                    >
                      <Italic className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => insertAtCursor('\n```python\n# code\n```\n')}
                      className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                      title="Code Block"
                    >
                      <Code2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() =>
                        insertAtCursor('\n| Column A | Column B |\n| --- | --- |\n| Value 1 | Value 2 |\n')
                      }
                      className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                      title="Insert Markdown Table"
                    >
                      <Table2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => insertAtCursor('\n$$\nE = mc^2\n$$\n')}
                      className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                      title="Insert Math Block"
                    >
                      <Sigma className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => insertAtCursor('\n\n<!-- pagebreak -->\n\n')}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-semibold text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                      title="Insert Page Break"
                    >
                      <Scissors className="h-3 w-3" /> Page Break
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => insertAtCursor('\\textbf{bold}')}
                      className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                      title="Bold (\\textbf)"
                    >
                      <Bold className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => insertAtCursor('\\textit{italic}')}
                      className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                      title="Italic (\\textit)"
                    >
                      <Italic className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => insertAtCursor('\\section{Section Title}\n\n')}
                      className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                      title="Insert \\section"
                    >
                      <Heading2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => insertAtCursor('\\begin{equation}\n  E = mc^2\n\\end{equation}\n')}
                      className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                      title="Insert LaTeX Equation"
                    >
                      <Sigma className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() =>
                        insertAtCursor(
                          '\\begin{table*}[t]\n\\centering\n\\begin{tabular}{lcc}\n\\toprule\nMethod & Metric A & Metric B \\\\\n\\midrule\nBaseline & 0.00 & 0.00 \\\\\nProposed & 0.00 & 0.00 \\\\\n\\bottomrule\n\\end{tabular}\n\\caption{Benchmark comparison.}\n\\end{table*}\n'
                        )
                      }
                      className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                      title="Insert LaTeX Table"
                    >
                      <Table2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => insertAtCursor('\n\n\\newpage\n\n')}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-semibold text-muted hover:bg-surface-alt hover:text-ink disabled:opacity-40"
                      title="Insert Page Break (\\newpage)"
                    >
                      <Scissors className="h-3 w-3" /> Page Break
                    </button>
                  </>
                )}
              </div>
              <div className="font-mono text-[10px] text-muted truncate">
                {activeFile?.name}
              </div>
            </div>

            {/* Line-numbered editor */}
            <div className="flex flex-1 min-h-[380px] lg:min-h-0 overflow-hidden bg-canvas">
              <div
                ref={lineNumRef}
                aria-hidden="true"
                className="w-10 shrink-0 select-none overflow-hidden border-r border-borderc bg-surface-alt/50 py-3 pr-2 text-right font-mono text-[11px] leading-[19.5px] text-muted/70"
              >
                {Array.from({ length: lineCount }, (_, i) => (
                  <div key={i}>{i + 1}</div>
                ))}
              </div>
              <textarea
                ref={editorRef}
                readOnly={readOnly}
                value={localContent}
                onChange={(e) => {
                  handleEditorChange(e.target.value);
                  updateCursorInfo();
                }}
                onClick={updateCursorInfo}
                onKeyUp={updateCursorInfo}
                onScroll={(e) => {
                  if (lineNumRef.current) {
                    lineNumRef.current.scrollTop = e.currentTarget.scrollTop;
                  }
                }}
                spellCheck={false}
                style={{ overflowAnchor: 'none', lineHeight: '19.5px' }}
                className="flex-1 w-full resize-none bg-transparent p-3 font-mono text-[12px] text-ink focus:outline-none overflow-auto whitespace-pre"
              />
            </div>

            {/* Bottom Editor Status Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borderc bg-surface px-3 py-1 font-mono text-[10px] text-muted">
              <div className="flex items-center gap-3">
                <span>{isMarkdownLock ? 'Markdown .md' : activeFile?.language === 'bibtex' ? 'BibTeX .bib' : 'LaTeX .tex'}</span>
                <span>
                  Ln {cursorInfo.line}, Col {cursorInfo.col}
                </span>
                <span>
                  {compiled.wordCount} words
                  {!isMarkdownLock ? ` · ${compiled.citationCount} cites` : ''}
                </span>
              </div>
              <span className={isDirty ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-positive'}>
                {readOnly ? 'Read-Only' : isDirty ? 'Unsaved changes' : 'Saved · Library synced'}
              </span>
            </div>
          </section>

          {/* Right Pane: Live A4 PDF / DOCX / Rendered Markdown Preview */}
          <section
            className={`${
              sidebarOpen ? 'lg:col-span-5' : 'lg:col-span-6'
            } flex flex-col mclm-a4-desk min-h-0`}
          >
            <div className="mclm-liquid-glass flex flex-wrap items-center justify-between gap-2 border-b px-2.5 py-1.5">
              <div className="flex items-center gap-1.5">
                <div className="inline-flex items-center rounded-md border border-borderc bg-surface-alt p-0.5 text-[10px] font-semibold">
                  {isMarkdownLock && (
                    <button
                      type="button"
                      onClick={() => setPreviewMode('rendered')}
                      className={`rounded px-2 py-0.5 transition ${
                        previewMode === 'rendered'
                          ? 'bg-primary text-white dark:text-slate-950'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      MD
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPreviewMode('pdf')}
                    className={`rounded px-2 py-0.5 transition ${
                      previewMode === 'pdf'
                        ? 'bg-primary text-white dark:text-slate-950'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    A4 PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('docx')}
                    className={`rounded px-2 py-0.5 transition ${
                      previewMode === 'docx'
                        ? 'bg-primary text-white dark:text-slate-950'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    DOCX
                  </button>
                </div>

                {compiled.warnings.length > 0 && (
                  <span
                    title={compiled.warnings.map((w) => w.message).join('\n')}
                    className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-700 dark:text-amber-300"
                  >
                    <AlertTriangle className="h-3 w-3" /> {compiled.warnings.length}
                  </span>
                )}

                <ToggleSquashButton
                  onClick={() => setZoom((z) => Math.max(55, z - 10))}
                  aria-label="Zoom out"
                  className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </ToggleSquashButton>
                <span className="font-mono text-[10px] text-ink">{zoom}%</span>
                <ToggleSquashButton
                  onClick={() => setZoom((z) => Math.min(130, z + 10))}
                  aria-label="Zoom in"
                  className="rounded p-1 text-muted hover:bg-surface-alt hover:text-ink"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </ToggleSquashButton>
                {previewMode !== 'rendered' && (
                  <span className="rounded-full border border-borderc bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-muted">
                    {pageCount} {pageCount === 1 ? 'page' : 'pages'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1">
                <ProgressActionButton
                  onAction={() =>
                    downloadPdfFromText(
                      compiled.title,
                      localContent,
                      `${(activeFile?.name || 'document').replace(/\.(tex|md|bib)$/i, '')}.pdf`
                    )
                  }
                  idleIcon={<Download className="h-3 w-3" />}
                  idleLabel="PDF"
                  loadingLabel="..."
                  successLabel="PDF"
                  className="inline-flex items-center gap-1 rounded border border-borderc bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink hover:border-primary"
                />
                <ProgressActionButton
                  onAction={() =>
                    downloadDocxFromText(
                      compiled.title,
                      localContent,
                      `${(activeFile?.name || 'document').replace(/\.(tex|md|bib)$/i, '')}.docx`
                    )
                  }
                  idleIcon={<FileText className="h-3 w-3" />}
                  idleLabel="DOCX"
                  loadingLabel="..."
                  successLabel="DOCX"
                  className="inline-flex items-center gap-1 rounded border border-borderc bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink hover:border-primary"
                />
                <button
                  type="button"
                  onClick={() =>
                    isMarkdownLock
                      ? downloadMarkdown(localContent, activeFile?.name || 'document.md')
                      : downloadLatex(localContent, activeFile?.name || 'main.tex')
                  }
                  className="rounded border border-borderc bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink hover:border-primary"
                >
                  {isMarkdownLock ? '.md' : '.tex'}
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4">
              {previewMode === 'rendered' && isMarkdownLock ? (
                <div className="mx-auto max-w-2xl rounded-xl border border-borderc bg-surface p-6 shadow-sm">
                  <div className="mclm-paper-body" dangerouslySetInnerHTML={{ __html: compiled.html }} />
                </div>
              ) : (
                <PaginatedPaperPreview
                  html={compiled.html}
                  title={isMarkdownLock ? activeDraft.title : compiled.title}
                  authors={compiled.authors}
                  authorFallback={activeDraft.author || compiled.author}
                  affiliation={activeDraft.affiliation}
                  email={activeDraft.email}
                  abstractText={compiled.abstractText}
                  keywords={compiled.keywords || activeDraft.keywords}
                  template={
                    previewMode === 'docx'
                      ? 'docx'
                      : isMarkdownLock
                        ? 'markdown'
                        : template
                  }
                  twoColumn={previewMode === 'pdf' && !isMarkdownLock && layoutMode === 'twocolumn'}
                  zoom={zoom}
                  footerLabel={activeDraft.author || compiled.author}
                  onPageCountChange={setPageCount}
                />
              )}
            </div>
          </section>
        </div>
      )}

      {/* Create / Edit Document Metadata Modal */}
      <AnimatePresence>
        {metaModalOpen && !readOnly && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              onSubmit={(e) => void handleSaveMeta(e)}
              className="mclm-card w-full max-w-lg p-5 space-y-3 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-sm font-bold text-ink">
                  {metaMode === 'create'
                    ? `Create New ${formFormat === 'latex' ? 'LaTeX (.tex)' : 'Markdown (.md)'} Document`
                    : 'Edit Document Details'}
                </h3>
                <button
                  type="button"
                  onClick={() => setMetaModalOpen(false)}
                  className="text-muted hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-muted mb-1">Title</label>
                  <input
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="mclm-input w-full px-3 py-1.5"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-muted mb-1">
                      Author(s)
                    </label>
                    <input
                      value={formAuthor}
                      onChange={(e) => setFormAuthor(e.target.value)}
                      className="mclm-input w-full px-3 py-1.5"
                    />
                  </div>
                  {formFormat === 'latex' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-muted mb-1">
                        LaTeX Template
                      </label>
                      <select
                        value={formTemplate}
                        onChange={(e) => setFormTemplate(e.target.value as PaperTemplate)}
                        className="mclm-input w-full px-2 py-1.5"
                      >
                        <option value="ieee">IEEE Conference (2-Col)</option>
                        <option value="springer">Springer Nature (1-Col)</option>
                        <option value="acl">ACL / Standard (2-Col)</option>
                      </select>
                    </div>
                  )}
                </div>
                {formFormat === 'latex' && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-muted mb-1">
                          Affiliation
                        </label>
                        <input
                          value={formAffiliation}
                          onChange={(e) => setFormAffiliation(e.target.value)}
                          className="mclm-input w-full px-3 py-1.5"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-muted mb-1">
                          Email
                        </label>
                        <input
                          value={formEmail}
                          onChange={(e) => setFormEmail(e.target.value)}
                          className="mclm-input w-full px-3 py-1.5"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-muted mb-1">
                        Keywords / Index Terms
                      </label>
                      <input
                        value={formKeywords}
                        onChange={(e) => setFormKeywords(e.target.value)}
                        className="mclm-input w-full px-3 py-1.5"
                      />
                    </div>
                  </>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMetaModalOpen(false)}
                  className="rounded-lg border border-borderc px-3 py-1.5 text-xs font-medium text-muted hover:text-ink"
                >
                  Cancel
                </button>
                <MagneticButton
                  type="submit"
                  className="rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-white dark:text-slate-950"
                >
                  {metaMode === 'create' ? 'Create Document' : 'Save Changes'}
                </MagneticButton>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dual-Way PDF / DOCX Decode Choice Modal */}
      <AnimatePresence>
        {pendingDecoded && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="mclm-card w-full max-w-md p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-heading text-sm font-bold text-ink">
                    Choose Decoder Format
                  </h3>
                  <p className="text-xs text-muted mt-0.5 font-mono truncate">
                    {pendingDecoded.filename} ({pendingDecoded.format.toUpperCase()})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingDecoded(null)}
                  className="text-muted hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs text-muted leading-relaxed">
                PDF and DOCX documents can be decoded and edited either way. Choose which editor
                format to open:
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleConfirmBinaryDecode('markdown')}
                  className="rounded-xl border border-borderc bg-surface-alt p-3.5 text-left transition hover:border-primary"
                >
                  <FileText className="h-5 w-5 text-primary mb-2" />
                  <div className="text-xs font-bold text-ink">Open as .md</div>
                  <div className="text-[11px] text-muted mt-0.5">Markdown editor</div>
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmBinaryDecode('latex')}
                  className="rounded-xl border border-borderc bg-surface-alt p-3.5 text-left transition hover:border-positive"
                >
                  <FileCode2 className="h-5 w-5 text-positive mb-2" />
                  <div className="text-xs font-bold text-ink">Open as .tex</div>
                  <div className="text-[11px] text-muted mt-0.5">LaTeX editor</div>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
