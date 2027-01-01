import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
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

interface AdobePdfReaderProps {
  doc: LibraryDocument;
  folders: LibraryFolder[];
  isOwner: boolean;
  onMoveFolder?: (docId: string, folderId: string | null) => Promise<void>;
  onDelete?: (docId: string) => Promise<void>;
}

const ZOOM_PRESETS = [50, 75, 100, 125, 150, 200];

export const AdobePdfReader: React.FC<AdobePdfReaderProps> = ({
  doc,
  folders,
  isOwner,
  onMoveFolder,
  onDelete,
}) => {
  const [zoom, setZoom] = useState(100);
  const [page, setPage] = useState(1);
  const [numPages, setNumPages] = useState(1);
  const [leftOpen, setLeftOpen] = useState(true);
  const [leftTab, setLeftTab] = useState<'thumbs' | 'outline' | 'info'>('thumbs');
  const [rightOpen, setRightOpen] = useState(true);
  const [cursorMode, setCursorMode] = useState<'select' | 'pan'>('select');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [binaryPdfReady, setBinaryPdfReady] = useState(false);
  const [pdfLoadError, setPdfLoadError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfDocRef = useRef<{ numPages: number; getPage: (n: number) => Promise<any> } | null>(null);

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

  // Load binary PDF with pdfjs-dist when available
  useEffect(() => {
    let cancelled = false;
    setBinaryPdfReady(false);
    setPdfLoadError(null);
    setPage(1);
    pdfDocRef.current = null;

    if (!pdfUrl) {
      setNumPages(Math.max(1, Math.ceil((doc.contentText || '').length / 2600)));
      return;
    }

    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
        if (workerMod?.default && pdfjs.GlobalWorkerOptions) {
          pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
        }
        const task = pdfjs.getDocument({ url: pdfUrl });
        const loaded = await task.promise;
        if (cancelled) return;
        pdfDocRef.current = loaded;
        setNumPages(loaded.numPages || 1);
        setBinaryPdfReady(true);
      } catch {
        if (!cancelled) {
          setPdfLoadError('Using structured PDF preview (binary file unavailable).');
          setNumPages(1);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pdfUrl, doc.contentText]);

  // Render active page to high-DPI canvas when binary PDF is loaded
  useEffect(() => {
    if (!binaryPdfReady || !pdfDocRef.current || !canvasRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const pdfPage = await pdfDocRef.current!.getPage(page);
        if (cancelled || !canvasRef.current) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const scale = (zoom / 100) * 1.35;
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
        // Silent fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [binaryPdfReady, page, zoom]);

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

  const handlePrint = () => {
    window.print();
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
      className="flex h-full min-h-[72vh] flex-col rounded-2xl border border-ink-border bg-ink-elevated overflow-hidden"
      data-testid="adobe-pdf-reader"
    >
      {/* Top Adobe-style Document Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-border bg-ink-base px-2.5 py-2 sm:px-3">
        {/* Left group: rails + tab title */}
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLeftOpen((v) => !v)}
            aria-label="Toggle left rail"
            title="Toggle Thumbnails / Outline rail"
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
          <span className="max-w-[180px] sm:max-w-[260px] truncate font-heading text-xs sm:text-sm font-bold text-ink-primary">
            {doc.title}
          </span>
        </div>

        {/* Center group: Page nav, Cursor toggle, Zoom */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center gap-1 rounded-lg border border-ink-border bg-ink-elevated px-1 py-0.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              aria-label="Previous page"
              className="rounded p-1 text-ink-secondary hover:text-ink-primary disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <input
              type="number"
              min={1}
              max={numPages}
              value={page}
              aria-label="Current page number"
              onChange={(e) => {
                const v = Math.max(1, Math.min(numPages, Number(e.target.value) || 1));
                setPage(v);
              }}
              className="w-9 bg-transparent text-center font-mono text-[11px] font-semibold text-ink-primary outline-none"
            />
            <span className="font-mono text-[11px] text-ink-secondary">/ {numPages}</span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(numPages, p + 1))}
              disabled={page >= numPages}
              aria-label="Next page"
              className="rounded p-1 text-ink-secondary hover:text-ink-primary disabled:opacity-35"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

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

          <div className="inline-flex items-center gap-0.5 rounded-lg border border-ink-border bg-ink-elevated px-1 py-0.5">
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
                if (e.target.value === 'fit-width') setZoom(115);
                else if (e.target.value === 'fit-page') setZoom(90);
                else if (e.target.value !== 'custom') setZoom(Number(e.target.value));
              }}
              className="bg-transparent font-mono text-[11px] font-semibold text-ink-primary outline-none"
            >
              {!ZOOM_PRESETS.includes(zoom) && <option value="custom">{zoom}%</option>}
              {ZOOM_PRESETS.map((z) => (
                <option key={z} value={z}>
                  {z}%
                </option>
              ))}
              <option value="fit-width">Fit Width</option>
              <option value="fit-page">Fit Page</option>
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

        {/* Right group: Find, Print, Download, Right panel */}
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
            onClick={handlePrint}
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

      {/* Optional Find-in-PDF Bar */}
      {searchOpen && (
        <div className="flex items-center gap-2 border-b border-ink-border bg-ink-base/70 px-4 py-2">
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

      {/* Main 3-Pane Reader */}
      <div className="flex flex-1 min-h-[58vh] overflow-hidden">
        {/* Left Collapsible Rail */}
        {leftOpen && (
          <aside className="hidden md:flex w-52 shrink-0 flex-col border-r border-ink-border bg-ink-base/60">
            <div className="flex border-b border-ink-border">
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
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {leftTab === 'thumbs' &&
                Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPage(p)}
                    className={`group flex w-full flex-col items-center gap-1 rounded-xl border p-2 transition ${
                      page === p
                        ? 'border-ink-accent bg-ink-accent/10'
                        : 'border-ink-border bg-ink-elevated hover:border-ink-accent/40'
                    }`}
                  >
                    <div className="flex h-24 w-full items-center justify-center rounded-md border border-black/10 bg-white text-[10px] font-mono text-gray-500">
                      <FileText className="h-5 w-5 opacity-40" />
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

        {/* Center Viewport — Compact A4 Scrolling + Ctrl/Cmd Wheel & Trackpad Zoom */}
        <div
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              setZoom((z) => Math.min(220, Math.max(50, z + (e.deltaY < 0 ? 5 : -5))));
            }
          }}
          className={`flex-1 max-h-[76vh] overflow-auto bg-ink-void/70 p-4 sm:p-6 ${
            cursorMode === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-text'
          }`}
        >
          {pdfLoadError && (
            <div className="mx-auto mb-3 max-w-[816px] rounded-lg border border-ink-border bg-ink-elevated px-3 py-1.5 font-mono text-[10px] text-ink-secondary">
              {pdfLoadError}
            </div>
          )}

          {binaryPdfReady ? (
            <div className="flex justify-center">
              <canvas
                ref={canvasRef}
                className="rounded-lg bg-white shadow-[0_22px_60px_rgba(0,0,0,0.45)]"
              />
            </div>
          ) : (
            <div
              className="mx-auto origin-top transition-transform duration-150"
              style={{
                maxWidth: '816px',
                transform: `scale(${zoom / 100})`,
                marginBottom: `${Math.max(0, (zoom - 100) * 6)}px`,
              }}
            >
              <article className="mclm-docx-sheet rounded-xl border border-black/10 bg-white px-7 py-10 sm:px-14 sm:py-14 text-[#111827] shadow-[0_22px_60px_rgba(0,0,0,0.4)]">
                <div
                  className="mclm-md-prose mclm-paper-light-force"
                  dangerouslySetInnerHTML={{ __html: renderedFallback.html }}
                />
              </article>
            </div>
          )}
        </div>

        {/* Right Collapsible Tools Panel */}
        {rightOpen && (
          <aside className="hidden lg:flex w-60 shrink-0 flex-col border-l border-ink-border bg-ink-base/60 p-3.5 space-y-4">
            <div>
              <h3 className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                Document Tools
              </h3>
              <button
                type="button"
                onClick={handleDownload}
                className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-ink-accent px-3 py-2 text-xs font-semibold text-ink-accent-contrast hover:brightness-110"
              >
                <Download className="h-3.5 w-3.5" /> Export / Download PDF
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
                <span className="truncate max-w-[110px] text-ink-primary">
                  {currentFolder?.name || 'Root'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Visibility</span>
                <span className="font-mono text-[10px] text-ink-success">
                  {doc.isPublic ? 'Public (Guest Read)' : 'Owner Only'}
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
                      <option value="">Unfiled (Root)</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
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
