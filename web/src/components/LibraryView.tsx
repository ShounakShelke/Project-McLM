import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit3,
  FileCode2,
  FileText,
  Save,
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
  const [viewerMode, setViewerMode] = useState<ViewerMode>('source');
  const [editing, setEditing] = useState(false);
  const [draftContent, setDraftContent] = useState('');
  const [savedToast, setSavedToast] = useState(false);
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

  useEffect(() => {
    setDraftContent(activeDoc?.content || '');
    setEditing(false);
  }, [activeDoc?.id, activeDoc?.content]);

  const liveContent = editing ? draftContent : activeDoc?.content || '';

  const rendered = useMemo(() => {
    if (!activeDoc) return null;
    return activeDoc.format === 'latex'
      ? compileLatexToHtml(liveContent)
      : compileMarkdownToAcademicHtml(liveContent);
  }, [activeDoc, liveContent]);

  const handleSaveInline = async () => {
    if (readOnly || !activeDoc) return;
    await onSaveDocument({
      ...activeDoc,
      content: draftContent,
      updatedAt: new Date().toISOString(),
    });
    setEditing(false);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 2000);
  };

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
            {documents.length} Track-1 files. Preview in Markdown/Source, PDF, or DOCX — {readOnly ? 'read-only in Guest mode.' : 'click Edit to type directly in any file.'}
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
                    <span className="font-mono text-[9px] uppercase text-muted">
                      .{doc.format === 'latex' ? 'tex' : 'md'}
                    </span>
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

        {/* Viewer + Live Inline Editor */}
        <div className="lg:col-span-8">
          {activeDoc && rendered ? (
            <div className="mclm-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface-alt/60 px-3 py-2">
                <div className="flex items-center gap-1">
                  {([
                    ['source', 'Source / Edit'],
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
                  {savedToast && (
                    <span className="ml-2 text-[11px] font-semibold text-positive">Saved!</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {!readOnly && viewerMode === 'source' && !editing && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftContent(activeDoc.content);
                        setEditing(true);
                      }}
                      className="inline-flex items-center gap-1 rounded border border-primary/50 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary"
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                  )}
                  {!readOnly && editing && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleSaveInline()}
                        className="inline-flex items-center gap-1 rounded bg-positive px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        <Save className="h-3 w-3" /> Save
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftContent(activeDoc.content);
                          setEditing(false);
                        }}
                        className="rounded border border-borderc bg-surface px-2 py-1 text-[11px] font-medium text-muted"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenInStudio(activeDoc)}
                    className="inline-flex items-center gap-1 rounded bg-primary px-2.5 py-1 text-[11px] font-semibold text-white dark:text-slate-950"
                  >
                    <FileCode2 className="h-3 w-3" /> Open in LM-Studio
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      activeDoc.format === 'latex'
                        ? downloadLatex(liveContent, activeDoc.filename)
                        : downloadMarkdown(liveContent, activeDoc.filename)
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
                        liveContent,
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
                        liveContent,
                        `${activeDoc.filename.replace(/\.(md|tex)$/i, '')}.docx`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded border border-borderc bg-surface px-2 py-1 text-[11px] font-medium text-ink hover:border-primary"
                  >
                    <FileText className="h-3 w-3" /> DOCX
                  </button>
                </div>
              </div>

              <div className="max-h-[68vh] overflow-auto p-5 mclm-a4-desk">
                {viewerMode === 'source' &&
                  (editing && !readOnly ? (
                    <textarea
                      autoFocus
                      value={draftContent}
                      onChange={(e) => setDraftContent(e.target.value)}
                      spellCheck={false}
                      className="w-full min-h-[56vh] rounded-lg border border-primary/50 bg-surface p-4 font-mono text-xs text-ink leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  ) : (
                    <pre
                      onDoubleClick={() => {
                        if (!readOnly) {
                          setDraftContent(activeDoc.content);
                          setEditing(true);
                        }
                      }}
                      title={readOnly ? undefined : 'Double-click or press Edit to modify'}
                      className="rounded-lg border border-borderc bg-surface p-4 font-mono text-xs text-ink whitespace-pre-wrap leading-relaxed"
                    >
                      {activeDoc.content}
                    </pre>
                  ))}
                {viewerMode === 'pdf' && (
                  <div className="mclm-paper-sheet mclm-template-springer mx-auto">
                    <div className="mclm-a4-header">
                      <span>{activeDoc.category} · Research Draft (A4)</span>
                      <span>210 × 297 mm</span>
                    </div>
                    <div className="text-center border-b border-slate-200 pb-4 mb-5">
                      <h2 className="mclm-paper-title">{activeDoc.title}</h2>
                      <p className="text-[10px] text-slate-600 mt-1.5 font-mono">
                        {activeDoc.filename} · Project McLM Track-1 Library
                      </p>
                    </div>
                    <div
                      className={`mclm-paper-body ${activeDoc.format === 'latex' ? 'twocol' : ''}`}
                      dangerouslySetInnerHTML={{ __html: rendered.html }}
                    />
                    <div className="mclm-a4-footer">
                      <span>Shounak Shelke</span>
                      <span>Project McLM · Library A4 Preview</span>
                    </div>
                  </div>
                )}
                {viewerMode === 'docx' && (
                  <div className="mclm-paper-sheet mx-auto font-sans">
                    <div className="mclm-a4-header">
                      <span>Word Document Layout · {activeDoc.category}</span>
                      <span>A4 · 210 × 297 mm</span>
                    </div>
                    <div className="border-b-2 border-blue-800 pb-2.5 mb-5">
                      <div className="text-[9.5px] uppercase tracking-wider text-blue-800 font-bold">
                        Microsoft Word Preview · {activeDoc.category}
                      </div>
                      <h2 className="text-xl font-bold text-slate-900 mt-1">{activeDoc.title}</h2>
                    </div>
                    <div
                      className="mclm-paper-body"
                      dangerouslySetInnerHTML={{ __html: rendered.html }}
                    />
                    <div className="mclm-a4-footer">
                      <span>{activeDoc.filename}</span>
                      <span>Project McLM · DOCX A4 Preview</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="mclm-card p-10 text-center text-xs text-muted">
              Select a document from the Library to view, edit, and download.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
