import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Bold,
  Bookmark,
  Check,
  ChevronDown,
  Code,
  Columns2,
  Download,
  ExternalLink,
  Eye,
  FileDown,
  FilePlus2,
  FileText,
  Hand,
  Heading2,
  Info,
  Italic,
  LayoutGrid,
  Link as LinkIcon,
  List,
  ListOrdered,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  MousePointer2,
  PanelLeft,
  Plus,
  Printer,
  Quote,
  Redo2,
  RemoveFormatting,
  Save,
  Search,
  SeparatorHorizontal,
  Strikethrough,
  Table as TableIcon,
  Underline,
  Undo2,
  X,
} from 'lucide-react';
import type { LibraryDocument, LibraryFolder } from '../../types';
import { getLibraryFilePublicUrl } from '../../storage/libraryStore';
import { formatBytes } from '../../utils/documentDecoders';
import {
  buildPdfBlobFromContent,
  downloadDocxFromText,
  downloadMarkdown,
  downloadPdfFromText,
} from '../../utils/documentExporters';
import {
  enterNativeFullscreen,
  exitNativeFullscreen,
  openDocumentInBrowserReader,
} from '../../utils/fullscreen';
import { renderMarkdownToHtml, stripHtmlToPlainText } from '../../utils/markdownRenderer';
import { computeSafeCanvasMetrics, loadPdfDocumentRobust } from '../../utils/pdfEngine';
import { useBackDismiss } from '../../utils/useBackNavigation';
import {
  getDocumentExtension,
  isCompactViewport,
  isLikelyBinaryContent,
  isMobileWebView,
  sanitizeDocumentHtml,
} from '../../utils/webviewCompat';

interface DocumentStudioProps {
  doc: LibraryDocument;
  folders: LibraryFolder[];
  siblings: LibraryDocument[];
  isOwner: boolean;
  onBack: (folderId: string | null) => void;
  onSelectSibling: (docId: string) => void;
  onSaveContent: (docId: string, contentText: string, title?: string) => Promise<void>;
  onSavePdfToLibrary?: (sourceDoc: LibraryDocument, pdfBlob: Blob, title: string) => Promise<void>;
}

const ZOOM_PRESETS = [50, 75, 85, 100, 125, 150, 175, 200];

function ensureHtmlContent(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '<p>Start writing your document here…</p>';
  if (isLikelyBinaryContent(trimmed)) {
    return '<p>This document contains raw binary data (for example a compressed Word archive) that cannot be displayed inline. Download the original file to view it safely.</p>';
  }
  const html = /<(h[1-6]|p|ul|ol|table|div|blockquote)\b/i.test(trimmed)
    ? trimmed
    : trimmed
        .split(/\n{2,}/)
        .map((block) => `<p>${block.replace(/\n/g, '<br/>')}</p>`)
        .join('\n');
  return sanitizeDocumentHtml(html);
}

function extractHtmlHeadings(html: string): Array<{ level: number; text: string; id: string }> {
  const results: Array<{ level: number; text: string; id: string }> = [];
  const regex = /<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = regex.exec(html || '')) !== null) {
    const text = stripHtmlToPlainText(match[2]).trim();
    if (!text) continue;
    results.push({
      level: Number(match[1]),
      text,
      id: `doc-heading-${idx++}`,
    });
  }
  return results;
}

const PdfContinuousPage: React.FC<{
  pdfDoc: any;
  pageNumber: number;
  zoom: number;
  aspectRatio?: number;
}> = ({ pdfDoc, pageNumber, zoom, aspectRatio = 1.414 }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [inView, setInView] = useState(pageNumber <= 2);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setInView(entry.isIntersecting);
      },
      { rootMargin: isCompactViewport() ? '500px 0px' : '900px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let renderTask: any = null;
    const canvas = canvasRef.current;
    if (!inView) {
      // Free backing GPU/RAM buffer on mobile WebViews when far offscreen
      if (canvas && isCompactViewport()) {
        canvas.width = 0;
        canvas.height = 0;
      }
      return;
    }
    (async () => {
      try {
        const pdfPage = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;
        const isMobile = isCompactViewport() || isMobileWebView();
        const scale = (zoom / 100) * 1.25;
        const viewport = pdfPage.getViewport({ scale });
        const maxDpr = isMobile ? 1.5 : 2;
        const requestedDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
        const { dpr, pixelWidth, pixelHeight } = computeSafeCanvasMetrics(
          viewport.width,
          viewport.height,
          requestedDpr,
          isMobile
        );
        const target = canvasRef.current;
        const ctx = target.getContext('2d', { alpha: false });
        if (!ctx) return;
        target.width = pixelWidth;
        target.height = pixelHeight;
        target.style.width = `${Math.round(viewport.width)}px`;
        target.style.height = `${Math.round(viewport.height)}px`;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pixelWidth, pixelHeight);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderTask = pdfPage.render({ canvasContext: ctx, viewport });
        await renderTask.promise;
      } catch {
        // Ignore cancelled renders on rapid zoom or unmount
      }
    })();
    return () => {
      cancelled = true;
      try {
        renderTask?.cancel?.();
      } catch {
        // ignore cancel errors
      }
    };
  }, [pdfDoc, pageNumber, zoom, inView]);

  const estWidth = Math.round(744 * (zoom / 100));
  const estHeight = Math.round(estWidth * aspectRatio);

  return (
    <div
      ref={containerRef}
      id={`studio-pdf-page-${pageNumber}`}
      className="flex justify-center"
      style={!inView ? { minHeight: `${estHeight}px`, minWidth: `${estWidth}px` } : undefined}
    >
      {inView ? (
        <canvas
          ref={canvasRef}
          className="rounded-md bg-white shadow-[0_12px_36px_rgba(0,0,0,0.34)]"
        />
      ) : (
        <div
          style={{ width: `${estWidth}px`, height: `${estHeight}px` }}
          className="flex items-center justify-center rounded-md border border-black/10 bg-white/90 font-mono text-xs text-gray-400 shadow-[0_8px_24px_rgba(0,0,0,0.2)]"
        >
          Page {pageNumber}
        </div>
      )}
    </div>
  );
};

