import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjs from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  Bookmark,
  Download,
  FileText,
  FolderInput,
  Hand,
  Info,
  LayoutGrid,
  Minus,
  MousePointer2,
  PanelLeft,
  PanelRight,
  Plus,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import type { LibraryDocument, LibraryFolder } from '../../types';
import { getLibraryFilePublicUrl } from '../../storage/libraryStore';
import { formatBytes } from '../../utils/documentDecoders';
import { downloadPdfFromText } from '../../utils/documentExporters';
import { renderMarkdownToHtml } from '../../utils/markdownRenderer';
import { HoldToConfirmButton } from '../ui/MotionPrimitives';

if (pdfjs.GlobalWorkerOptions) {
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

interface AdobePdfReaderProps {
  doc: LibraryDocument;
  folders: LibraryFolder[];
  isOwner: boolean;
  onMoveFolder?: (docId: string, folderId: string | null) => Promise<void>;
  onDelete?: (docId: string) => Promise<void>;
}

const ZOOM_PRESETS = [50, 75, 100, 125, 150, 200];

const PdfPageCanvas: React.FC<{
  pdfDoc: any;
  pageNumber: number;
  zoom: number;
}> = ({ pdfDoc, pageNumber, zoom }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const pdfPage = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const scale = (zoom / 100) * 1.25;
        const viewport = pdfPage.getViewport({ scale });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        await pdfPage.render({ canvasContext: ctx, viewport }).promise;
      } catch {
        // Ignore cancelled renders
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNumber, zoom]);

  return (
    <div id={`pdf-page-${pageNumber}`} className="flex justify-center">
      <canvas
        ref={canvasRef}
        className="rounded-md bg-white shadow-[0_14px_40px_rgba(0,0,0,0.38)]"
      />
    </div>
  );
};

