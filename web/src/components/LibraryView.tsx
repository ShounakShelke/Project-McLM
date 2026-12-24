import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Download,
  FileCode2,
  FileText,
  Lock,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { LibraryCategory, LibraryDocument, LibraryFormat } from '../types';
import {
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
} from '../utils/latexRenderer';
import {
  ExpandableSearchInput,
  HoldToConfirmButton,
  MagneticButton,
  OriginAwarePopover,
  ProgressActionButton,
  VelocityTiltCard,
  useStaggerGrid,
} from './ui/MotionPrimitives';
import { PaginatedPaperPreview } from './PaginatedPaperPreview';

interface LibraryViewProps {
  documents: LibraryDocument[];
  readOnly: boolean;
  onSaveDocument: (doc: LibraryDocument) => Promise<void>;
  onDeleteDocument: (id: string) => Promise<void>;
  onOpenInStudio: (doc: LibraryDocument, preferredFormat?: 'markdown' | 'latex') => void;
}

const CATEGORIES: Array<'All' | LibraryCategory> = [
  'All',
  'Baseline Audit',
  'Lit Survey',
  'Methodology',
  'Gaps',
  'Report',
  'Catalog',
  'Studio Draft',
];

const FORMAT_FILTERS: Array<{ value: 'all' | LibraryFormat; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'markdown', label: '.md' },
  { value: 'latex', label: '.tex' },
  { value: 'pdf', label: '.pdf' },
  { value: 'docx', label: '.docx' },
];

type ModalViewerTab = 'rendered' | 'pdf' | 'docx' | 'source';

function formatBadgeMeta(fmt: LibraryFormat): { label: string; cls: string } {
  switch (fmt) {
    case 'latex':
      return {
        label: '.tex',
        cls: 'border-positive/40 bg-positive/10 text-positive',
      };
    case 'pdf':
      return {
        label: '.pdf',
        cls: 'border-slate-400/40 bg-slate-500/10 text-slate-700 dark:text-slate-300',
      };
    case 'docx':
      return {
        label: '.docx',
        cls: 'border-indigo-400/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
      };
    default:
      return {
        label: '.md',
        cls: 'border-primary/40 bg-primary/10 text-primary',
      };
  }
}