export const DocumentStudio: React.FC<DocumentStudioProps> = ({
  doc,
  folders,
  siblings,
  isOwner,
  onBack,
  onSelectSibling,
  onSaveContent,
  onSavePdfToLibrary,
}) => {
  const isPdf = doc.fileType === 'pdf';
  const isDocx = doc.fileType === 'docx';
  const isMd = doc.fileType === 'md';
  const canEdit = isOwner && !isPdf;
  const docExt = getDocumentExtension(doc.filename);
  const isMacroWord = docExt === 'docm' || docExt === 'dotm';
  const displayTypeLabel = isMacroWord ? docExt : doc.fileType;
  const hasBinaryContent = useMemo(
    () => !isPdf && isLikelyBinaryContent(doc.contentText || ''),
    [isPdf, doc.contentText]
  );
  const originalFileUrl = useMemo(
    () => (doc.storagePath ? getLibraryFilePublicUrl(doc.storagePath) : null),
    [doc.storagePath]
  );

  const computeInitialZoom = (pdfMode: boolean) => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      if (pdfMode) {
        return Math.max(40, Math.min(100, Math.floor(((window.innerWidth - 36) / 765) * 100)));
      }
      return Math.max(50, Math.min(85, Math.floor(((window.innerWidth - 32) / 794) * 100)));
    }
    return pdfMode ? 100 : 85;
  };

  const [title, setTitle] = useState(doc.title || 'Untitled');
  const [content, setContent] = useState(() =>
    isDocx ? ensureHtmlContent(doc.contentText) : doc.contentText || ''
  );
  const [mdViewMode, setMdViewMode] = useState<'edit' | 'split' | 'preview'>(() =>
    canEdit ? (isCompactViewport() ? 'edit' : 'split') : 'preview'
  );
  const [zoom, setZoom] = useState(() => computeInitialZoom(isPdf));
  const [mobileReflow, setMobileReflow] = useState(() => !isPdf && isCompactViewport());
  const [railOpen, setRailOpen] = useState(() => (isCompactViewport() ? false : isPdf));
  const [railTab, setRailTab] = useState<'pages' | 'outline' | 'info'>(
    isPdf ? 'pages' : 'outline'
  );
  const [cursorMode, setCursorMode] = useState<'select' | 'pan'>('select');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [notice, setNotice] = useState<string | null>(null);
  const studioFrameRef = useRef<HTMLDivElement>(null);

  // Mobile hardware/gesture Back dismisses fullscreen or mobile navigator drawer first
  useBackDismiss(
    isFullscreen,
    () => {
      setIsFullscreen(false);
      void exitNativeFullscreen();
    },
    'doc-fullscreen'
  );
  useBackDismiss(
    Boolean(railOpen && isCompactViewport()),
    () => setRailOpen(false),
    'doc-rail'
  );

  // Keep state synced if OS/browser exits native fullscreen
  useEffect(() => {
    const onFsChange = () => {
      const d = document as Document & { webkitFullscreenElement?: Element | null };
      if (!d.fullscreenElement && !d.webkitFullscreenElement) {
        // Keep CSS fullscreen unless user explicitly exited; Esc listener handles desktop exit
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  const handleToggleFullscreen = async () => {
    if (isFullscreen) {
      setIsFullscreen(false);
      await exitNativeFullscreen();
    } else {
      setIsFullscreen(true);
      await enterNativeFullscreen(studioFrameRef.current);
    }
  };

  const handleOpenBrowserReader = () => {
    const ok = openDocumentInBrowserReader({
      title,
      fileType: doc.fileType,
      content,
      originalPdfUrl: isPdf ? pdfUrl || originalFileUrl : originalFileUrl,
    });
    if (!ok) {
      showNotice('Pop-up blocked — use Download original to open externally.');
    }
  };

  // PDF binary loader state
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfLoadError, setPdfLoadError] = useState<string | null>(null);
  const [pdfRetryKey, setPdfRetryKey] = useState(0);
  const [pdfAspectRatio, setPdfAspectRatio] = useState(1.414);
  const [numPages, setNumPages] = useState(1);

  const mdTextareaRef = useRef<HTMLTextAreaElement>(null);
  const docxEditorRef = useRef<HTMLDivElement>(null);
  const pinchDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(100);
  const saveTimerRef = useRef<number | null>(null);
  const lastSavedRef = useRef(
    `${doc.id}::${doc.title}::${isDocx ? ensureHtmlContent(doc.contentText) : doc.contentText || ''}`
  );

  // Sync state when switching documents
  useEffect(() => {
    const nextContent = isDocx ? ensureHtmlContent(doc.contentText) : doc.contentText || '';
    setTitle(doc.title || 'Untitled');
    setContent(nextContent);
    setMdViewMode(canEdit ? (isCompactViewport() ? 'edit' : 'split') : 'preview');
    setRailOpen(isCompactViewport() ? false : isPdf);
    setRailTab(isPdf ? 'pages' : 'outline');
    setZoom(computeInitialZoom(isPdf));
    setMobileReflow(!isPdf && isCompactViewport());
    setSaveState('idle');
    setExportOpen(false);
    setPdfLoadError(null);
    lastSavedRef.current = `${doc.id}::${doc.title}::${nextContent}`;
    if (docxEditorRef.current && isDocx) {
      docxEditorRef.current.innerHTML = nextContent;
    }
  }, [doc.id, isPdf, isDocx, canEdit]);

  // Close export popover on outside click / Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExportOpen(false);
        setSearchOpen(false);
        setIsFullscreen((prev) => {
          if (prev) void exitNativeFullscreen();
          return false;
        });
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    const onClick = () => setExportOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('click', onClick);
    };
  }, []);

  // Debounced auto-save for editable documents (MD & DOCX)
  useEffect(() => {
    if (!canEdit) return;
    const key = `${doc.id}::${title}::${content}`;
    if (key === lastSavedRef.current) return;

    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await onSaveContent(doc.id, content, title);
        lastSavedRef.current = key;
        setSaveState('saved');
        window.setTimeout(() => setSaveState((s) => (s === 'saved' ? 'idle' : s)), 1800);
      } catch {
        setSaveState('idle');
      }
    }, 650);

    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [content, title, doc.id, canEdit, onSaveContent]);

  const pdfUrl = useMemo(() => {
    if (!isPdf) return null;
    if (
      doc.sourceDataUrl &&
      (doc.sourceDataUrl.startsWith('data:application/pdf') ||
        doc.sourceDataUrl.startsWith('data:application/octet-stream'))
    ) {
      return doc.sourceDataUrl;
    }
    if (doc.storagePath) {
      return getLibraryFilePublicUrl(doc.storagePath);
    }
    return null;
  }, [isPdf, doc.sourceDataUrl, doc.storagePath]);

  useEffect(() => {
    let cancelled = false;
    let activeHandle: { destroy: () => void } | null = null;
    const abortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    setPdfDoc(null);
    setPdfLoadError(null);
    if (!isPdf || !pdfUrl) {
      setPdfLoading(false);
      setNumPages(1);
      return;
    }
    setPdfLoading(true);
    (async () => {
      try {
        const isMobile = isCompactViewport() || isMobileWebView();
        const handle = await loadPdfDocumentRobust(
          { url: pdfUrl },
          { preferMainThread: isMobile, signal: abortCtrl?.signal }
        );
        if (cancelled) {
          handle.destroy();
          return;
        }
        activeHandle = handle;
        const loaded = handle.pdf;
        // Measure page 1 aspect ratio & auto-fit mobile width accurately
        try {
          const p1 = await loaded.getPage(1);
          const vp1 = p1.getViewport({ scale: 1.25 });
          if (!cancelled && vp1.width > 0 && vp1.height > 0) {
            setPdfAspectRatio(vp1.height / vp1.width);
            if (isMobile) {
              const fit = Math.floor(((window.innerWidth - 36) / vp1.width) * 100);
              setZoom(Math.max(30, Math.min(110, fit)));
            }
          }
        } catch {
          // Keep default ratio if page 1 probe fails
        }
        if (cancelled) return;
        setPdfDoc(loaded);
        setNumPages(loaded.numPages || 1);
      } catch (err) {
        if (!cancelled) {
          setNumPages(1);
          setPdfLoadError(
            err instanceof Error ? err.message : 'PDF preview is unavailable on this device.'
          );
        }
      } finally {
        if (!cancelled) setPdfLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      abortCtrl?.abort();
      activeHandle?.destroy();
    };
  }, [isPdf, pdfUrl, pdfRetryKey]);

  const renderedMd = useMemo(
    () => (isDocx ? { html: '', headings: [], wordCount: 0 } : renderMarkdownToHtml(content)),
    [isDocx, content]
  );

  const headings = useMemo(
    () => (isDocx ? extractHtmlHeadings(content) : renderedMd.headings),
    [isDocx, content, renderedMd.headings]
  );

  const wordCount = useMemo(() => {
    if (isDocx) {
      return stripHtmlToPlainText(content).split(/\s+/).filter(Boolean).length;
    }
    return renderedMd.wordCount;
  }, [isDocx, content, renderedMd.wordCount]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return 0;
    const hay = (isDocx ? stripHtmlToPlainText(content) : content).toLowerCase();
    return hay.split(q).length - 1;
  }, [searchQuery, content, isDocx]);

  const activeFolder = folders.find((f) => f.id === doc.folderId) || null;

  const execDocx = (cmd: string, value?: string) => {
    if (!canEdit || !isDocx) return;
    docxEditorRef.current?.focus();
    document.execCommand(cmd, false, value);
    if (docxEditorRef.current) setContent(docxEditorRef.current.innerHTML);
  };

  const insertMd = (before: string, after = '', placeholder = '') => {
    if (!canEdit || !isMd || !mdTextareaRef.current) return;
    const el = mdTextareaRef.current;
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
    if (!canEdit) return;
    setSaveState('saving');
    await onSaveContent(doc.id, content, title);
    lastSavedRef.current = `${doc.id}::${title}::${content}`;
    setSaveState('saved');
    showNotice('Saved to Supabase');
  };

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2400);
  };

  const handleExport = async (fmt: 'pdf' | 'docx' | 'md') => {
    setExportOpen(false);
    const safeName = title.replace(/[^a-zA-Z0-9._-]+/g, '_') || 'document';
    if (fmt === 'pdf') {
      if (isPdf && pdfUrl && pdfUrl.startsWith('data:application/pdf')) {
        const a = document.createElement('a');
        a.href = pdfUrl;
        a.download = doc.filename.endsWith('.pdf') ? doc.filename : `${safeName}.pdf`;
        a.click();
      } else {
        downloadPdfFromText(title, content, `${safeName}.pdf`, { isHtml: isDocx });
      }
      showNotice('PDF exported');
    } else if (fmt === 'docx') {
      await downloadDocxFromText(title, content, `${safeName}.docx`, { isHtml: isDocx });
      showNotice('DOCX exported');
    } else {
      const mdOut = isDocx ? stripHtmlToPlainText(content) : content;
      downloadMarkdown(mdOut, `${safeName}.md`);
      showNotice('Markdown exported');
    }
  };

  const handleSavePdfCopy = async () => {
    if (!onSavePdfToLibrary || isPdf) return;
    setExportOpen(false);
    const blob = buildPdfBlobFromContent(title, content, { isHtml: isDocx });
    await onSavePdfToLibrary(doc, blob, title);
    showNotice('PDF copy saved to folder');
  };

  const scrollToHeading = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToPdfPage = (p: number) => {
    const el = document.getElementById(`studio-pdf-page-${p}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleWheelZoom = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      setMobileReflow(false);
      setZoom((z) => Math.min(220, Math.max(40, z + (e.deltaY < 0 ? 5 : -5))));
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchDistRef.current = Math.hypot(dx, dy);
      pinchStartZoomRef.current = zoom;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchDistRef.current && pinchDistRef.current > 10) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / pinchDistRef.current;
      const nextZoom = Math.min(220, Math.max(40, Math.round(pinchStartZoomRef.current * ratio)));
      setMobileReflow(false);
      setZoom(nextZoom);
    }
  };

  const handleTouchEnd = () => {
    pinchDistRef.current = null;
  };

  const formatBadgeClass = isPdf
    ? 'border-ink-accent/45 bg-ink-accent/12 text-ink-accent'
    : isDocx
      ? 'border-ink-border bg-ink-elevated text-ink-primary'
      : 'border-ink-success/40 bg-ink-success/10 text-ink-success';

  return (
    <section
      aria-label="Document Studio"
      data-testid="library-studio-view"
      className="mx-auto flex w-full max-w-[1600px] flex-col px-3 py-3 sm:px-6 sm:py-4"
    >
      {/* Unified WordCraft / PdfCraft Studio Frame */}
      <div
        ref={studioFrameRef}
        data-testid={isPdf ? 'adobe-pdf-reader' : undefined}
        data-fullscreen={isFullscreen ? 'true' : 'false'}
        className={
          isFullscreen
            ? 'fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-hidden bg-ink-elevated pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]'
            : 'flex h-[calc(100dvh-10.5rem)] min-h-[380px] sm:h-[84vh] sm:min-h-[600px] flex-col overflow-hidden rounded-2xl border border-ink-border bg-ink-elevated shadow-[0_18px_50px_rgba(0,0,0,0.22)]'
        }
      >
        {/* 1. Unified Title & Action Bar (NO Owner Actions / Move to folder) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-border bg-ink-base/90 px-2.5 py-2 sm:px-3.5 shrink-0">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (isFullscreen) {
                  setIsFullscreen(false);
                  void exitNativeFullscreen();
                  return;
                }
                onBack(activeFolder?.id || null);
              }}
              title={isFullscreen ? 'Exit fullscreen' : `Back to ${activeFolder?.name || 'Library'}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-ink-border bg-ink-elevated px-2.5 py-1.5 text-xs font-semibold text-ink-secondary transition hover:border-ink-accent/45 hover:text-ink-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline max-w-[140px] truncate">
                {activeFolder?.name || 'Library'}
              </span>
            </button>

            <span
              className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${formatBadgeClass}`}
            >
              {displayTypeLabel}
            </span>

            {canEdit ? (
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-label="Document title"
                className="min-w-0 flex-1 rounded-md bg-transparent px-1.5 py-0.5 font-heading text-sm font-bold text-ink-primary outline-none focus:bg-ink-elevated focus:ring-1 focus:ring-ink-accent/50"
              />
            ) : (
              <h1 className="min-w-0 truncate font-heading text-sm font-bold text-ink-primary">
                {title}
              </h1>
            )}

            {isPdf && (
              <span className="hidden md:inline-flex shrink-0 items-center gap-1 rounded-full border border-ink-border bg-ink-elevated px-2 py-0.5 font-mono text-[10px] text-ink-secondary">
                <Lock className="h-2.5 w-2.5" /> View Only
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {siblings.length > 1 && (
              <select
                aria-label="Switch document in folder"
                value={doc.id}
                onChange={(e) => onSelectSibling(e.target.value)}
                className="hidden xl:block max-w-[175px] rounded-lg border border-ink-border bg-ink-elevated px-2 py-1 text-[11px] font-medium text-ink-primary outline-none"
              >
                {siblings.map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.fileType.toUpperCase()}] {s.title}
                  </option>
                ))}
              </select>
            )}

            {canEdit && (
              <>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-ink-border bg-ink-elevated px-2.5 py-1 font-mono text-[10px] text-ink-secondary">
                  {saveState === 'saving' ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin text-ink-accent" /> Saving…
                    </>
                  ) : saveState === 'saved' ? (
                    <>
                      <Check className="h-3 w-3 text-ink-success" /> Saved
                    </>
                  ) : (
                    <>Synced</>
                  )}
                </span>
                <button
                  type="button"
                  onClick={handleManualSave}
                  className="inline-flex items-center gap-1 rounded-lg border border-ink-border bg-ink-elevated px-2.5 py-1.5 text-xs font-semibold text-ink-primary hover:border-ink-accent/45"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Save</span>
                </button>
              </>
            )}

            {/* Open in Browser's Fullscreen Reader */}
            <button
              type="button"
              onClick={handleOpenBrowserReader}
              data-testid="open-browser-reader"
              title="Open completely in browser reader"
              aria-label="Open in browser reader"
              className="inline-flex items-center gap-1 rounded-lg border border-ink-border bg-ink-elevated px-2 py-1.5 text-xs font-semibold text-ink-secondary transition hover:border-ink-accent/45 hover:text-ink-primary"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Reader</span>
            </button>

            {/* In-App Fullscreen Toggle */}
            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              data-testid="doc-fullscreen-trigger"
              title={isFullscreen ? 'Exit fullscreen' : 'Open fullscreen'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Toggle fullscreen'}
              className="inline-flex items-center gap-1 rounded-lg border border-ink-border bg-ink-elevated px-2 py-1.5 text-xs font-semibold text-ink-secondary transition hover:border-ink-accent/45 hover:text-ink-primary"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5 text-ink-accent" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>

            {/* Export / Download Popover */}
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setExportOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg bg-ink-accent px-2.5 py-1.5 text-xs font-semibold text-ink-accent-contrast hover:brightness-110"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{isPdf ? 'Download' : 'Export'}</span>
                <ChevronDown className="h-3 w-3 opacity-80" />
              </button>
              {exportOpen && (
                <div
                  style={{
                    backgroundColor: 'var(--ink-popover-bg)',
                    boxShadow: 'inset 0 1px 0 var(--ink-border-specular), var(--ink-popover-shadow)',
                  }}
                  className="absolute right-0 top-10 z-40 w-52 max-w-[calc(100vw-2rem)] rounded-xl border border-ink-border p-1.5 backdrop-blur-xl space-y-0.5"
                >
                  {originalFileUrl && (
                    <a
                      href={originalFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={doc.filename}
                      onClick={() => setExportOpen(false)}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink-primary hover:bg-ink-base"
                    >
                      <Download className="h-3.5 w-3.5 text-ink-accent" /> Download original
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      handleOpenBrowserReader();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink-primary hover:bg-ink-base"
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-ink-accent" /> Open in browser reader
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('pdf')}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink-primary hover:bg-ink-base"
                  >
                    <FileDown className="h-3.5 w-3.5 text-ink-accent" /> Export as .pdf
                  </button>
                  {!isPdf && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleExport('docx')}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink-primary hover:bg-ink-base"
                      >
                        <Download className="h-3.5 w-3.5 text-ink-secondary" /> Export as .docx
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExport('md')}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink-primary hover:bg-ink-base"
                      >
                        <Download className="h-3.5 w-3.5 text-ink-secondary" /> Export as .md
                      </button>
                      {canEdit && onSavePdfToLibrary && (
                        <>
                          <div className="my-1 border-t border-ink-border" />
                          <button
                            type="button"
                            onClick={handleSavePdfCopy}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink-accent hover:bg-ink-accent/10"
                          >
                            <FilePlus2 className="h-3.5 w-3.5" /> Save PDF copy to folder
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 2. Unified Secondary Ribbon: View Controls + WordCraft Formatting Controls */}
        <div className="mclm-no-scrollbar flex flex-nowrap items-center justify-between gap-2 overflow-x-auto border-b border-ink-border bg-ink-base/50 px-2.5 py-1.5 sm:flex-wrap sm:overflow-visible sm:px-3.5 shrink-0">
          {/* Left: Rail toggle + Formatting Ribbon (Hidden for PDF view-only & Guests) */}
          <div className="flex shrink-0 flex-nowrap items-center gap-1 sm:flex-wrap">
            <button
              type="button"
              onClick={() => setRailOpen((v) => !v)}
              aria-label="Toggle left rail"
              title="Toggle Navigation Rail"
              className={`rounded-md p-1.5 transition ${
                railOpen
                  ? 'bg-ink-accent/15 text-ink-accent'
                  : 'text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary'
              }`}
            >
              <PanelLeft className="h-3.5 w-3.5" />
            </button>

            <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-ink-border" />

            {/* DOCX WordCraft Formatting Ribbon */}
            {canEdit && isDocx && (
              <>
                <select
                  aria-label="Text style"
                  defaultValue="p"
                  onChange={(e) => execDocx('formatBlock', e.target.value)}
                  className="rounded-md border border-ink-border bg-ink-elevated px-2 py-1 text-[11px] font-medium text-ink-primary outline-none"
                >
                  <option value="p">Normal</option>
                  <option value="h1">Heading 1</option>
                  <option value="h2">Heading 2</option>
                  <option value="h3">Heading 3</option>
                </select>
                <button type="button" onClick={() => execDocx('undo')} title="Undo" className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><Undo2 className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => execDocx('redo')} title="Redo" className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><Redo2 className="h-3.5 w-3.5" /></button>
                <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-ink-border" />
                <button type="button" onClick={() => execDocx('bold')} title="Bold" className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><Bold className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => execDocx('italic')} title="Italic" className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><Italic className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => execDocx('underline')} title="Underline" className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><Underline className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => execDocx('strikeThrough')} title="Strikethrough" className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><Strikethrough className="h-3.5 w-3.5" /></button>
                <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-ink-border" />
                <button type="button" onClick={() => execDocx('justifyLeft')} title="Align left" className="hidden sm:inline-flex rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><AlignLeft className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => execDocx('justifyCenter')} title="Align center" className="hidden sm:inline-flex rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><AlignCenter className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => execDocx('justifyRight')} title="Align right" className="hidden sm:inline-flex rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><AlignRight className="h-3.5 w-3.5" /></button>
                <span aria-hidden="true" className="hidden sm:block mx-0.5 h-4 w-px bg-ink-border" />
                <button type="button" onClick={() => execDocx('insertUnorderedList')} title="Bullet list" className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><List className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => execDocx('insertOrderedList')} title="Numbered list" className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><ListOrdered className="h-3.5 w-3.5" /></button>
                <button
                  type="button"
                  onClick={() =>
                    execDocx(
                      'insertHTML',
                      '<table><thead><tr><th>Header 1</th><th>Header 2</th></tr></thead><tbody><tr><td>Cell 1</td><td>Cell 2</td></tr></tbody></table><p></p>'
                    )
                  }
                  title="Insert table"
                  className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
                >
                  <TableIcon className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const url = window.prompt('Enter URL:', 'https://');
                      if (url) execDocx('createLink', url);
                    } catch {
                      showNotice('Link prompt is blocked in this mobile wrapper.');
                    }
                  }}
                  title="Insert link"
                  className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
                >
                  <LinkIcon className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    execDocx('insertHTML', '<div class="mclm-page-break" contenteditable="false"><span>Page Break</span></div><p></p>')
                  }
                  title="Page break"
                  className="hidden sm:inline-flex rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
                >
                  <SeparatorHorizontal className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => execDocx('removeFormat')} title="Clear formatting" className="hidden md:inline-flex rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><RemoveFormatting className="h-3.5 w-3.5" /></button>
              </>
            )}

            {/* Markdown Formatting Ribbon */}
            {canEdit && isMd && (
              <>
                <div className="inline-flex items-center rounded-md border border-ink-border bg-ink-elevated p-0.5 mr-1">
                  {(['edit', 'split', 'preview'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMdViewMode(m)}
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold capitalize transition ${
                        mdViewMode === m
                          ? 'bg-ink-accent text-ink-accent-contrast'
                          : 'text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      {m === 'split' && <Columns2 className="h-3 w-3" />}
                      {m === 'preview' && <Eye className="h-3 w-3" />}
                      <span>{m}</span>
                    </button>
                  ))}
                </div>
                {mdViewMode !== 'preview' && (
                  <>
                    <button type="button" onClick={() => insertMd('## ', '', 'Heading')} title="Heading" className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><Heading2 className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => insertMd('**', '**', 'bold')} title="Bold" className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><Bold className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => insertMd('*', '*', 'italic')} title="Italic" className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><Italic className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => insertMd('`', '`', 'code')} title="Code" className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><Code className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => insertMd('> ', '', 'Quote')} title="Quote" className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><Quote className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => insertMd('- ', '', 'Item')} title="List" className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"><List className="h-3.5 w-3.5" /></button>
                    <button
                      type="button"
                      onClick={() => insertMd('\n| Col A | Col B |\n| --- | --- |\n| 1 | 2 |\n')}
                      title="Insert table"
                      className="rounded p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
                    >
                      <TableIcon className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </>
            )}

            {/* PdfCraft Viewer Tool Selector (for PDF view-only mode) */}
            {isPdf && (
              <div className="inline-flex items-center rounded-md border border-ink-border bg-ink-elevated p-0.5">
                <button
                  type="button"
                  onClick={() => setCursorMode('select')}
                  title="Select text tool"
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
            )}
          </div>

          {/* Right: Shared Zoom, Find & Print Controls */}
          <div className="flex shrink-0 items-center gap-1.5">
            {!isPdf && (
              <button
                type="button"
                onClick={() => setMobileReflow((v) => !v)}
                aria-label="Toggle mobile fit width"
                title={mobileReflow ? 'Switch to A4 page view' : 'Fit text to mobile screen'}
                className={`sm:hidden rounded-md border px-2 py-1 font-mono text-[10px] font-semibold transition ${
                  mobileReflow
                    ? 'border-ink-accent/45 bg-ink-accent/15 text-ink-accent'
                    : 'border-ink-border bg-ink-elevated text-ink-secondary'
                }`}
              >
                Fit
              </button>
            )}
            <div
              className="inline-flex items-center gap-0.5 rounded-lg border border-ink-border bg-ink-elevated px-1 py-0.5"
              title="Zoom (or Ctrl/Cmd + Scroll / Pinch)"
            >
              <button
                type="button"
                onClick={() => {
                  setMobileReflow(false);
                  setZoom((z) => Math.max(40, z - 10));
                }}
                aria-label="Zoom out"
                className="rounded p-1 text-ink-secondary hover:text-ink-primary"
              >
                <Minus className="h-3 w-3" />
              </button>
              <select
                aria-label="Zoom level"
                value={ZOOM_PRESETS.includes(zoom) ? String(zoom) : 'custom'}
                onChange={(e) => {
                  if (e.target.value !== 'custom') {
                    setMobileReflow(false);
                    setZoom(Number(e.target.value));
                  }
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
                onClick={() => {
                  setMobileReflow(false);
                  setZoom((z) => Math.min(220, z + 10));
                }}
                aria-label="Zoom in"
                className="rounded p-1 text-ink-secondary hover:text-ink-primary"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Find in document"
              title="Find (⌘F / Ctrl+F)"
              className={`rounded-md p-1.5 transition ${
                searchOpen
                  ? 'bg-ink-accent/15 text-ink-accent'
                  : 'text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary'
              }`}
            >
              <Search className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Print document"
              title="Print"
              className="hidden sm:inline-flex rounded-md p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
            >
              <Printer className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Inline Notice / Safety Banners / Find Bar */}
        {notice && (
          <div className="shrink-0 border-b border-ink-success/30 bg-ink-success/10 px-4 py-1 font-mono text-[11px] font-medium text-ink-success">
            {notice}
          </div>
        )}
        {(isMacroWord || hasBinaryContent) && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-ink-warning/30 bg-ink-warning/10 px-4 py-1.5 text-[11px] text-ink-primary">
            <span>
              {hasBinaryContent
                ? 'Raw binary archive detected — inline preview disabled to prevent crashes.'
                : 'Macro-enabled Word file (.docm) — macros are disabled for safety.'}
            </span>
            {originalFileUrl && (
              <a
                href={originalFileUrl}
                target="_blank"
                rel="noopener noreferrer"
                download={doc.filename}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-ink-border bg-ink-elevated px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-accent"
              >
                <Download className="h-3 w-3" /> Original
              </a>
            )}
          </div>
        )}
        {searchOpen && (
          <div className="flex shrink-0 items-center gap-2 border-b border-ink-border bg-ink-base/75 px-4 py-1.5">
            <Search className="h-3.5 w-3.5 text-ink-accent" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find in document…"
              className="flex-1 bg-transparent text-[16px] sm:text-xs text-ink-primary outline-none placeholder:text-ink-tertiary"
            />
            {searchQuery && (
              <span className="font-mono text-[10px] text-ink-secondary">
                {searchMatches} match{searchMatches === 1 ? '' : 'es'}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSearchOpen(false);
              }}
              className="rounded p-0.5 text-ink-secondary hover:text-ink-primary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* 3. Main Workspace: Shared PdfCraft Navigation Rail + Center Continuous Scroll Viewport */}
        <div className="relative flex flex-1 min-h-0 overflow-hidden">
          {railOpen && (
            <div
              className="md:hidden fixed inset-0 z-40 flex bg-black/45 backdrop-blur-[2px]"
              onClick={() => setRailOpen(false)}
            >
              <aside
                onClick={(e) => e.stopPropagation()}
                className="flex h-full w-64 max-w-[82vw] flex-col border-r border-ink-border bg-ink-elevated shadow-2xl pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
              >
                <div className="flex items-center justify-between border-b border-ink-border px-3 py-2 shrink-0">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-secondary">
                    Navigator
                  </span>
                  <button
                    type="button"
                    aria-label="Close navigator"
                    onClick={() => setRailOpen(false)}
                    className="rounded-lg p-1 text-ink-secondary hover:bg-ink-base hover:text-ink-primary"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex border-b border-ink-border shrink-0">
                  {isPdf && (
                    <button
                      type="button"
                      onClick={() => setRailTab('pages')}
                      className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-semibold transition ${
                        railTab === 'pages'
                          ? 'border-b-2 border-ink-accent text-ink-accent'
                          : 'text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                      <span>Pages</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setRailTab('outline')}
                    className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-semibold transition ${
                      railTab === 'outline'
                        ? 'border-b-2 border-ink-accent text-ink-accent'
                        : 'text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    <Bookmark className="h-3.5 w-3.5" />
                    <span>Outline</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRailTab('info')}
                    className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-semibold transition ${
                      railTab === 'info'
                        ? 'border-b-2 border-ink-accent text-ink-accent'
                        : 'text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    <Info className="h-3.5 w-3.5" />
                    <span>Info</span>
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-2">
                  {railTab === 'pages' &&
                    isPdf &&
                    Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          scrollToPdfPage(p);
                          setRailOpen(false);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl border border-ink-border bg-ink-base/70 px-3 py-2 text-left text-xs text-ink-primary"
                      >
                        <FileText className="h-4 w-4 text-ink-accent opacity-80" />
                        <span className="font-mono text-[11px]">Page {p}</span>
                      </button>
                    ))}
                  {railTab === 'outline' && (
                    <div className="space-y-1">
                      {headings.length === 0 ? (
                        <p className="text-[11px] text-ink-tertiary">No headings detected.</p>
                      ) : (
                        headings.map((h) => (
                          <button
                            key={h.id}
                            type="button"
                            onClick={() => {
                              scrollToHeading(h.id);
                              setRailOpen(false);
                            }}
                            className="block w-full truncate rounded-md px-2 py-1.5 text-left text-xs text-ink-secondary hover:bg-ink-base hover:text-ink-primary"
                            style={{ paddingLeft: `${(h.level - 1) * 8 + 8}px` }}
                          >
                            {h.text}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                  {railTab === 'info' && (
                    <dl className="space-y-2.5 text-xs">
                      <div>
                        <dt className="font-mono uppercase text-[9px] text-ink-tertiary">File</dt>
                        <dd className="break-all text-ink-primary">{doc.filename}</dd>
                      </div>
                      <div>
                        <dt className="font-mono uppercase text-[9px] text-ink-tertiary">Type</dt>
                        <dd className="font-mono uppercase text-ink-accent">{displayTypeLabel}</dd>
                      </div>
                      <div>
                        <dt className="font-mono uppercase text-[9px] text-ink-tertiary">Size</dt>
                        <dd className="font-mono text-ink-primary">{formatBytes(doc.fileSizeBytes)}</dd>
                      </div>
                      <div>
                        <dt className="font-mono uppercase text-[9px] text-ink-tertiary">Folder</dt>
                        <dd className="text-ink-primary">{activeFolder?.name || 'Root'}</dd>
                      </div>
                      <div>
                        <dt className="font-mono uppercase text-[9px] text-ink-tertiary">Mode</dt>
                        <dd className="font-mono text-ink-secondary">
                          {isPdf ? 'View Only' : canEdit ? 'Editable' : 'Read-Only'}
                        </dd>
                      </div>
                    </dl>
                  )}
                </div>
              </aside>
            </div>
          )}
          {railOpen && (
            <aside className="hidden md:flex w-48 shrink-0 flex-col border-r border-ink-border bg-ink-base/60">
              <div className="flex border-b border-ink-border shrink-0">
                {isPdf && (
                  <button
                    type="button"
                    onClick={() => setRailTab('pages')}
                    className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-semibold transition ${
                      railTab === 'pages'
                        ? 'border-b-2 border-ink-accent text-ink-accent'
                        : 'text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    <span>Pages</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRailTab('outline')}
                  className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-semibold transition ${
                    railTab === 'outline'
                      ? 'border-b-2 border-ink-accent text-ink-accent'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  <span>Outline</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRailTab('info')}
                  className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-semibold transition ${
                    railTab === 'info'
                      ? 'border-b-2 border-ink-accent text-ink-accent'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  <Info className="h-3.5 w-3.5" />
                  <span>Info</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {railTab === 'pages' &&
                  isPdf &&
                  Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => scrollToPdfPage(p)}
                      className="flex w-full flex-col items-center gap-1 rounded-xl border border-ink-border bg-ink-elevated p-2 transition hover:border-ink-accent/45"
                    >
                      <div className="flex h-20 w-full items-center justify-center rounded-md border border-black/10 bg-white text-gray-500">
                        <FileText className="h-4 w-4 opacity-40" />
                      </div>
                      <span className="font-mono text-[10px] text-ink-secondary">Page {p}</span>
                    </button>
                  ))}

                {railTab === 'outline' && (
                  <div className="space-y-1">
                    {headings.length === 0 ? (
                      <p className="text-[11px] text-ink-tertiary">No headings detected.</p>
                    ) : (
                      headings.map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => scrollToHeading(h.id)}
                          className="block w-full truncate rounded-md px-2 py-1 text-left text-[11px] text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
                          style={{ paddingLeft: `${(h.level - 1) * 8 + 8}px` }}
                        >
                          {h.text}
                        </button>
                      ))
                    )}
                  </div>
                )}

                {railTab === 'info' && (
                  <dl className="space-y-2.5 text-[11px]">
                    <div>
                      <dt className="font-mono uppercase text-[9px] text-ink-tertiary">File</dt>
                      <dd className="break-all text-ink-primary">{doc.filename}</dd>
                    </div>
                    <div>
                      <dt className="font-mono uppercase text-[9px] text-ink-tertiary">Type</dt>
                      <dd className="font-mono uppercase text-ink-accent">{displayTypeLabel}</dd>
                    </div>
                    <div>
                      <dt className="font-mono uppercase text-[9px] text-ink-tertiary">Size</dt>
                      <dd className="font-mono text-ink-primary">{formatBytes(doc.fileSizeBytes)}</dd>
                    </div>
                    <div>
                      <dt className="font-mono uppercase text-[9px] text-ink-tertiary">Folder</dt>
                      <dd className="text-ink-primary">{activeFolder?.name || 'Root'}</dd>
                    </div>
                    <div>
                      <dt className="font-mono uppercase text-[9px] text-ink-tertiary">Mode</dt>
                      <dd className="font-mono text-ink-secondary">
                        {isPdf ? 'View Only' : canEdit ? 'Editable' : 'Read-Only'}
                      </dd>
                    </div>
                  </dl>
                )}
              </div>
            </aside>
          )}

          {/* Center Viewport */}
          {isMd && canEdit && mdViewMode === 'split' ? (
            <div className="grid flex-1 min-h-0 grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-ink-border">
              <textarea
                ref={mdTextareaRef}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                spellCheck={false}
                aria-label="Markdown editor"
                placeholder="# Start writing your Markdown document..."
                className="h-full w-full resize-none overscroll-contain bg-ink-void/40 p-4 sm:p-5 font-mono text-[16px] sm:text-[13px] leading-relaxed text-ink-primary outline-none placeholder:text-ink-tertiary overflow-y-auto"
              />
              <div
                onWheel={handleWheelZoom}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                data-testid="md-a4-viewport"
                className="h-full overflow-auto overscroll-contain bg-ink-base/45 p-3 sm:p-6"
              >
                <div className="mx-auto flex justify-center pb-6">
                  <div
                    style={
                      mobileReflow
                        ? { width: '100%' }
                        : {
                            width: `${Math.round(794 * (zoom / 100))}px`,
                            minHeight: `${Math.round(1123 * (zoom / 100))}px`,
                            flexShrink: 0,
                          }
                    }
                  >
                    <article
                      style={
                        mobileReflow
                          ? undefined
                          : {
                              width: '794px',
                              minHeight: '1123px',
                              transform: `scale(${zoom / 100})`,
                              transformOrigin: 'top left',
                            }
                      }
                      className="rounded-lg border border-black/10 bg-white px-5 py-7 sm:px-12 sm:py-14 text-[#111827] shadow-[0_14px_40px_rgba(0,0,0,0.28)]"
                    >
                      <div
                        className="mclm-md-prose mclm-paper-light-force"
                        dangerouslySetInnerHTML={{ __html: renderedMd.html }}
                      />
                    </article>
                  </div>
                </div>
              </div>
            </div>
          ) : isMd && canEdit && mdViewMode === 'edit' ? (
            <textarea
              ref={mdTextareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              spellCheck={false}
              aria-label="Markdown editor"
              placeholder="# Start writing your Markdown document..."
              className="flex-1 w-full resize-none overscroll-contain bg-ink-void/40 p-4 sm:p-6 font-mono text-[16px] sm:text-[13px] leading-relaxed text-ink-primary outline-none placeholder:text-ink-tertiary overflow-y-auto"
            />
          ) : (
            <div
              onWheel={handleWheelZoom}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              data-testid={isPdf ? 'pdf-continuous-viewport' : isDocx ? 'docx-a4-viewport' : 'md-a4-viewport'}
              style={{ touchAction: 'pan-x pan-y', WebkitOverflowScrolling: 'touch' }}
              className={`min-h-0 flex-1 overflow-auto overscroll-contain bg-ink-void/65 p-3 sm:p-6 ${
                isPdf && cursorMode === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-text'
              }`}
            >
              {isPdf && pdfLoading ? (
                <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 text-center">
                  <Loader2 className="h-8 w-8 animate-spin text-ink-accent" />
                  <p className="font-mono text-xs text-ink-secondary">Loading PDF…</p>
                  {originalFileUrl && (
                    <a
                      href={originalFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-ink-border bg-ink-elevated px-3 py-1.5 text-[11px] font-semibold text-ink-primary"
                    >
                      Open Original PDF
                    </a>
                  )}
                </div>
              ) : isPdf && pdfDoc ? (
                <div className="flex flex-col items-center gap-4 sm:gap-5 pb-8">
                  {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
                    <PdfContinuousPage
                      key={p}
                      pdfDoc={pdfDoc}
                      pageNumber={p}
                      zoom={zoom}
                      aspectRatio={pdfAspectRatio}
                    />
                  ))}
                </div>
              ) : (
                <div className="mx-auto flex justify-center pb-8">
                  <div
                    style={
                      mobileReflow
                        ? { width: '100%' }
                        : {
                            width: `${Math.round(794 * (zoom / 100))}px`,
                            minHeight: `${Math.round(1123 * (zoom / 100))}px`,
                            flexShrink: 0,
                          }
                    }
                  >
                    {isPdf && pdfLoadError ? (
                      <div className="mx-auto max-w-lg rounded-xl border border-ink-border bg-white p-5 sm:p-6 text-[#111827] shadow-lg space-y-3">
                        <p className="text-xs font-semibold text-[#B7202E]">
                          PDF preview could not render inline
                        </p>
                        <p className="text-xs text-gray-600">{pdfLoadError}</p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPdfRetryKey((k) => k + 1)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-gray-100 px-3 py-1.5 text-xs font-semibold text-[#111827]"
                          >
                            Retry
                          </button>
                          {originalFileUrl && (
                            <a
                              href={originalFileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#111827] px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              <Download className="h-3.5 w-3.5" /> Open Original PDF
                            </a>
                          )}
                        </div>
                        {renderedMd.html && (
                          <div
                            className="mclm-md-prose mclm-paper-light-force border-t border-gray-200 pt-4"
                            dangerouslySetInnerHTML={{ __html: renderedMd.html }}
                          />
                        )}
                      </div>
                    ) : isDocx ? (
                      <div
                        ref={docxEditorRef}
                        contentEditable={canEdit && !hasBinaryContent}
                        suppressContentEditableWarning
                        aria-label={canEdit ? 'DOCX rich text editor' : 'DOCX read-only viewer'}
                        onInput={(e) => {
                          if (canEdit && !hasBinaryContent) setContent(e.currentTarget.innerHTML);
                        }}
                        dangerouslySetInnerHTML={!canEdit || hasBinaryContent ? { __html: content } : undefined}
                        style={
                          mobileReflow
                            ? undefined
                            : {
                                width: '794px',
                                minHeight: '1123px',
                                transform: `scale(${zoom / 100})`,
                                transformOrigin: 'top left',
                              }
                        }
                        className={`mclm-docx-sheet overflow-x-auto break-words rounded-lg border border-black/10 bg-white px-5 py-7 sm:px-12 sm:py-14 text-[#111827] shadow-[0_14px_40px_rgba(0,0,0,0.32)] outline-none ${
                          canEdit && !hasBinaryContent ? 'focus:ring-2 focus:ring-ink-accent/40' : 'cursor-default select-text'
                        }`}
                      />
                    ) : (
                      <article
                        style={
                          mobileReflow
                            ? undefined
                            : {
                                width: '794px',
                                minHeight: '1123px',
                                transform: `scale(${zoom / 100})`,
                                transformOrigin: 'top left',
                              }
                        }
                        className="overflow-x-auto break-words rounded-lg border border-black/10 bg-white px-5 py-7 sm:px-12 sm:py-14 text-[#111827] shadow-[0_14px_40px_rgba(0,0,0,0.32)]"
                      >
                        <div
                          className="mclm-md-prose mclm-paper-light-force"
                          dangerouslySetInnerHTML={{ __html: renderedMd.html }}
                        />
                      </article>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. Clean WordCraft / PdfCraft Bottom Status Bar */}
        <div className="flex shrink-0 items-center justify-between border-t border-ink-border bg-ink-base/90 px-3.5 py-1.5 font-mono text-[10px] text-ink-secondary">
          <div className="flex items-center gap-3">
            <span>{isPdf ? `${numPages} page${numPages === 1 ? '' : 's'}` : `${wordCount} words`}</span>
            <span className="hidden sm:inline">{formatBytes(doc.fileSizeBytes)}</span>
          </div>
          <div className="flex items-center gap-3">
            <span>Zoom {zoom}%</span>
            <span className="text-ink-primary font-semibold">
              {isPdf ? 'View Only' : canEdit ? 'Editing' : 'Read-Only'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
