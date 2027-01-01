import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Download,
  FileDown,
  FilePlus2,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Plus,
  Save,
  SeparatorHorizontal,
  Table as TableIcon,
  Underline,
} from 'lucide-react';
import type { LibraryDocument } from '../../types';
import {
  buildPdfBlobFromContent,
  downloadDocxFromText,
  downloadPdfFromText,
} from '../../utils/documentExporters';
import { ProgressActionButton } from '../ui/MotionPrimitives';

interface DocxStudioProps {
  doc: LibraryDocument;
  isOwner: boolean;
  onSaveContent: (docId: string, contentText: string, title?: string) => Promise<void>;
  onSavePdfToLibrary?: (sourceDoc: LibraryDocument, pdfBlob: Blob, title: string) => Promise<void>;
}

type SaveState = 'idle' | 'saving' | 'saved';

function ensureHtmlContent(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '<p>Start writing your document here…</p>';
  if (/<(h[1-6]|p|ul|ol|table|div|blockquote)\b/i.test(trimmed)) return trimmed;
  return trimmed
    .split(/\n{2,}/)
    .map((block) => `<p>${block.replace(/\n/g, '<br/>')}</p>`)
    .join('\n');
}

export const DocxStudio: React.FC<DocxStudioProps> = ({
  doc,
  isOwner,
  onSaveContent,
  onSavePdfToLibrary,
}) => {
  const [title, setTitle] = useState(doc.title || 'Untitled Document');
  const [html, setHtml] = useState(() => ensureHtmlContent(doc.contentText));
  const [zoom, setZoom] = useState(85);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const lastSavedRef = useRef(`${doc.id}::${doc.title}::${ensureHtmlContent(doc.contentText)}`);

  useEffect(() => {
    const nextHtml = ensureHtmlContent(doc.contentText);
    setTitle(doc.title || 'Untitled Document');
    setHtml(nextHtml);
    setSaveState('idle');
    lastSavedRef.current = `${doc.id}::${doc.title}::${nextHtml}`;
    if (editorRef.current && editorRef.current.innerHTML !== nextHtml) {
      editorRef.current.innerHTML = nextHtml;
    }
  }, [doc.id]);

  // Debounced auto-save for Owner
  useEffect(() => {
    if (!isOwner) return;
    const key = `${doc.id}::${title}::${html}`;
    if (key === lastSavedRef.current) return;

    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      await onSaveContent(doc.id, html, title);
      lastSavedRef.current = key;
      setSaveState('saved');
      window.setTimeout(() => setSaveState((s) => (s === 'saved' ? 'idle' : s)), 1800);
    }, 650);

    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [html, title, doc.id, isOwner, onSaveContent]);

  const exec = (cmd: string, value?: string) => {
    if (!isOwner) return;
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
    if (editorRef.current) setHtml(editorRef.current.innerHTML);
  };

  const insertTable = () => {
    exec(
      'insertHTML',
      '<table style="width:100%;border-collapse:collapse;margin:14px 0;"><thead><tr><th style="border:1px solid #cbd5e1;padding:6px 8px;">Header 1</th><th style="border:1px solid #cbd5e1;padding:6px 8px;">Header 2</th></tr></thead><tbody><tr><td style="border:1px solid #cbd5e1;padding:6px 8px;">Cell 1</td><td style="border:1px solid #cbd5e1;padding:6px 8px;">Cell 2</td></tr></tbody></table><p></p>'
    );
  };

  const insertPageBreak = () => {
    exec('insertHTML', '<div class="mclm-page-break" contenteditable="false"><span>Page Break</span></div><p></p>');
  };

  const insertLink = () => {
    const url = window.prompt('Enter URL (https://...):', 'https://');
    if (url && url.trim()) exec('createLink', url.trim());
  };

  const handleManualSave = async () => {
    if (!isOwner) return;
    setSaveState('saving');
    await onSaveContent(doc.id, html, title);
    lastSavedRef.current = `${doc.id}::${title}::${html}`;
    setSaveState('saved');
  };

  const handleExportDocx = async () => {
    const safeName = title.replace(/[^a-zA-Z0-9._-]+/g, '_') || 'document';
    await downloadDocxFromText(title, html, `${safeName}.docx`, { isHtml: true });
  };

  const handleExportPdf = async () => {
    const safeName = title.replace(/[^a-zA-Z0-9._-]+/g, '_') || 'document';
    downloadPdfFromText(title, html, `${safeName}.pdf`, { isHtml: true });
    setPdfNotice('PDF downloaded');
    window.setTimeout(() => setPdfNotice(null), 2200);
  };

  const handleSavePdfToLibrary = async () => {
    if (!onSavePdfToLibrary) return;
    const blob = buildPdfBlobFromContent(title, html, { isHtml: true });
    await onSavePdfToLibrary(doc, blob, title);
    setPdfNotice('Saved PDF to Library folder');
    window.setTimeout(() => setPdfNotice(null), 2600);
  };

  return (
    <div className="flex h-full min-h-[68vh] flex-col rounded-2xl border border-ink-border bg-ink-elevated overflow-hidden">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-border bg-ink-base/80 px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="inline-flex shrink-0 items-center rounded-md border border-ink-accent-bright/40 bg-ink-accent/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-ink-accent">
            DOCX
          </span>
          {isOwner ? (
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-label="DOCX document title"
              className="min-w-0 flex-1 bg-transparent font-heading text-sm font-bold text-ink-primary outline-none focus:rounded-md focus:ring-1 focus:ring-ink-accent/50 px-1"
            />
          ) : (
            <h2 className="truncate font-heading text-sm font-bold text-ink-primary">{title}</h2>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isOwner && (
            <>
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
            onClick={handleExportDocx}
            className="inline-flex items-center gap-1 rounded-lg border border-ink-border bg-ink-elevated px-2.5 py-1.5 text-xs font-semibold text-ink-secondary hover:text-ink-primary"
            title="Export as .docx"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">.docx</span>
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
              onAction={handleSavePdfToLibrary}
              idleIcon={<FilePlus2 className="h-3.5 w-3.5" />}
              idleLabel="Save PDF to Library"
              loadingLabel="Saving PDF"
              successLabel="Saved to Folder"
              className="hidden lg:inline-flex items-center gap-1.5 rounded-lg border border-ink-accent/40 bg-ink-accent/10 px-2.5 py-1.5 text-xs font-semibold text-ink-accent hover:bg-ink-accent/20"
            />
          )}
        </div>
      </div>

      {/* Google Docs-style Formatting Toolbar (Owner Only) */}
      {isOwner && (
        <div className="flex flex-wrap items-center gap-1 border-b border-ink-border bg-ink-base/40 px-3 py-1.5">
          <select
            aria-label="Text style"
            defaultValue="p"
            onChange={(e) => exec('formatBlock', e.target.value)}
            className="rounded-md border border-ink-border bg-ink-elevated px-2 py-1 text-xs font-medium text-ink-primary outline-none"
          >
            <option value="p">Normal text</option>
            <option value="h1">Heading 1</option>
            <option value="h2">Heading 2</option>
            <option value="h3">Heading 3</option>
          </select>
          <span aria-hidden="true" className="mx-1 h-4 w-px bg-ink-border" />
          <button type="button" onClick={() => exec('bold')} className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary" title="Bold"><Bold className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => exec('italic')} className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary" title="Italic"><Italic className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => exec('underline')} className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary" title="Underline"><Underline className="h-3.5 w-3.5" /></button>
          <span aria-hidden="true" className="mx-1 h-4 w-px bg-ink-border" />
          <button type="button" onClick={() => exec('justifyLeft')} className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary" title="Align left"><AlignLeft className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => exec('justifyCenter')} className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary" title="Align center"><AlignCenter className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => exec('justifyRight')} className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary" title="Align right"><AlignRight className="h-3.5 w-3.5" /></button>
          <span aria-hidden="true" className="mx-1 h-4 w-px bg-ink-border" />
          <button type="button" onClick={() => exec('insertUnorderedList')} className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary" title="Bullet list"><List className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => exec('insertOrderedList')} className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary" title="Numbered list"><ListOrdered className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={insertTable} className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary" title="Insert table"><TableIcon className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={insertLink} className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary" title="Insert link"><LinkIcon className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={insertPageBreak} className="rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary" title="Insert page break"><SeparatorHorizontal className="h-3.5 w-3.5" /></button>
        </div>
      )}

      {pdfNotice && (
        <div className="border-b border-ink-success/30 bg-ink-success/10 px-4 py-1.5 font-mono text-[11px] font-medium text-ink-success">
          {pdfNotice}
        </div>
      )}

      {/* Compact Scrollable A4 Sheet Viewport with Zoom & Trackpad Pinch */}
      <div
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            setZoom((z) => Math.min(200, Math.max(50, z + (e.deltaY < 0 ? 5 : -5))));
          }
        }}
        data-testid="docx-a4-viewport"
        className="flex-1 max-h-[76vh] overflow-auto bg-ink-base/50 p-4 sm:p-6"
      >
        <div className="mx-auto flex justify-center">
          <div
            style={{
              width: `${Math.round(794 * (zoom / 100))}px`,
              minHeight: `${Math.round(1123 * (zoom / 100))}px`,
              flexShrink: 0,
            }}
            className="relative"
          >
            <div
              ref={editorRef}
              contentEditable={isOwner}
              suppressContentEditableWarning
              aria-label={isOwner ? 'DOCX rich text editor' : 'DOCX read-only viewer'}
              onInput={(e) => {
                if (!isOwner) return;
                setHtml(e.currentTarget.innerHTML);
              }}
              dangerouslySetInnerHTML={!isOwner ? { __html: html } : undefined}
              style={{
                width: '794px',
                minHeight: '1123px',
                transform: `scale(${zoom / 100})`,
                transformOrigin: 'top left',
              }}
              className={`mclm-docx-sheet rounded-lg border border-black/10 bg-white px-12 py-14 text-[#111827] shadow-[0_14px_40px_rgba(0,0,0,0.22)] outline-none ${
                isOwner ? 'focus:ring-2 focus:ring-ink-accent/40' : 'cursor-default select-text'
              }`}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