function getSnippet(doc: LibraryDocument): string {
  if (doc.summary?.trim()) return doc.summary;
  return doc.content
    .replace(/\\documentclass[\s\S]*?\\begin\{document\}/g, '')
    .replace(/\\[a-zA-Z]+\*?(?:\[[^\]]*\])?/g, ' ')
    .replace(/[#>*_`{}$|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function formatShortDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  documents,
  readOnly,
  onSaveDocument,
  onDeleteDocument,
  onOpenInStudio,
}) => {
  const [category, setCategory] = useState<'All' | LibraryCategory>('All');
  const [formatFilter, setFormatFilter] = useState<'all' | LibraryFormat>('all');
  const [query, setQuery] = useState('');
  const [modalDocId, setModalDocId] = useState<string | null>(null);
  const [viewerTab, setViewerTab] = useState<ModalViewerTab>('rendered');
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [pendingDecoded, setPendingDecoded] = useState<DecodedFileResult | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents
      .filter((d) => {
        if (category !== 'All' && d.category !== category) return false;
        if (formatFilter !== 'all' && d.format !== formatFilter) return false;
        if (!q) return true;
        return (
          d.title.toLowerCase().includes(q) ||
          d.filename.toLowerCase().includes(q) ||
          (d.summary || '').toLowerCase().includes(q) ||
          (d.content || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  }, [documents, category, formatFilter, query]);

  useStaggerGrid(gridRef, [category, formatFilter, filtered.length]);

  const activeDoc = useMemo(
    () => (modalDocId ? documents.find((d) => d.id === modalDocId) || null : null),
    [documents, modalDocId]
  );

  // Close Full-Screen Modal on Escape & lock background scroll
  useEffect(() => {
    if (!activeDoc) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalDocId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [activeDoc]);

  const openDocumentModal = (doc: LibraryDocument) => {
    setModalDocId(doc.id);
    if (doc.format === 'latex' || doc.format === 'pdf') setViewerTab('pdf');
    else if (doc.format === 'docx') setViewerTab('docx');
    else setViewerTab('rendered');
  };

  const rendered = useMemo(() => {
    if (!activeDoc) return null;
    if (activeDoc.format === 'latex') return compileLatexToHtml(activeDoc.content);
    return compileMarkdownToAcademicHtml(activeDoc.content);
  }, [activeDoc]);

  const viewerTabs: Array<{ id: ModalViewerTab; label: string }> = useMemo(() => {
    if (!activeDoc) return [];
    if (activeDoc.format === 'markdown') {
      return [
        { id: 'rendered', label: 'Rendered MD' },
        { id: 'pdf', label: 'A4 PDF View' },
        { id: 'docx', label: 'DOCX View' },
        { id: 'source', label: 'Raw Source' },
      ];
    }
    if (activeDoc.format === 'latex') {
      return [
        { id: 'pdf', label: 'A4 PDF View' },
        { id: 'docx', label: 'DOCX View' },
        { id: 'source', label: 'LaTeX Source' },
      ];
    }
    return [
      { id: 'pdf', label: 'PDF View' },
      { id: 'docx', label: 'DOCX View' },
      { id: 'source', label: 'Extracted Text' },
    ];
  }, [activeDoc]);

  const handleCreateNewDoc = async (format: 'markdown' | 'latex') => {
    if (readOnly) return;
    setNewMenuOpen(false);
    const now = new Date().toISOString();
    const isTex = format === 'latex';
    const doc: LibraryDocument = {
      id: `lib-new-${Date.now()}`,
      trackId: 'track-1',
      filename: isTex ? `manuscript_${Date.now().toString().slice(-4)}.tex` : `note_${Date.now().toString().slice(-4)}.md`,
      title: isTex ? 'New LaTeX Document' : 'New Markdown Note',
      category: 'Studio Draft',
      format,
      editableFormat: format,
      content: isTex
        ? `\\documentclass[conference]{IEEEtran}\n\\begin{document}\n\\title{New LaTeX Document}\n\\author{Shounak Shelke}\n\\begin{abstract}\nAbstract text here.\n\\end{abstract}\n\\section{Introduction}\nStart writing here.\n\\end{document}`
        : `# New Markdown Note\n\nStart writing your research notes here.\n`,
      tags: ['LM-Studio', isTex ? 'LaTeX' : 'Markdown'],
      summary: isTex ? 'New LaTeX manuscript created in Library.' : 'New Markdown note created in Library.',
      createdAt: now,
      updatedAt: now,
    };
    await onSaveDocument(doc);
    onOpenInStudio(doc, format);
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || readOnly) return;
    setUploadBusy(true);
    setUploadError(null);
    try {
      const decoded = await decodeUploadedDocument(file);
      if (decoded.format === 'pdf' || decoded.format === 'docx') {
        setPendingDecoded(decoded);
      } else {
        const now = new Date().toISOString();
        const doc: LibraryDocument = {
          id: `lib-import-${Date.now()}`,
          trackId: 'track-1',
          filename: decoded.filename,
          title: decoded.title,
          category: 'Report',
          format: decoded.format,
          editableFormat: decoded.format === 'latex' ? 'latex' : 'markdown',
          content: decoded.rawText,
          tags: ['Imported', decoded.format === 'latex' ? 'LaTeX' : 'Markdown'],
          summary: decoded.summary,
          createdAt: now,
          updatedAt: now,
        };
        await onSaveDocument(doc);
        openDocumentModal(doc);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to read uploaded file.');
    } finally {
      setUploadBusy(false);
    }
  };

  const handleSaveBinaryDecoded = async (preferredEditor?: 'markdown' | 'latex') => {
    if (!pendingDecoded || readOnly) return;
    const decoded = pendingDecoded;
    setPendingDecoded(null);
    const now = new Date().toISOString();
    const doc: LibraryDocument = {
      id: `lib-import-${Date.now()}`,
      trackId: 'track-1',
      filename: decoded.filename,
      title: decoded.title,
      category: 'Report',
      format: decoded.format,
      editableFormat: preferredEditor,
      content: decoded.rawText,
      sourceDataUrl: decoded.sourceDataUrl,
      tags: ['Imported', decoded.format.toUpperCase()],
      summary: decoded.summary,
      createdAt: now,
      updatedAt: now,
    };
    await onSaveDocument(doc);
    if (preferredEditor) {
      onOpenInStudio(doc, preferredEditor);
    } else {
      openDocumentModal(doc);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Control Bar */}
      <div className="mclm-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-lg font-bold text-ink">Research Library</h1>
            <p className="text-xs text-muted">
              {documents.length} documents synced with LM-Studio · Click any card to view full-screen.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ExpandableSearchInput
              value={query}
              onChange={setQuery}
              ariaLabel="Search library documents"
              placeholder="Search library..."
            />

            {!readOnly && (
              <div className="relative flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setNewMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                >
                  <Plus className="h-3.5 w-3.5" /> New Document
                </button>
                <OriginAwarePopover
                  open={newMenuOpen}
                  onClose={() => setNewMenuOpen(false)}
                  origin="top right"
                  className="absolute right-0 top-10 w-52 rounded-xl border border-borderc bg-surface p-1.5 shadow-lg"
                >
                  <button
                    type="button"
                    onClick={() => void handleCreateNewDoc('markdown')}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-ink hover:bg-surface-alt"
                  >
                    <FileText className="h-3.5 w-3.5 text-primary" />
                    <div>
                      <div className="font-semibold">Markdown (.md)</div>
                      <div className="text-[10px] text-muted">Opens locked in .md editor</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCreateNewDoc('latex')}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-ink hover:bg-surface-alt"
                  >
                    <FileCode2 className="h-3.5 w-3.5 text-positive" />
                    <div>
                      <div className="font-semibold">LaTeX (.tex)</div>
                      <div className="text-[10px] text-muted">Opens locked in .tex editor</div>
                    </div>
                  </button>
                </OriginAwarePopover>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".md,.markdown,.tex,.latex,.pdf,.docx,.txt"
                  onChange={(e) => void handleUploadFile(e)}
                  className="hidden"
                />
                <MagneticButton
                  type="button"
                  disabled={uploadBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {uploadBusy ? 'Decoding...' : 'Upload'}
                </MagneticButton>
              </div>
            )}
          </div>
        </div>

        {/* Category + Format Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-borderc">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  category === c
                    ? 'border-primary bg-primary text-white dark:text-slate-950'
                    : 'border-borderc bg-surface text-muted hover:text-ink'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-lg border border-borderc bg-surface-alt p-0.5 gap-0.5">
            {FORMAT_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setFormatFilter(f.value)}
                className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                  formatFilter === f.value
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {uploadError && (
        <div className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-2.5 text-xs text-ink flex items-center justify-between">
          <span>Upload error: {uploadError}</span>
          <button type="button" onClick={() => setUploadError(null)} className="text-muted hover:text-ink">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* N × 3 Full-Width Card Grid (natural page scroll, zero inner scroll trap) */}
      {filtered.length === 0 ? (
        <div className="mclm-card border-dashed p-10 text-center space-y-2">
          <p className="text-sm font-medium text-ink">No matching documents in Library.</p>
          <p className="text-xs text-muted">
            Adjust filters or save a document from LM-Studio to see it here.
          </p>
        </div>
      ) : (
        <div
          ref={gridRef}
          className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
        >
          {filtered.map((doc) => {
            const fmtMeta = formatBadgeMeta(doc.format);
            const words = countWords(doc.content || '');
            return (
              <VelocityTiltCard
                key={doc.id}
                onClick={() => openDocumentModal(doc)}
                className="mclm-card group cursor-pointer p-4 transition-colors hover:border-primary flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${fmtMeta.cls}`}
                      >
                        {fmtMeta.label}
                      </span>
                      <span className="rounded-full border border-borderc bg-surface-alt px-2 py-0.5 text-[10px] font-semibold text-muted">
                        {doc.category}
                      </span>
                    </div>

                    {!readOnly && (
                      <HoldToConfirmButton
                        iconOnly
                        title="Hold to delete document"
                        label="Hold to delete document"
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        onConfirm={() => {
                          if (modalDocId === doc.id) setModalDocId(null);
                          return onDeleteDocument(doc.id);
                        }}
                        className="rounded p-1 text-muted hover:bg-surface-alt hover:text-accent shrink-0"
                      />
                    )}
                  </div>

                  <h3 className="font-heading text-base font-bold text-ink group-hover:text-primary transition line-clamp-2">
                    {doc.title}
                  </h3>

                  <div className="font-mono text-[11px] text-muted truncate">
                    {doc.filename}
                  </div>

                  <p className="text-xs leading-relaxed text-muted line-clamp-3">
                    {getSnippet(doc)}
                  </p>
                </div>

                <div className="border-t border-borderc pt-3 flex items-center justify-between text-xs">
                  <span className="font-mono text-[11px] text-muted">
                    {words} words{doc.updatedAt ? ` · ${formatShortDate(doc.updatedAt)}` : ''}
                  </span>
                  <span className="font-semibold text-primary group-hover:underline">
                    Open Document →
                  </span>
                </div>
              </VelocityTiltCard>
            );
          })}
        </div>
      )}

      {/* Full-Screen Pop-Up Document Modal (Portaled to document.body so it always covers Navbar) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {activeDoc && rendered && (
              <motion.div
                key="library-fullscreen-modal"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-[70] flex flex-col bg-canvas"
                role="dialog"
                aria-modal="true"
                aria-label={activeDoc.title}
              >
            {/* Liquid Glass Modal Header */}
            <div className="mclm-liquid-glass border-b px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex items-center gap-2.5">
                <span
                  className={`shrink-0 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    formatBadgeMeta(activeDoc.format).cls
                  }`}
                >
                  <Lock className="h-2.5 w-2.5" />
                  {activeDoc.format === 'latex'
                    ? 'LaTeX (.tex)'
                    : activeDoc.format === 'markdown'
                      ? 'Markdown (.md)'
                      : activeDoc.format.toUpperCase()}
                </span>
                <div className="min-w-0">
                  <h2 className="font-heading text-sm sm:text-base font-bold text-ink truncate">
                    {activeDoc.title}
                  </h2>
                  <p className="font-mono text-[10px] text-muted truncate">{activeDoc.filename}</p>
                </div>
              </div>

              {/* View Switcher with Tab Pill Glide */}
              <div className="inline-flex items-center rounded-lg border border-borderc bg-surface-alt p-0.5 gap-0.5">
                {viewerTabs.map((t) => {
                  const active = viewerTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setViewerTab(t.id)}
                      className={`relative rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        active ? 'text-white dark:text-slate-950' : 'text-muted hover:text-ink'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="library-viewer-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-primary"
                        />
                      )}
                      <span className="relative z-10">{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-1.5">
                {!readOnly && activeDoc.format === 'markdown' && (
                  <MagneticButton
                    type="button"
                    onClick={() => {
                      const target = activeDoc;
                      setModalDocId(null);
                      onOpenInStudio(target, 'markdown');
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-[11px] font-semibold text-white dark:text-slate-950"
                  >
                    <FileText className="h-3 w-3" /> Edit in LM-Studio (.md)
                  </MagneticButton>
                )}

                {!readOnly && activeDoc.format === 'latex' && (
                  <MagneticButton
                    type="button"
                    onClick={() => {
                      const target = activeDoc;
                      setModalDocId(null);
                      onOpenInStudio(target, 'latex');
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-positive px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    <FileCode2 className="h-3 w-3" /> Edit in LM-Studio (.tex)
                  </MagneticButton>
                )}

                {!readOnly && (activeDoc.format === 'pdf' || activeDoc.format === 'docx') && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const target = activeDoc;
                        setModalDocId(null);
                        onOpenInStudio(target, 'markdown');
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-[11px] font-semibold text-white dark:text-slate-950"
                    >
                      Edit as .md
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const target = activeDoc;
                        setModalDocId(null);
                        onOpenInStudio(target, 'latex');
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-positive px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      Edit as .tex
                    </button>
                  </>
                )}

                <ProgressActionButton
                  onAction={() =>
                    downloadPdfFromText(
                      activeDoc.title,
                      activeDoc.content,
                      `${activeDoc.filename.replace(/\.(md|tex|pdf|docx)$/i, '')}.pdf`
                    )
                  }
                  idleIcon={<Download className="h-3 w-3" />}
                  idleLabel="PDF"
                  loadingLabel="..."
                  successLabel="PDF"
                  className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2 py-1 text-[11px] font-medium text-ink hover:border-primary"
                />
                <ProgressActionButton
                  onAction={() =>
                    downloadDocxFromText(
                      activeDoc.title,
                      activeDoc.content,
                      `${activeDoc.filename.replace(/\.(md|tex|pdf|docx)$/i, '')}.docx`
                    )
                  }
                  idleIcon={<FileText className="h-3 w-3" />}
                  idleLabel="DOCX"
                  loadingLabel="..."
                  successLabel="DOCX"
                  className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2 py-1 text-[11px] font-medium text-ink hover:border-primary"
                />
                <button
                  type="button"
                  onClick={() => {
                    const base = activeDoc.filename.replace(/\.(md|tex|pdf|docx)$/i, '');
                    if (activeDoc.format === 'latex') {
                      downloadLatex(activeDoc.content, `${base}.tex`);
                    } else {
                      downloadMarkdown(
                        activeDoc.format === 'markdown'
                          ? activeDoc.content
                          : convertDecodedTextToMarkdown(activeDoc.title, activeDoc.content),
                        `${base}.md`
                      );
                    }
                  }}
                  className="rounded-md border border-borderc bg-surface px-2 py-1 font-mono text-[11px] font-medium text-ink hover:border-primary"
                >
                  {activeDoc.format === 'latex' ? '.tex' : '.md'}
                </button>
                <button
                  type="button"
                  onClick={() => setModalDocId(null)}
                  className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-accent hover:text-accent"
                >
                  <X className="h-3.5 w-3.5" /> Close
                </button>
              </div>
            </div>

            {/* Full-Bleed Scrollable Stage */}
            <motion.div
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="flex-1 overflow-auto p-4 sm:p-8 mclm-a4-desk"
            >
              {viewerTab === 'rendered' && (
                <div className="mx-auto max-w-4xl rounded-xl border border-borderc bg-surface p-6 sm:p-10 shadow-sm">
                  <div className="mclm-paper-body" dangerouslySetInnerHTML={{ __html: rendered.html }} />
                </div>
              )}

              {viewerTab === 'source' && (
                <pre className="mx-auto max-w-5xl rounded-xl border border-borderc bg-surface p-5 sm:p-8 font-mono text-xs text-ink whitespace-pre-wrap leading-relaxed shadow-sm">
                  {activeDoc.content}
                </pre>
              )}

              {viewerTab === 'pdf' && (
                <PaginatedPaperPreview
                  html={rendered.html}
                  title={activeDoc.format === 'latex' ? rendered.title : activeDoc.title}
                  authors={rendered.authors}
                  authorFallback={rendered.author || 'Shounak Shelke'}
                  abstractText={rendered.abstractText}
                  keywords={rendered.keywords}
                  template={activeDoc.format === 'latex' ? 'ieee' : 'markdown'}
                  twoColumn={activeDoc.format === 'latex'}
                  zoom={100}
                  footerLabel={activeDoc.filename}
                />
              )}

              {viewerTab === 'docx' && (
                <PaginatedPaperPreview
                  html={rendered.html}
                  title={activeDoc.format === 'latex' ? rendered.title : activeDoc.title}
                  authorFallback={activeDoc.filename}
                  template="docx"
                  twoColumn={false}
                  zoom={100}
                  footerLabel={activeDoc.filename}
                />
              )}
            </motion.div>
          </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Dual-Way Decode Choice Modal for Uploaded PDF / DOCX */}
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
                    Uploaded {pendingDecoded.format.toUpperCase()} Document
                  </h3>
                  <p className="text-xs text-muted font-mono truncate mt-0.5">
                    {pendingDecoded.filename}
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
                PDF and DOCX files work both ways: view directly in Library, or decode into either
                Markdown (.md) or LaTeX (.tex) in LM-Studio.
              </p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => void handleSaveBinaryDecoded()}
                  className="w-full rounded-lg bg-surface-alt border border-borderc px-3 py-2 text-xs font-semibold text-ink hover:border-primary"
                >
                  Save &amp; View in Library
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveBinaryDecoded('markdown')}
                    className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white dark:text-slate-950"
                  >
                    Open as .md
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveBinaryDecoded('latex')}
                    className="rounded-lg bg-positive px-3 py-2 text-xs font-semibold text-white"
                  >
                    Open as .tex
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