export const AdobePdfReader: React.FC<AdobePdfReaderProps> = ({
  doc,
  folders,
  isOwner,
  onMoveFolder,
  onDelete,
}) => {
  const [zoom, setZoom] = useState(100);
  const [numPages, setNumPages] = useState(1);
  const [leftOpen, setLeftOpen] = useState(true);
  const [leftTab, setLeftTab] = useState<'thumbs' | 'outline' | 'info'>('thumbs');
  const [rightOpen, setRightOpen] = useState(true);
  const [cursorMode, setCursorMode] = useState<'select' | 'pan'>('select');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [pdfLoadError, setPdfLoadError] = useState<string | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);

  const pdfUrl = useMemo(() => {
    if (doc.sourceDataUrl && doc.sourceDataUrl.startsWith('data:application/pdf')) {
      return doc.sourceDataUrl;
    }
    if (doc.storagePath && doc.storagePath.toLowerCase().endsWith('.pdf')) {
      return getLibraryFilePublicUrl(doc.storagePath);
    }
    return null;
  }, [doc.sourceDataUrl, doc.storagePath]);

  const renderedFallback = useMemo(
    () => renderMarkdownToHtml(doc.contentText || '# Empty PDF\n\nNo extracted text available.'),
    [doc.contentText]
  );

  // Load binary PDF with statically bundled pdfjs-dist
  useEffect(() => {
    let cancelled = false;
    setPdfDoc(null);
    setPdfLoadError(null);

    if (!pdfUrl) {
      setNumPages(1);
      return;
    }

    (async () => {
      try {
        const task = pdfjs.getDocument({ url: pdfUrl });
        const loaded = await task.promise;
        if (cancelled) return;
        setPdfDoc(loaded);
        setNumPages(loaded.numPages || 1);
      } catch {
        if (!cancelled) {
          setPdfLoadError('Showing continuous document preview.');
          setNumPages(1);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pdfUrl, doc.contentText]);

  const handleDownload = () => {
    if (pdfUrl && pdfUrl.startsWith('data:application/pdf')) {
      const a = document.createElement('a');
      a.href = pdfUrl;
      a.download = doc.filename.endsWith('.pdf') ? doc.filename : `${doc.title}.pdf`;
      a.click();
      return;
    }
    const safeName = doc.title.replace(/[^a-zA-Z0-9._-]+/g, '_') || 'document';
    downloadPdfFromText(doc.title, doc.contentText || '', `${safeName}.pdf`);
  };

  const scrollToPage = (p: number) => {
    const el = document.getElementById(`pdf-page-${p}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return 0;
    const text = (doc.contentText || '').toLowerCase();
    return text.split(q).length - 1;
  }, [searchQuery, doc.contentText]);

  const currentFolder = folders.find((f) => f.id === doc.folderId);

  return (
    <div
      className="flex h-[80vh] flex-col rounded-2xl border border-ink-border bg-ink-elevated overflow-hidden"
      data-testid="adobe-pdf-reader"
    >
      {/* Top Toolbar (Continuous Scroll — No Page-by-Page Mode) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-border bg-ink-base px-2.5 py-2 sm:px-3 shrink-0">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLeftOpen((v) => !v)}
            aria-label="Toggle left rail"
            title="Toggle sidebar"
            className={`rounded-lg p-1.5 transition ${
              leftOpen
                ? 'bg-ink-accent/15 text-ink-accent'
                : 'text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary'
            }`}
          >
            <PanelLeft className="h-4 w-4" />
          </button>
          <span className="inline-flex shrink-0 items-center rounded-md border border-ink-accent/40 bg-ink-accent/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-ink-accent">
            PDF
          </span>
          <span className="max-w-[200px] sm:max-w-[300px] truncate font-heading text-xs sm:text-sm font-bold text-ink-primary">
            {doc.title}
          </span>
        </div>

        {/* Center: Cursor Toggle & Zoom */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="hidden sm:inline-flex items-center rounded-lg border border-ink-border bg-ink-elevated px-2.5 py-1 font-mono text-[11px] text-ink-secondary">
            {numPages} page{numPages === 1 ? '' : 's'}
          </span>

          <div className="hidden sm:inline-flex items-center rounded-lg border border-ink-border bg-ink-elevated p-0.5">
            <button
              type="button"
              onClick={() => setCursorMode('select')}
              title="Select tool"
              aria-label="Select cursor mode"
              className={`rounded p-1 ${
                cursorMode === 'select'
                  ? 'bg-ink-accent text-ink-accent-contrast'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <MousePointer2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setCursorMode('pan')}
              title="Pan tool"
              aria-label="Pan cursor mode"
              className={`rounded p-1 ${
                cursorMode === 'pan'
                  ? 'bg-ink-accent text-ink-accent-contrast'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <Hand className="h-3.5 w-3.5" />
            </button>
          </div>

          <div
            className="inline-flex items-center gap-0.5 rounded-lg border border-ink-border bg-ink-elevated px-1 py-0.5"
            title="Zoom (or Ctrl/Cmd + Scroll / Trackpad Pinch)"
          >
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(50, z - 15))}
              aria-label="Zoom out"
              className="rounded p-1 text-ink-secondary hover:text-ink-primary"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <select
              aria-label="Zoom level"
              value={ZOOM_PRESETS.includes(zoom) ? String(zoom) : 'custom'}
              onChange={(e) => {
                if (e.target.value !== 'custom') setZoom(Number(e.target.value));
              }}
              className="bg-transparent font-mono text-[11px] font-semibold text-ink-primary outline-none"
            >
              {!ZOOM_PRESETS.includes(zoom) && <option value="custom">{zoom}%</option>}
              {ZOOM_PRESETS.map((z) => (
                <option key={z} value={z}>{z}%</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(220, z + 15))}
              aria-label="Zoom in"
              className="rounded p-1 text-ink-secondary hover:text-ink-primary"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Right: Find, Print, Download, Panel */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Find in PDF"
            title="Find in PDF"
            className={`rounded-lg p-1.5 transition ${
              searchOpen
                ? 'bg-ink-accent/15 text-ink-accent'
                : 'text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary'
            }`}
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            aria-label="Print PDF"
            title="Print"
            className="hidden sm:inline-flex rounded-lg p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
          >
            <Printer className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleDownload}
            aria-label="Download PDF"
            className="inline-flex items-center gap-1 rounded-lg bg-ink-accent px-2.5 py-1.5 text-[11px] font-semibold text-ink-accent-contrast hover:brightness-110"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Download</span>
          </button>
          <button
            type="button"
            onClick={() => setRightOpen((v) => !v)}
            aria-label="Toggle right tools panel"
            title="Toggle tools panel"
            className={`rounded-lg p-1.5 transition ${
              rightOpen
                ? 'bg-ink-accent/15 text-ink-accent'
                : 'text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary'
            }`}
          >
            <PanelRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="flex shrink-0 items-center gap-2 border-b border-ink-border bg-ink-base/70 px-4 py-2">
          <Search className="h-3.5 w-3.5 text-ink-accent" />
          <input
            type="text"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search inside document…"
            className="flex-1 bg-transparent text-xs text-ink-primary outline-none placeholder:text-ink-tertiary"
          />
          {searchQuery && (
            <span className="font-mono text-[10px] text-ink-secondary">
              {searchMatches} match{searchMatches === 1 ? '' : 'es'}
            </span>
          )}
        </div>
      )}

      {/* Main Fixed-Height 3-Pane Reader with Continuous Scroll */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {leftOpen && (
          <aside className="hidden md:flex w-48 shrink-0 flex-col border-r border-ink-border bg-ink-base/60">
            <div className="flex border-b border-ink-border shrink-0">
              {(
                [
                  { id: 'thumbs', icon: LayoutGrid, label: 'Pages' },
                  { id: 'outline', icon: Bookmark, label: 'Outline' },
                  { id: 'info', icon: Info, label: 'Info' },
                ] as const
              ).map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLeftTab(id)}
                  className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-semibold transition ${
                    leftTab === id
                      ? 'border-b-2 border-ink-accent text-ink-accent'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {leftTab === 'thumbs' &&
                Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => scrollToPage(p)}
                    className="flex w-full flex-col items-center gap-1 rounded-xl border border-ink-border bg-ink-elevated p-2 transition hover:border-ink-accent/45"
                  >
                    <div className="flex h-20 w-full items-center justify-center rounded-md border border-black/10 bg-white text-gray-500">
                      <FileText className="h-4 w-4 opacity-40" />
                    </div>
                    <span className="font-mono text-[10px] text-ink-secondary">Page {p}</span>
                  </button>
                ))}

              {leftTab === 'outline' && (
                <div className="space-y-1">
                  {renderedFallback.headings.length === 0 ? (
                    <p className="text-[11px] text-ink-secondary">No bookmarks detected.</p>
                  ) : (
                    renderedFallback.headings.map((h) => (
                      <a
                        key={h.id}
                        href={`#${h.id}`}
                        className="block truncate rounded-md px-2 py-1 text-[11px] text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
                        style={{ paddingLeft: `${(h.level - 1) * 8 + 8}px` }}
                      >
                        {h.text}
                      </a>
                    ))
                  )}
                </div>
              )}

              {leftTab === 'info' && (
                <dl className="space-y-2 text-[11px]">
                  <div>
                    <dt className="font-mono uppercase text-[9px] text-ink-tertiary">File</dt>
                    <dd className="break-all text-ink-primary">{doc.filename}</dd>
                  </div>
                  <div>
                    <dt className="font-mono uppercase text-[9px] text-ink-tertiary">Size</dt>
                    <dd className="font-mono text-ink-primary">{formatBytes(doc.fileSizeBytes)}</dd>
                  </div>
                  <div>
                    <dt className="font-mono uppercase text-[9px] text-ink-tertiary">Pages</dt>
                    <dd className="font-mono text-ink-primary">{numPages}</dd>
                  </div>
                </dl>
              )}
            </div>
          </aside>
        )}

        {/* Fixed Scrollable Whole-PDF Viewport */}
        <div
          ref={viewportRef}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              setZoom((z) => Math.min(220, Math.max(50, z + (e.deltaY < 0 ? 5 : -5))));
            }
          }}
          className={`flex-1 overflow-auto bg-ink-void/70 p-4 sm:p-6 ${
            cursorMode === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-text'
          }`}
        >
          {pdfLoadError && (
            <div className="mx-auto mb-3 max-w-[794px] rounded-lg border border-ink-border bg-ink-elevated px-3 py-1.5 font-mono text-[10px] text-ink-secondary">
              {pdfLoadError}
            </div>
          )}

          {pdfDoc ? (
            <div className="flex flex-col items-center gap-5 pb-8">
              {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
                <PdfPageCanvas key={p} pdfDoc={pdfDoc} pageNumber={p} zoom={zoom} />
              ))}
            </div>
          ) : (
            <div className="mx-auto flex justify-center pb-8">
              <div
                style={{
                  width: `${Math.round(794 * (zoom / 100))}px`,
                  minHeight: `${Math.round(1123 * (zoom / 100))}px`,
                  flexShrink: 0,
                }}
              >
                <article
                  style={{
                    width: '794px',
                    minHeight: '1123px',
                    transform: `scale(${zoom / 100})`,
                    transformOrigin: 'top left',
                  }}
                  className="rounded-lg border border-black/10 bg-white px-12 py-14 text-[#111827] shadow-[0_14px_40px_rgba(0,0,0,0.38)]"
                >
                  <div
                    className="mclm-md-prose mclm-paper-light-force"
                    dangerouslySetInnerHTML={{ __html: renderedFallback.html }}
                  />
                </article>
              </div>
            </div>
          )}
        </div>

        {rightOpen && (
          <aside className="hidden lg:flex w-56 shrink-0 flex-col border-l border-ink-border bg-ink-base/60 p-3.5 space-y-4 overflow-y-auto">
            <div>
              <h3 className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                Document Tools
              </h3>
              <button
                type="button"
                onClick={handleDownload}
                className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-ink-accent px-3 py-2 text-xs font-semibold text-ink-accent-contrast hover:brightness-110"
              >
                <Download className="h-3.5 w-3.5" /> Export PDF
              </button>
            </div>

            <div className="rounded-xl border border-ink-border bg-ink-elevated p-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-ink-secondary">Format</span>
                <span className="font-mono font-bold text-ink-accent">PDF</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Size</span>
                <span className="font-mono text-ink-primary">{formatBytes(doc.fileSizeBytes)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Folder</span>
                <span className="truncate max-w-[100px] text-ink-primary">
                  {currentFolder?.name || 'Root'}
                </span>
              </div>
            </div>

            {isOwner && (
              <div className="space-y-3 border-t border-ink-border pt-3">
                <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                  Owner Actions
                </h4>
                {onMoveFolder && (
                  <label className="block space-y-1">
                    <span className="inline-flex items-center gap-1 text-[11px] text-ink-secondary">
                      <FolderInput className="h-3 w-3" /> Move to folder
                    </span>
                    <select
                      value={doc.folderId || ''}
                      onChange={(e) => onMoveFolder(doc.id, e.target.value || null)}
                      className="w-full rounded-lg border border-ink-border bg-ink-elevated px-2.5 py-1.5 text-xs text-ink-primary outline-none"
                    >
                      <option value="">Root</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>{f.name}</option>
                      ))}
                    </select>
                  </label>
                )}
                {onDelete && (
                  <HoldToConfirmButton
                    onConfirm={() => onDelete(doc.id)}
                    label="Hold to Delete PDF"
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                    className="w-full justify-center rounded-xl border border-ink-danger/35 bg-ink-danger/10 px-3 py-2 text-xs font-semibold text-ink-danger"
                  />
                )}
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
};
