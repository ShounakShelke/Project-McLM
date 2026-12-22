import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  FileCode2,
  FileText,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { LibraryCategory, LibraryDocument } from '../types';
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

interface LibraryViewProps {
  documents: LibraryDocument[];
  readOnly: boolean;
  onSaveDocument: (doc: LibraryDocument) => Promise<void>;
  onDeleteDocument: (id: string) => Promise<void>;
  onOpenInStudio: (doc: LibraryDocument) => void;
}

const CATEGORIES: Array<'All' | LibraryCategory> = [
  'All',
  'Baseline Audit',
  'Lit Survey',
  'Methodology',
  'Gaps',
  'Report',
  'Catalog',
];

type ViewerMode = 'source' | 'pdf' | 'docx';

export const LibraryView: React.FC<LibraryViewProps> = ({
  documents,
  readOnly,
  onSaveDocument,
  onDeleteDocument,
  onOpenInStudio,
}) => {
  const [category, setCategory] = useState<'All' | LibraryCategory>('All');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(documents[0]?.id || '');
  const [viewerMode, setViewerMode] = useState<ViewerMode>('pdf');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((d) => {
      if (category !== 'All' && d.category !== category) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.filename.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q)
      );
    });
  }, [documents, category, query]);

  const activeDoc = useMemo(
    () => documents.find((d) => d.id === selectedId) || filtered[0] || null,
    [documents, selectedId, filtered]
  );

  const rendered = useMemo(() => {
    if (!activeDoc) return null;
    return activeDoc.format === 'latex'
      ? compileLatexToHtml(activeDoc.content)
      : compileMarkdownToAcademicHtml(activeDoc.content);
  }, [activeDoc]);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (readOnly) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const content = await file.text();
    const now = new Date().toISOString();
    const isTex = file.name.endsWith('.tex');
    const doc: LibraryDocument = {
      id: `lib-import-${Date.now()}`,
      trackId: 'track-1',
      filename: file.name,
      title: file.name.replace(/\.(md|tex)$/i, '').replace(/[_-]+/g, ' '),
      category: 'Report',
      format: isTex ? 'latex' : 'markdown',
      content,
      tags: ['Imported', 'Track-1'],
      summary: `Imported local ${isTex ? 'LaTeX' : 'Markdown'} file.`,
      createdAt: now,
      updatedAt: now,
    };
    await onSaveDocument(doc);
    setSelectedId(doc.id);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <div className="mclm-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-lg font-bold text-ink">Research Drafts Library</h1>
          <p className="text-xs text-muted">
            Pre-seeded Track-1 authoritative vault ({documents.length} docs). Preview in Markdown/Source, A4 PDF, or DOCX layout and download freely.
          </p>
        </div>
        {!readOnly && (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".md,.tex,.txt"
              onChange={(e) => void handleImportFile(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950"
            >
              <Upload className="h-3.5 w-3.5" /> Import .md / .tex
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                category === c
                  ? 'border-primary bg-primary text-white dark:text-slate-950'
                  : 'border-borderc bg-surface text-muted hover:text-ink'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search library..."
            className="mclm-input w-full pl-8 pr-3 py-1.5 text-xs"
          />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Document list */}
        <div className="lg:col-span-4 space-y-2 max-h-[70vh] overflow-y-auto pr-1">
          {filtered.map((doc) => (
            <div
              key={doc.id}
              onClick={() => setSelectedId(doc.id)}
              className={`mclm-card cursor-pointer p-3 transition ${
                activeDoc?.id === doc.id ? 'border-primary bg-primary/5' : 'hover:border-primary/40'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="rounded bg-surface-alt px-1.5 py-0.5 font-mono text-[9px] font-semibold text-primary border border-borderc">
                      {doc.category}
                    </span>
                    <span className="font-mono text-[9px] uppercase text-muted">.{doc.format === 'latex' ? 'tex' : 'md'}</span>
                  </div>
                  <div className="text-xs font-semibold text-ink truncate">{doc.title}</div>
                  <div className="text-[11px] text-muted line-clamp-2 mt-0.5">{doc.summary}</div>
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (window.confirm(`Delete "${doc.filename}"?`)) {
                        void onDeleteDocument(doc.id);
                      }
                    }}
                    className="text-muted hover:text-accent p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Viewer */}
        <div className="lg:col-span-8">
          {activeDoc && rendered ? (
            <div className="mclm-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface-alt/60 px-3 py-2">
                <div className="flex items-center gap-1">
                  {([
                    ['source', 'Markdown / Source'],
                    ['pdf', 'PDF Preview'],
                    ['docx', 'DOCX Preview'],
                  ] as Array<[ViewerMode, string]>).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setViewerMode(m)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                        viewerMode === m
                          ? 'bg-primary text-white dark:text-slate-950'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenInStudio(activeDoc)}
                    className="inline-flex items-center gap-1 rounded bg-positive px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    <FileCode2 className="h-3 w-3" /> Open in Studio
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      activeDoc.format === 'latex'
                        ? downloadLatex(activeDoc.content, activeDoc.filename)
                        : downloadMarkdown(activeDoc.content, activeDoc.filename)
                    }
                    className="rounded border border-borderc bg-surface px-2 py-1 text-[11px] font-medium text-ink hover:border-primary"
                  >
                    .{activeDoc.format === 'latex' ? 'tex' : 'md'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadPdfFromText(
                        activeDoc.title,
                        activeDoc.content,
                        `${activeDoc.filename.replace(/\.(md|tex)$/i, '')}.pdf`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded border border-borderc bg-surface px-2 py-1 text-[11px] font-medium text-ink hover:border-primary"
                  >
                    <Download className="h-3 w-3" /> PDF
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void downloadDocxFromText(
                        activeDoc.title,
                        activeDoc.content,
                        `${activeDoc.filename.replace(/\.(md|tex)$/i, '')}.docx`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded border border-borderc bg-surface px-2 py-1 text-[11px] font-medium text-ink hover:border-primary"
                  >
                    <FileText className="h-3 w-3" /> DOCX
                  </button>
                </div>
              </div>

              <div className="max-h-[64vh] overflow-auto p-4 bg-slate-200/60 dark:bg-slate-950/60">
                {viewerMode === 'source' && (
                  <pre className="rounded-lg border border-borderc bg-surface p-4 font-mono text-xs text-ink whitespace-pre-wrap leading-relaxed">
                    {activeDoc.content}
                  </pre>
                )}
                {viewerMode === 'pdf' && (
                  <div className="mclm-paper-sheet mx-auto max-w-[700px] p-8">
                    <div className="text-center border-b border-slate-200 pb-3 mb-4">
                      <h2 className="text-lg font-bold text-slate-900">{activeDoc.title}</h2>
                      <p className="text-[11px] text-slate-600 mt-1">
                        {activeDoc.filename} · Project McLM Track-1 Library
                      </p>
                    </div>
                    <div
                      className={`mclm-paper-body ${activeDoc.format === 'latex' ? 'twocol' : ''}`}
                      dangerouslySetInnerHTML={{ __html: rendered.html }}
                    />
                  </div>
                )}
                {viewerMode === 'docx' && (
                  <div className="mx-auto max-w-[720px] rounded bg-white text-slate-900 shadow-lg border border-slate-300 px-12 py-10 font-sans">
                    <div className="border-b-2 border-blue-800 pb-2 mb-5">
                      <div className="text-[10px] uppercase tracking-wider text-blue-800 font-bold">
                        Microsoft Word Preview · {activeDoc.category}
                      </div>
                      <h2 className="text-xl font-bold text-slate-900 mt-1">{activeDoc.title}</h2>
                    </div>
                    <div
                      className="mclm-paper-body"
                      dangerouslySetInnerHTML={{ __html: rendered.html }}
                    />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="mclm-card p-10 text-center text-xs text-muted">
              Select a document from the Library to view and download.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
