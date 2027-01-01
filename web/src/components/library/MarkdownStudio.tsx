import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  Check,
  Code,
  Columns2,
  Download,
  Eye,
  FileDown,
  FilePlus2,
  Heading2,
  Italic,
  List,
  Loader2,
  Minus,
  Plus,
  Quote,
  Save,
  Table as TableIcon,
} from 'lucide-react';
import type { LibraryDocument } from '../../types';
import { renderMarkdownToHtml } from '../../utils/markdownRenderer';
import {
  blobToDataUrl,
  buildPdfBlobFromContent,
  downloadMarkdown,
  downloadPdfFromText,
} from '../../utils/documentExporters';
import { ProgressActionButton } from '../ui/MotionPrimitives';

interface MarkdownStudioProps {
  doc: LibraryDocument;
  isOwner: boolean;
  onSaveContent: (docId: string, contentText: string, title?: string) => Promise<void>;
  onSavePdfToLibrary?: (sourceDoc: LibraryDocument, pdfBlob: Blob, title: string) => Promise<void>;
}

type SaveState = 'idle' | 'saving' | 'saved';

export const MarkdownStudio: React.FC<MarkdownStudioProps> = ({
  doc,
  isOwner,
  onSaveContent,
  onSavePdfToLibrary,
}) => {
  const [content, setContent] = useState(doc.contentText || '');
  const [title, setTitle] = useState(doc.title || 'Untitled Markdown');
  const [viewMode, setViewMode] = useState<'split' | 'edit' | 'preview'>(isOwner ? 'split' : 'preview');
  const [zoom, setZoom] = useState(85);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const lastSavedRef = useRef(`${doc.id}::${doc.title}::${doc.contentText}`);

  useEffect(() => {
    setContent(doc.contentText || '');
    setTitle(doc.title || 'Untitled Markdown');
    setViewMode(isOwner ? 'split' : 'preview');
    setSaveState('idle');
    lastSavedRef.current = `${doc.id}::${doc.title}::${doc.contentText}`;
  }, [doc.id, isOwner]);

  // Debounced auto-save for Owner
  useEffect(() => {
    if (!isOwner) return;
    const key = `${doc.id}::${title}::${content}`;
    if (key === lastSavedRef.current) return;

    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      await onSaveContent(doc.id, content, title);
      lastSavedRef.current = key;
      setSaveState('saved');
      window.setTimeout(() => setSaveState((s) => (s === 'saved' ? 'idle' : s)), 1800);
    }, 650);

    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [content, title, doc.id, isOwner, onSaveContent]);

  const rendered = useMemo(() => renderMarkdownToHtml(content), [content]);

  const insertSnippet = (before: string, after = '', placeholder = '') => {
    if (!isOwner || !textareaRef.current) return;
    const el = textareaRef.current;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + before + selected + after + content.slice(end);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const handleManualSave = async () => {
    if (!isOwner) return;
    setSaveState('saving');
    await onSaveContent(doc.id, content, title);
    lastSavedRef.current = `${doc.id}::${title}::${content}`;
    setSaveState('saved');
  };

  const handleExportPdf = async () => {
    const safeName = title.replace(/[^a-zA-Z0-9._-]+/g, '_') || 'document';
    downloadPdfFromText(title, content, `${safeName}.pdf`);
    setPdfNotice('PDF downloaded');
    window.setTimeout(() => setPdfNotice(null), 2200);
  };

  const handleConvertAndSavePdf = async () => {
    if (!onSavePdfToLibrary) return;
    const blob = buildPdfBlobFromContent(title, content, { isHtml: false });
    await blobToDataUrl(blob); // ensure readable
    await onSavePdfToLibrary(doc, blob, title);
    setPdfNotice('Saved PDF to Library folder');
    window.setTimeout(() => setPdfNotice(null), 2600);
  };

  return (
    <div className="flex h-full min-h-[68vh] flex-col rounded-2xl border border-ink-border bg-ink-elevated overflow-hidden">
      {/* Studio Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-border bg-ink-base/80 px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="inline-flex shrink-0 items-center rounded-md border border-ink-accent/40 bg-ink-accent/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-ink-accent">
            MD
          </span>
          {isOwner ? (
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-label="Markdown document title"
              className="min-w-0 flex-1 bg-transparent font-heading text-sm font-bold text-ink-primary outline-none focus:rounded-md focus:ring-1 focus:ring-ink-accent/50 px-1"
            />
          ) : (
            <h2 className="truncate font-heading text-sm font-bold text-ink-primary">{title}</h2>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isOwner && (
            <>
              {/* View mode toggle */}
              <div className="inline-flex items-center rounded-lg border border-ink-border bg-ink-elevated p-0.5">
                {(['edit', 'split', 'preview'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setViewMode(m)}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                      viewMode === m
                        ? 'bg-ink-accent text-ink-accent-contrast'
                        : 'text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    {m === 'split' && <Columns2 className="h-3 w-3" />}
                    {m === 'preview' && <Eye className="h-3 w-3" />}
                    <span className="capitalize">{m}</span>
                  </button>
                ))}
              </div>

              <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-ink-border bg-ink-elevated px-2.5 py-1 font-mono text-[10px] text-ink-secondary">
                {saveState === 'saving' && (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin text-ink-accent" /> Saving…
                  </>
                )}
                {saveState === 'saved' && (
                  <>
                    <Check className="h-3 w-3 text-ink-success" /> Saved
                  </>
                )}
                {saveState === 'idle' && <>Synced</>}
              </span>

              <ProgressActionButton
                onAction={handleManualSave}
                idleIcon={<Save className="h-3.5 w-3.5" />}
                idleLabel="Save"
                loadingLabel="Saving"
                successLabel="Saved"
                className="inline-flex items-center gap-1.5 rounded-lg border border-ink-border bg-ink-elevated px-2.5 py-1.5 text-xs font-semibold text-ink-primary hover:border-ink-accent/45"
              />
            </>
          )}

          <div className="inline-flex items-center gap-0.5 rounded-lg border border-ink-border bg-ink-elevated px-1 py-0.5" title="A4 Page Zoom (or Ctrl/Cmd + Scroll / Trackpad Pinch)">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(50, z - 10))}
              aria-label="Zoom out page"
              className="rounded p-1 text-ink-secondary hover:text-ink-primary"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <select
              aria-label="Page zoom level"
              value={[50, 75, 85, 100, 125, 150].includes(zoom) ? String(zoom) : 'custom'}
              onChange={(e) => {
                if (e.target.value !== 'custom') setZoom(Number(e.target.value));
              }}
              className="bg-transparent font-mono text-[11px] font-semibold text-ink-primary outline-none"
            >
              {![50, 75, 85, 100, 125, 150].includes(zoom) && <option value="custom">{zoom}%</option>}
              {[50, 75, 85, 100, 125, 150].map((z) => (
                <option key={z} value={z}>{z}%</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(200, z + 10))}
              aria-label="Zoom in page"
              className="rounded p-1 text-ink-secondary hover:text-ink-primary"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => downloadMarkdown(content, `${title.replace(/\s+/g, '_')}.md`)}
            className="inline-flex items-center gap-1 rounded-lg border border-ink-border bg-ink-elevated px-2.5 py-1.5 text-xs font-semibold text-ink-secondary hover:text-ink-primary"
            title="Download Markdown"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">.md</span>
          </button>

          <ProgressActionButton
            onAction={handleExportPdf}
            idleIcon={<FileDown className="h-3.5 w-3.5" />}
            idleLabel="Convert to PDF"
            loadingLabel="Generating"
            successLabel="PDF Ready"
            className="inline-flex items-center gap-1.5 rounded-lg bg-ink-accent px-3 py-1.5 text-xs font-semibold text-ink-accent-contrast shadow-sm hover:brightness-110"
          />

          {isOwner && onSavePdfToLibrary && (
            <ProgressActionButton
              onAction={handleConvertAndSavePdf}
              idleIcon={<FilePlus2 className="h-3.5 w-3.5" />}
              idleLabel="Save PDF to Library"
              loadingLabel="Saving PDF"
              successLabel="Saved to Folder"
              className="hidden lg:inline-flex items-center gap-1.5 rounded-lg border border-ink-accent/40 bg-ink-accent/10 px-2.5 py-1.5 text-xs font-semibold text-ink-accent hover:bg-ink-accent/20"
            />
          )}
        </div>
      </div>

      {/* Formatting Bar (Owner only) */}
      {isOwner && viewMode !== 'preview' && (
        <div className="flex flex-wrap items-center gap-1 border-b border-ink-border bg-ink-base/40 px-3 py-1.5">
          <button
            type="button"
            onClick={() => insertSnippet('## ', '', 'Section Heading')}
            className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
            title="Heading"
          >
            <Heading2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('**', '**', 'bold text')}
            className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
            title="Bold"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('*', '*', 'italic text')}
            className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
            title="Italic"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('`', '`', 'code')}
            className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
            title="Inline code"
          >
            <Code className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('> ', '', 'Quote')}
            className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
            title="Blockquote"
          >
            <Quote className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet('- ', '', 'List item')}
            className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
            title="Bullet list"
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              insertSnippet('\n| Column A | Column B |\n| --- | --- |\n| Value 1 | Value 2 |\n')
            }
            className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
            title="Insert table"
          >
            <TableIcon className="h-3.5 w-3.5" />
          </button>
          <span className="ml-auto font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
            {rendered.wordCount} words
          </span>
        </div>
      )}

      {pdfNotice && (
        <div className="border-b border-ink-success/30 bg-ink-success/10 px-4 py-1.5 font-mono text-[11px] font-medium text-ink-success">
          {pdfNotice}
        </div>
      )}

      {/* Workspace Body */}
      <div
        className={`grid flex-1 min-h-[56vh] ${
          isOwner && viewMode === 'split' ? 'grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-ink-border' : 'grid-cols-1'
        }`}
      >
        {isOwner && viewMode !== 'preview' && (
          <div className="flex flex-col bg-ink-void/40">
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              spellCheck={false}
              aria-label="Markdown editor"
              placeholder="# Start writing your Markdown document..."
              className="h-full min-h-[420px] w-full flex-1 resize-none bg-transparent p-5 font-mono text-[13px] leading-relaxed text-ink-primary outline-none placeholder:text-ink-tertiary"
            />
          </div>
        )}

        {(!isOwner || viewMode !== 'edit') && (
          <div
            onWheel={(e) => {
              if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                setZoom((z) => Math.min(200, Math.max(50, z + (e.deltaY < 0 ? 5 : -5))));
              }
            }}
            className="flex-1 max-h-[76vh] overflow-auto bg-ink-base/40 p-4 sm:p-6"
            data-testid="md-a4-viewport"
          >
            <div className="mx-auto flex justify-center">
              <div
                style={{
                  width: `${Math.round(794 * (zoom / 100))}px`,
                  height: `${Math.round(1123 * (zoom / 100))}px`,
                  flexShrink: 0,
                }}
                className="relative"
              >
                <article
                  style={{
                    width: '794px',
                    minHeight: '1123px',
                    transform: `scale(${zoom / 100})`,
                    transformOrigin: 'top left',
                  }}
                  className="rounded-lg border border-black/10 bg-white px-12 py-14 text-[#111827] shadow-[0_14px_40px_rgba(0,0,0,0.22)]"
                >
                  <div
                    className="mclm-md-prose mclm-paper-light-force"
                    dangerouslySetInnerHTML={{ __html: rendered.html }}
                  />
                </article>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
