import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Info,
  LayoutGrid,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCw,
  Search,
  X,
} from 'lucide-react';
import type { LibraryDocument, LibraryFolder } from '../../types';
import { getLibraryFilePublicUrl } from '../../storage/libraryStore';
import { formatBytes } from '../../utils/documentDecoders';
import { enterNativeFullscreen, exitNativeFullscreen } from '../../utils/fullscreen';
import { renderMarkdownToHtml, stripHtmlToPlainText } from '../../utils/markdownRenderer';
import { computeSafeCanvasMetrics, loadPdfDocumentRobust } from '../../utils/pdfEngine';
import { useBackDismiss } from '../../utils/useBackNavigation';
import {
  getDocumentExtension,
  isLikelyBinaryContent,
  sanitizeDocumentHtml,
} from '../../utils/webviewCompat';

type ReaderThemeId = 'day' | 'sepia' | 'night' | 'oled' | 'amber';
type AutoScrollSpeed = 0 | 1 | 2 | 3; // 0 = off, 1 = slow, 2 = med, 3 = fast

interface ReaderThemeConfig {
  id: ReaderThemeId;
  label: string;
  swatch: string;
  backdrop: string;
  paperBg: string;
  text: string;
  muted: string;
  glassBg: string;
  glassBorder: string;
  pdfFilter: string;
}

const READER_THEMES: ReaderThemeConfig[] = [
  {
    id: 'day',
    label: 'Day',
    swatch: '#FFFFFF',
    backdrop: '#EAECEF',
    paperBg: '#FFFFFF',
    text: '#111827',
    muted: '#4B5563',
    glassBg: 'rgba(255, 255, 255, 0.82)',
    glassBorder: 'rgba(15, 23, 42, 0.12)',
    pdfFilter: 'none',
  },
  {
    id: 'sepia',
    label: 'Sepia',
    swatch: '#F5ECD7',
    backdrop: '#E7DAC0',
    paperBg: '#F6EEDF',
    text: '#3A2E21',
    muted: '#6E5B45',
    glassBg: 'rgba(246, 238, 223, 0.84)',
    glassBorder: 'rgba(58, 46, 33, 0.16)',
    pdfFilter: 'sepia(0.32) brightness(0.97) contrast(0.96)',
  },
  {
    id: 'night',
    label: 'Night',
    swatch: '#12141A',
    backdrop: '#0B0D13',
    paperBg: '#141720',
    text: '#E6E9F2',
    muted: '#9AA3B5',
    glassBg: 'rgba(18, 21, 31, 0.82)',
    glassBorder: 'rgba(255, 255, 255, 0.14)',
    pdfFilter: 'invert(0.9) hue-rotate(180deg) brightness(0.94)',
  },
  {
    id: 'oled',
    label: 'OLED',
    swatch: '#070708',
    backdrop: '#000000',
    paperBg: '#09090B',
    text: '#EBE6DC',
    muted: '#9E978B',
    glassBg: 'rgba(12, 12, 14, 0.86)',
    glassBorder: 'rgba(235, 230, 220, 0.16)',
    pdfFilter: 'invert(0.96) hue-rotate(180deg) contrast(1.04)',
  },
  {
    id: 'amber',
    label: 'Amber',
    swatch: '#1C140D',
    backdrop: '#120C07',
    paperBg: '#1A130C',
    text: '#F2D8B3',
    muted: '#BA9B72',
    glassBg: 'rgba(26, 19, 12, 0.86)',
    glassBorder: 'rgba(242, 216, 179, 0.16)',
    pdfFilter: 'invert(0.9) sepia(0.45) hue-rotate(-10deg) brightness(0.9)',
  },
];

const READER_THEME_KEY = 'mclm_mobile_reader_theme';

function loadSavedTheme(): ReaderThemeId {
  try {
    const v = window.localStorage.getItem(READER_THEME_KEY);
    if (v === 'day' || v === 'sepia' || v === 'night' || v === 'oled' || v === 'amber') return v;
  } catch {
    // ignore storage restrictions
  }
  return document.documentElement.classList.contains('dark') ? 'night' : 'day';
}

function saveTheme(id: ReaderThemeId) {
  try {
    window.localStorage.setItem(READER_THEME_KEY, id);
  } catch {
    // ignore storage restrictions
  }
}

function extractHtmlHeadings(html: string): Array<{ level: number; text: string; id: string }> {
  const results: Array<{ level: number; text: string; id: string }> = [];
  const regex = /<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = regex.exec(html || '')) !== null) {
    const text = stripHtmlToPlainText(match[2]).trim();
    if (!text) continue;
    results.push({ level: Number(match[1]), text, id: `m-heading-${idx++}` });
  }
  return results;
}

function ensureSafeHtml(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '<p>Empty document.</p>';
  if (isLikelyBinaryContent(trimmed)) {
    return '<p>This file contains raw binary data that cannot be displayed inline. Download the original file from the Info sheet.</p>';
  }
  const html = /<(h[1-6]|p|ul|ol|table|div|blockquote)\b/i.test(trimmed)
    ? trimmed
    : trimmed
        .split(/\n{2,}/)
        .map((block) => `<p>${block.replace(/\n/g, '<br/>')}</p>`)
        .join('\n');
  return sanitizeDocumentHtml(html);
}

interface OutlineItem {
  title: string;
  level: number;
  pageNumber?: number;
  id?: string;
}

const MobilePdfPage: React.FC<{
  pdfDoc: any;
  pageNumber: number;
  zoom: number;
  baseWidth: number;
  aspectRatio: number;
  filter: string;
  paperBg: string;
  onVisible: (pageNumber: number) => void;
  highlighted?: boolean;
}> = ({
  pdfDoc,
  pageNumber,
  zoom,
  baseWidth,
  aspectRatio,
  filter,
  paperBg,
  onVisible,
  highlighted,
}) => {
  const holderRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [inRenderWindow, setInRenderWindow] = useState(pageNumber <= 2);

  useEffect(() => {
    const el = holderRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInRenderWindow(true);
      return;
    }

    const renderObs = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInRenderWindow(entries[0].isIntersecting);
      },
      { rootMargin: '650px 0px' }
    );
    const activeObs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) onVisible(pageNumber);
      },
      { threshold: 0.45 }
    );

    renderObs.observe(el);
    activeObs.observe(el);
    return () => {
      renderObs.disconnect();
      activeObs.disconnect();
    };
  }, [pageNumber, onVisible]);

  useEffect(() => {
    let cancelled = false;
    let renderTask: any = null;
    const canvas = canvasRef.current;
    if (!inRenderWindow) {
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
      return;
    }

    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;
        const naturalVp = page.getViewport({ scale: 1 });
        const targetCssWidth = Math.max(240, baseWidth * (zoom / 100));
        const scale = targetCssWidth / Math.max(1, naturalVp.width);
        const vp = page.getViewport({ scale });
        const requestedDpr = Math.min(window.devicePixelRatio || 1, 2);
        const { dpr, pixelWidth, pixelHeight } = computeSafeCanvasMetrics(
          vp.width,
          vp.height,
          requestedDpr,
          true
        );

        const target = canvasRef.current;
        const ctx = target.getContext('2d', { alpha: false });
        if (!ctx) return;

        target.width = pixelWidth;
        target.height = pixelHeight;
        target.style.width = `${Math.round(vp.width)}px`;
        target.style.height = `${Math.round(vp.height)}px`;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pixelWidth, pixelHeight);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        renderTask = page.render({ canvasContext: ctx, viewport: vp });
        await renderTask.promise;
      } catch {
        // Ignore cancelled renders during rapid zoom/scroll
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
  }, [pdfDoc, pageNumber, zoom, baseWidth, inRenderWindow]);

  const estWidth = Math.round(Math.max(240, baseWidth * (zoom / 100)));
  const estHeight = Math.round(estWidth * aspectRatio);

  return (
    <div
      ref={holderRef}
      id={`mobile-pdf-page-${pageNumber}`}
      className="relative flex justify-center"
      style={!inRenderWindow ? { minWidth: `${estWidth}px`, minHeight: `${estHeight}px` } : undefined}
    >
      {inRenderWindow ? (
        <canvas
          ref={canvasRef}
          style={{ filter, transition: 'filter 180ms ease' }}
          className={`rounded-md shadow-[0_6px_26px_rgba(0,0,0,0.28)] ${
            highlighted ? 'ring-2 ring-[#E80020]' : ''
          }`}
        />
      ) : (
        <div
          style={{ width: `${estWidth}px`, height: `${estHeight}px`, backgroundColor: paperBg }}
          className="flex items-center justify-center rounded-md border border-black/10 font-mono text-xs opacity-50"
        >
          Page {pageNumber}
        </div>
      )}
    </div>
  );
};

interface MobileLibraryReaderProps {
  doc: LibraryDocument;
  folders: LibraryFolder[];
  onBack: (folderId: string | null) => void;
}

export const MobileLibraryReader: React.FC<MobileLibraryReaderProps> = ({
  doc,
  folders,
  onBack,
}) => {
  const isPdf = doc.fileType === 'pdf';
  const isDocx = doc.fileType === 'docx';
  const docExt = getDocumentExtension(doc.filename);
  const displayExt = docExt === 'docm' || docExt === 'dotm' ? docExt : doc.fileType;
  const activeFolder = folders.find((f) => f.id === doc.folderId) || null;
  const originalFileUrl = useMemo(
    () => (doc.storagePath ? getLibraryFilePublicUrl(doc.storagePath) : null),
    [doc.storagePath]
  );

  const [themeId, setThemeId] = useState<ReaderThemeId>(loadSavedTheme);
  const theme = useMemo(
    () => READER_THEMES.find((t) => t.id === themeId) || READER_THEMES[0],
    [themeId]
  );

  const [barsVisible, setBarsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetTab, setSheetTab] = useState<'pages' | 'outline' | 'info'>(
    isPdf ? 'pages' : 'outline'
  );

  // Zoom / font scale / auto-scroll
  const [zoom, setZoom] = useState(100);
  const [textScale, setTextScale] = useState(100);
  const [autoScrollSpeed, setAutoScrollSpeed] = useState<AutoScrollSpeed>(0);
  const [baseWidth, setBaseWidth] = useState(() =>
    typeof window !== 'undefined' ? Math.max(280, window.innerWidth - 16) : 360
  );

  // PDF engine state
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfRetryKey, setPdfRetryKey] = useState(0);
  const [numPages, setNumPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [aspectRatio, setAspectRatio] = useState(1.414);
  const [pdfOutline, setPdfOutline] = useState<OutlineItem[]>([]);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [draggingHandle, setDraggingHandle] = useState(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ page?: number; label: string }>>([]);
  const [searchIdx, setSearchIdx] = useState(0);
  const [searching, setSearching] = useState(false);
  const pdfTextIndexRef = useRef<Map<number, string>>(new Map());

  const rootRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const lastScrollTopRef = useRef(0);
  const pinchDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef(100);
  const lastTapRef = useRef(0);

  // Mobile hardware/gesture Back dismisses overlays before leaving the reader
  useBackDismiss(searchOpen, () => setSearchOpen(false), 'mr-search');
  useBackDismiss(sheetOpen, () => setSheetOpen(false), 'mr-sheet');
  useBackDismiss(themeOpen, () => setThemeOpen(false), 'mr-theme');
  useBackDismiss(
    isFullscreen,
    () => {
      setIsFullscreen(false);
      void exitNativeFullscreen();
    },
    'mr-fullscreen'
  );

  // Lock background document scroll while reader portal is open; always clear cleanly on unmount
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.removeProperty('overflow');
      document.documentElement.style.removeProperty('overflow');
    };
  }, []);

  const selectTheme = (id: ReaderThemeId) => {
    setThemeId(id);
    saveTheme(id);
    setThemeOpen(false);
  };

  useEffect(() => {
    const onResize = () => {
      setBaseWidth(Math.max(280, window.innerWidth - 16));
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  // Load PDF using our built-in legacy-polyfilled engine (never delegates to browser PDF viewer)
  const pdfUrl = useMemo(() => {
    if (!isPdf) return null;
    if (
      doc.sourceDataUrl &&
      (doc.sourceDataUrl.startsWith('data:application/pdf') ||
        doc.sourceDataUrl.startsWith('data:application/octet-stream'))
    ) {
      return doc.sourceDataUrl;
    }
    return originalFileUrl;
  }, [isPdf, doc.sourceDataUrl, originalFileUrl]);

  useEffect(() => {
    let cancelled = false;
    let activeHandle: { destroy: () => void } | null = null;
    const abortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    pdfTextIndexRef.current = new Map();
    setPdfDoc(null);
    setPdfError(null);
    setPdfOutline([]);
    setCurrentPage(1);

    if (!isPdf || !pdfUrl) {
      setPdfLoading(false);
      setNumPages(1);
      return;
    }

    setPdfLoading(true);
    (async () => {
      try {
        const handle = await loadPdfDocumentRobust(
          { url: pdfUrl },
          { preferMainThread: true, signal: abortCtrl?.signal }
        );
        if (cancelled) {
          handle.destroy();
          return;
        }
        activeHandle = handle;
        const loaded = handle.pdf;
        setNumPages(loaded.numPages || 1);

        try {
          const p1 = await loaded.getPage(1);
          const vp1 = p1.getViewport({ scale: 1 });
          if (!cancelled && vp1.width > 0 && vp1.height > 0) {
            setAspectRatio(vp1.height / vp1.width);
          }
        } catch {
          // keep default A4 ratio
        }

        // Load native PDF table of contents if present
        try {
          const rawOutline = await loaded.getOutline();
          if (!cancelled && Array.isArray(rawOutline) && rawOutline.length > 0) {
            const items: OutlineItem[] = [];
            const walk = async (list: any[], level: number) => {
              for (const node of list) {
                if (items.length >= 120) break;
                let pageNumber: number | undefined;
                try {
                  if (Array.isArray(node.dest)) {
                    const idx = await loaded.getPageIndex(node.dest[0]);
                    pageNumber = idx + 1;
                  } else if (typeof node.dest === 'string') {
                    const dest = await loaded.getDestination(node.dest);
                    if (Array.isArray(dest)) {
                      const idx = await loaded.getPageIndex(dest[0]);
                      pageNumber = idx + 1;
                    }
                  }
                } catch {
                  // ignore unresolvable outline destination
                }
                if (node.title) {
                  items.push({ title: String(node.title), level, pageNumber });
                }
                if (Array.isArray(node.items) && node.items.length > 0) {
                  await walk(node.items, Math.min(3, level + 1));
                }
              }
            };
            await walk(rawOutline, 1);
            if (!cancelled) setPdfOutline(items);
          }
        } catch {
          // PDF has no outline — ignore gracefully
        }

        if (!cancelled) setPdfDoc(loaded);
      } catch (err) {
        if (!cancelled) {
          setPdfError(
            err instanceof Error ? err.message : 'Unable to render this PDF inline.'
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

  // Reset UI on doc switch
  useEffect(() => {
    setZoom(100);
    setTextScale(100);
    setAutoScrollSpeed(0);
    setBarsVisible(true);
    setSearchOpen(false);
    setSearchQuery('');
    setSearchResults([]);
    setSheetOpen(false);
    setSheetTab(isPdf ? 'pages' : 'outline');
    setScrollProgress(0);
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
  }, [doc.id, isPdf]);

  // Auto-scroll loop (pdfcraft-android feature)
  useEffect(() => {
    if (autoScrollSpeed === 0) return;
    let raf = 0;
    let lastTs = performance.now();
    const pxPerSec = autoScrollSpeed === 1 ? 34 : autoScrollSpeed === 2 ? 68 : 118;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      const el = scrollerRef.current;
      if (el) {
        const nextTop = el.scrollTop + pxPerSec * dt;
        const maxTop = el.scrollHeight - el.clientHeight;
        if (nextTop >= maxTop) {
          el.scrollTop = maxTop;
          setAutoScrollSpeed(0);
          return;
        }
        el.scrollTop = nextTop;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [autoScrollSpeed]);

  // Content rendering for DOCX / DOCM / MD
  const safeHtml = useMemo(
    () => (isDocx ? ensureSafeHtml(doc.contentText) : ''),
    [isDocx, doc.contentText]
  );
  const renderedMd = useMemo(
    () => (isDocx ? { html: '', headings: [], wordCount: 0 } : renderMarkdownToHtml(doc.contentText || '')),
    [isDocx, doc.contentText]
  );
  const textOutline = useMemo<OutlineItem[]>(() => {
    if (isPdf) return pdfOutline;
    if (isDocx) {
      return extractHtmlHeadings(safeHtml).map((h) => ({
        title: h.text,
        level: h.level,
        id: h.id,
      }));
    }
    return renderedMd.headings.map((h) => ({ title: h.text, level: h.level, id: h.id }));
  }, [isPdf, isDocx, pdfOutline, safeHtml, renderedMd.headings]);

  const wordCount = useMemo(() => {
    if (isDocx) return stripHtmlToPlainText(safeHtml).split(/\s+/).filter(Boolean).length;
    return renderedMd.wordCount;
  }, [isDocx, safeHtml, renderedMd.wordCount]);

  // Full-text search (lazy PDF indexing + instant DOCX/MD matching)
  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !searchOpen) {
      setSearchResults([]);
      setSearchIdx(0);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (isPdf && pdfDoc) {
        setSearching(true);
        const hits: Array<{ page?: number; label: string }> = [];
        try {
          for (let p = 1; p <= numPages; p++) {
            if (cancelled) return;
            let text = pdfTextIndexRef.current.get(p);
            if (text === undefined) {
              try {
                const page = await pdfDoc.getPage(p);
                const tc = await page.getTextContent();
                const extracted = tc.items
                  .map((it: any) => ('str' in it ? it.str : ''))
                  .join(' ')
                  .toLowerCase();
                text = extracted;
                pdfTextIndexRef.current.set(p, extracted);
              } catch {
                text = '';
                pdfTextIndexRef.current.set(p, '');
              }
            }
            if (text && text.includes(q)) {
              hits.push({ page: p, label: `Page ${p}` });
            }
          }
          if (!cancelled) {
            setSearchResults(hits);
            setSearchIdx(0);
            if (hits[0]?.page) scrollToPdfPage(hits[0].page);
          }
        } finally {
          if (!cancelled) setSearching(false);
        }
      } else {
        const plain = (isDocx ? stripHtmlToPlainText(safeHtml) : doc.contentText || '').toLowerCase();
        const count = Math.min(200, Math.max(0, plain.split(q).length - 1));
        setSearchResults(
          Array.from({ length: count }, (_, i) => ({ label: `Match ${i + 1}` }))
        );
        setSearchIdx(0);
      }
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, searchOpen, isPdf, pdfDoc, numPages, isDocx, safeHtml, doc.contentText]);

  const scrollToPdfPage = useCallback((p: number) => {
    const clamped = Math.max(1, Math.min(numPages, p));
    setCurrentPage(clamped);
    const el = document.getElementById(`mobile-pdf-page-${clamped}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [numPages]);

  const scrollToHeading = (id?: string) => {
    if (!id) return;
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const top = el.scrollTop;
    const maxTop = Math.max(1, el.scrollHeight - el.clientHeight);
    setScrollProgress(Math.min(100, Math.max(0, Math.round((top / maxTop) * 100))));

    // Dynamic auto-hiding chrome (pdfcraft-android)
    const delta = top - lastScrollTopRef.current;
    if (!searchOpen && !sheetOpen && !themeOpen && !draggingHandle) {
      if (delta > 16 && top > 60) {
        setBarsVisible(false);
      } else if (delta < -14 || top < 24) {
        setBarsVisible(true);
      }
    }
    lastScrollTopRef.current = top;
  };

  const handleCanvasTap = (e: React.MouseEvent) => {
    // Ignore taps on buttons/links
    const target = e.target as HTMLElement;
    if (target.closest('a, button, input')) return;

    const now = Date.now();
    if (isPdf && now - lastTapRef.current < 260) {
      // Double-tap toggles Fit ↔ 165% zoom
      setZoom((z) => (z > 115 ? 100 : 165));
      lastTapRef.current = 0;
      return;
    }
    lastTapRef.current = now;

    if (themeOpen) {
      setThemeOpen(false);
      return;
    }
    setBarsVisible((v) => !v);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchDistRef.current = Math.hypot(dx, dy);
      pinchStartZoomRef.current = isPdf ? zoom : textScale;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchDistRef.current && pinchDistRef.current > 10) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const ratio = Math.hypot(dx, dy) / pinchDistRef.current;
      const next = Math.round(pinchStartZoomRef.current * ratio);
      if (isPdf) setZoom(Math.min(280, Math.max(70, next)));
      else setTextScale(Math.min(180, Math.max(75, next)));
    }
  };

  const handleTouchEnd = () => {
    pinchDistRef.current = null;
  };

  const handleToggleFullscreen = async () => {
    if (isFullscreen) {
      setIsFullscreen(false);
      await exitNativeFullscreen();
    } else {
      setIsFullscreen(true);
      await enterNativeFullscreen(rootRef.current);
    }
  };

  const stepSearch = (dir: 1 | -1) => {
    if (searchResults.length === 0) return;
    const nextIdx = (searchIdx + dir + searchResults.length) % searchResults.length;
    setSearchIdx(nextIdx);
    const hit = searchResults[nextIdx];
    if (hit?.page) scrollToPdfPage(hit.page);
  };

  const cycleAutoScroll = () => {
    setAutoScrollSpeed((s) => ((s + 1) % 4) as AutoScrollSpeed);
  };

  const activeSearchPage = searchResults[searchIdx]?.page;

  const readerContent = (
    <div
      ref={rootRef}
      data-testid="library-studio-view"
      data-mobile-reader="true"
      data-reader-theme={themeId}
      data-fullscreen={isFullscreen ? 'true' : 'false'}
      style={{
        backgroundColor: theme.backdrop,
        color: theme.text,
      }}
      className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden transition-colors duration-200"
    >
      {/* 1. Floating Artefact "Liquid Glass" Top Bar */}
      <motion.header
        initial={false}
        animate={{ y: barsVisible ? 0 : '-120%', opacity: barsVisible ? 1 : 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        style={{
          backgroundColor: theme.glassBg,
          borderColor: theme.glassBorder,
        }}
        className="pointer-events-auto absolute inset-x-2.5 top-[max(0.5rem,env(safe-area-inset-top))] z-30 flex items-center justify-between gap-2 rounded-2xl border px-2 py-1.5 backdrop-blur-xl shadow-[0_10px_30px_rgba(0,0,0,0.2)]"
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <button
            type="button"
            aria-label="Back"
            onClick={() => {
              if (isFullscreen) {
                setIsFullscreen(false);
                void exitNativeFullscreen();
                return;
              }
              onBack(activeFolder?.id || null);
            }}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition active:scale-95"
            style={{ color: theme.text }}
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="truncate font-heading text-[13px] font-bold leading-tight">
              {doc.title}
            </div>
            <div
              style={{ color: theme.muted }}
              className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-wider"
            >
              <span>{displayExt}</span>
              <span>·</span>
              <span>{isPdf ? `${currentPage}/${numPages}` : `${scrollProgress}%`}</span>
              <span>·</span>
              <span>View Only</span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            aria-label="Search in document"
            data-testid="mr-search-trigger"
            onClick={() => {
              setThemeOpen(false);
              setSearchOpen((v) => !v);
            }}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl transition active:scale-95"
            style={{ color: searchOpen ? '#E80020' : theme.text }}
          >
            <Search className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            aria-label="Reader color theme"
            data-testid="mr-theme-trigger"
            onClick={() => setThemeOpen((v) => !v)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl transition active:scale-95"
            style={{ color: themeOpen ? '#E80020' : theme.text }}
          >
            <Palette className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            aria-label="Document contents and info"
            data-testid="mr-sheet-trigger"
            onClick={() => {
              setThemeOpen(false);
              setSheetOpen(true);
            }}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl transition active:scale-95"
            style={{ color: theme.text }}
          >
            <LayoutGrid className="h-4.5 w-4.5" />
          </button>
        </div>
      </motion.header>

      {/* Floating Search Glass Bar */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.18 }}
            style={{
              backgroundColor: theme.glassBg,
              borderColor: theme.glassBorder,
              color: theme.text,
            }}
            className="absolute inset-x-2.5 top-[calc(max(0.5rem,env(safe-area-inset-top))+3.6rem)] z-40 flex items-center gap-1.5 rounded-2xl border px-3 py-2 backdrop-blur-xl shadow-xl"
          >
            <Search className="h-4 w-4 shrink-0 opacity-60" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isPdf ? 'Search PDF pages…' : 'Search text…'}
              className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:opacity-50"
              style={{ color: theme.text }}
            />
            {searching ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin opacity-70" />
            ) : searchQuery.trim() ? (
              <span className="shrink-0 font-mono text-[10.5px] opacity-75">
                {searchResults.length > 0 ? `${searchIdx + 1}/${searchResults.length}` : '0'}
              </span>
            ) : null}
            {searchResults.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous match"
                  onClick={() => stepSearch(-1)}
                  className="rounded-lg p-1 opacity-80"
                >
                  <ChevronUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next match"
                  onClick={() => stepSearch(1)}
                  className="rounded-lg p-1 opacity-80"
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              </>
            )}
            <button
              type="button"
              aria-label="Close search"
              onClick={() => {
                setSearchQuery('');
                setSearchOpen(false);
              }}
              className="rounded-lg p-1 opacity-80"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Eye-Comfort Theme Popover (pdfcraft-android) */}
      <AnimatePresence>
        {themeOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: -6 }}
            transition={{ duration: 0.16 }}
            style={{
              backgroundColor: theme.glassBg,
              borderColor: theme.glassBorder,
              color: theme.text,
            }}
            className="absolute right-2.5 top-[calc(max(0.5rem,env(safe-area-inset-top))+3.6rem)] z-40 rounded-2xl border p-2.5 backdrop-blur-xl shadow-2xl"
          >
            <div className="mb-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider opacity-65">
              Eye-Comfort Theme
            </div>
            <div className="flex items-center gap-2">
              {READER_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`mr-theme-${t.id}`}
                  onClick={() => selectTheme(t.id)}
                  className="flex flex-col items-center gap-1"
                >
                  <span
                    style={{ backgroundColor: t.swatch }}
                    className={`h-8 w-8 rounded-full border-2 shadow-sm transition ${
                      themeId === t.id ? 'border-[#E80020] scale-110' : 'border-black/20'
                    }`}
                  />
                  <span className="font-mono text-[9px]">{t.label}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Main Distraction-Free Built-In Reader Viewport */}
      <div
        ref={scrollerRef}
        data-testid={isPdf ? 'pdf-continuous-viewport' : isDocx ? 'docx-a4-viewport' : 'md-a4-viewport'}
        onScroll={handleScroll}
        onClick={handleCanvasTap}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ touchAction: 'pan-x pan-y', WebkitOverflowScrolling: 'touch' }}
        className="min-h-0 flex-1 overflow-y-auto overflow-x-auto overscroll-contain pt-[calc(max(0.5rem,env(safe-area-inset-top))+4rem)] pb-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.8rem)]"
      >
        {isPdf ? (
          pdfLoading ? (
            <div className="flex h-full min-h-[55vh] flex-col items-center justify-center gap-3 px-6 text-center">
              <Loader2 className="h-9 w-9 animate-spin text-[#E80020]" />
              <div className="font-heading text-sm font-semibold">Opening PDF…</div>
              <p style={{ color: theme.muted }} className="font-mono text-[11px]">
                Built-in PdfCraft Engine
              </p>
            </div>
          ) : pdfDoc ? (
            <div className="flex flex-col items-center gap-3 px-2 py-2">
              {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
                <MobilePdfPage
                  key={p}
                  pdfDoc={pdfDoc}
                  pageNumber={p}
                  zoom={zoom}
                  baseWidth={baseWidth}
                  aspectRatio={aspectRatio}
                  filter={theme.pdfFilter}
                  paperBg={theme.paperBg}
                  highlighted={activeSearchPage === p}
                  onVisible={(pg) => {
                    if (!draggingHandle) setCurrentPage(pg);
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="mx-3 mt-4 space-y-4 rounded-2xl border p-5" style={{ backgroundColor: theme.paperBg, borderColor: theme.glassBorder }}>
              <div className="space-y-1">
                <p className="font-heading text-sm font-bold text-[#E80020]">
                  Could not render PDF pages
                </p>
                <p style={{ color: theme.muted }} className="text-xs">
                  {pdfError || 'This PDF file has no embedded binary stream.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPdfRetryKey((k) => k + 1)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E80020] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <RotateCw className="h-3.5 w-3.5" /> Retry Built-In Reader
                </button>
                {originalFileUrl && (
                  <a
                    href={originalFileUrl}
                    download={doc.filename}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold"
                    style={{ borderColor: theme.glassBorder, color: theme.text }}
                  >
                    <Download className="h-3.5 w-3.5" /> Save PDF
                  </a>
                )}
              </div>
              {renderedMd.html && (
                <div
                  className="mclm-md-prose border-t pt-4"
                  style={{ borderColor: theme.glassBorder, color: theme.text }}
                  dangerouslySetInnerHTML={{ __html: renderedMd.html }}
                />
              )}
            </div>
          )
        ) : (
          <article
            style={{
              backgroundColor: theme.paperBg,
              color: theme.text,
              fontSize: `${textScale}%`,
              borderColor: theme.glassBorder,
            }}
            className="mx-2.5 my-2 rounded-2xl border px-5 py-6 shadow-[0_6px_26px_rgba(0,0,0,0.16)] overflow-x-auto break-words"
          >
            {isDocx ? (
              <div
                className="mclm-docx-sheet"
                style={{ color: theme.text }}
                dangerouslySetInnerHTML={{ __html: safeHtml }}
              />
            ) : (
              <div
                className="mclm-md-prose"
                style={{ color: theme.text }}
                dangerouslySetInnerHTML={{ __html: renderedMd.html }}
              />
            )}
          </article>
        )}
      </div>

      {/* Edge Quick-Scroll Drag Indicator (pdfcraft-android) */}
      {isPdf && pdfDoc && numPages > 1 && draggingHandle && (
        <div
          style={{ backgroundColor: theme.glassBg, borderColor: theme.glassBorder, color: theme.text }}
          className="pointer-events-none fixed right-12 top-1/2 z-40 -translate-y-1/2 rounded-full border px-3 py-1.5 font-mono text-xs font-bold backdrop-blur-xl shadow-lg"
        >
          P. {currentPage} / {numPages}
        </div>
      )}

      {/* 3. Floating Artefact "Liquid Glass" Bottom Pill Dock */}
      <motion.footer
        initial={false}
        animate={{ y: barsVisible ? 0 : '130%', opacity: barsVisible ? 1 : 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        style={{
          backgroundColor: theme.glassBg,
          borderColor: theme.glassBorder,
        }}
        className="pointer-events-auto absolute inset-x-2.5 bottom-[max(0.6rem,env(safe-area-inset-bottom))] z-30 flex flex-col gap-1.5 rounded-2xl border px-3 py-2 backdrop-blur-xl shadow-[0_12px_34px_rgba(0,0,0,0.28)]"
      >
        {/* Interactive Page Scrubber Slider (PDF) or Reading Progress Bar */}
        {isPdf && pdfDoc && numPages > 1 ? (
          <div className="flex items-center gap-2">
            <span className="w-8 shrink-0 font-mono text-[10px] font-semibold opacity-75">
              {currentPage}
            </span>
            <input
              type="range"
              min={1}
              max={numPages}
              value={currentPage}
              aria-label="Jump to page"
              onMouseDown={() => setDraggingHandle(true)}
              onMouseUp={() => setDraggingHandle(false)}
              onTouchStart={() => setDraggingHandle(true)}
              onTouchEnd={() => setDraggingHandle(false)}
              onChange={(e) => scrollToPdfPage(Number(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-black/15 accent-[#E80020]"
            />
            <span className="w-8 shrink-0 text-right font-mono text-[10px] opacity-75">
              {numPages}
            </span>
          </div>
        ) : (
          <div className="h-1 w-full overflow-hidden rounded-full bg-black/10">
            <div
              className="h-full rounded-full bg-[#E80020] transition-all duration-150"
              style={{ width: `${scrollProgress}%` }}
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          {/* Zoom / Text Size Controls */}
          <div className="flex items-center gap-1 rounded-xl border px-1 py-0.5" style={{ borderColor: theme.glassBorder }}>
            <button
              type="button"
              aria-label={isPdf ? 'Zoom out' : 'Decrease text size'}
              onClick={() =>
                isPdf
                  ? setZoom((z) => Math.max(70, z - 20))
                  : setTextScale((s) => Math.max(75, s - 10))
              }
              className="rounded-lg p-1.5 opacity-85 active:scale-95"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => (isPdf ? setZoom(100) : setTextScale(100))}
              className="min-w-[44px] text-center font-mono text-[11px] font-semibold"
              title="Reset fit"
            >
              {isPdf ? `${zoom}%` : `${textScale}%`}
            </button>
            <button
              type="button"
              aria-label={isPdf ? 'Zoom in' : 'Increase text size'}
              onClick={() =>
                isPdf
                  ? setZoom((z) => Math.min(280, z + 20))
                  : setTextScale((s) => Math.min(180, s + 10))
              }
              className="rounded-lg p-1.5 opacity-85 active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Auto-Scroll Toggle (pdfcraft-android) */}
          <button
            type="button"
            data-testid="mr-autoscroll-trigger"
            onClick={cycleAutoScroll}
            aria-label="Toggle auto scroll"
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 font-mono text-[10.5px] font-semibold transition active:scale-95 ${
              autoScrollSpeed > 0 ? 'border-[#E80020] bg-[#E80020]/15 text-[#E80020]' : ''
            }`}
            style={autoScrollSpeed === 0 ? { borderColor: theme.glassBorder, color: theme.text } : undefined}
          >
            {autoScrollSpeed > 0 ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>
              {autoScrollSpeed === 0
                ? 'Scroll'
                : autoScrollSpeed === 1
                  ? 'Slow'
                  : autoScrollSpeed === 2
                    ? 'Med'
                    : 'Fast'}
            </span>
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            data-testid="doc-fullscreen-trigger"
            onClick={() => void handleToggleFullscreen()}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Toggle fullscreen'}
            className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-xl border p-1.5 active:scale-95"
            style={{ borderColor: theme.glassBorder, color: isFullscreen ? '#E80020' : theme.text }}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </motion.footer>

      {/* 4. Artefact Quick-Look Bottom Sheet (Pages / Outline / Info) */}
      <AnimatePresence>
        {sheetOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSheetOpen(false)}
            className="fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-[3px]"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: theme.glassBg,
                borderColor: theme.glassBorder,
                color: theme.text,
              }}
              className="flex max-h-[72dvh] w-full flex-col rounded-t-3xl border-t pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-2xl shadow-2xl"
            >
              <div className="flex justify-center pt-2.5 pb-1">
                <span className="h-1 w-10 rounded-full bg-current opacity-20" />
              </div>

              <div className="flex items-center justify-between border-b px-4 pb-2" style={{ borderColor: theme.glassBorder }}>
                <div className="flex gap-1">
                  {isPdf && (
                    <button
                      type="button"
                      onClick={() => setSheetTab('pages')}
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                        sheetTab === 'pages' ? 'bg-[#E80020] text-white' : 'opacity-70'
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" /> Pages
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSheetTab('outline')}
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      sheetTab === 'outline' ? 'bg-[#E80020] text-white' : 'opacity-70'
                    }`}
                  >
                    <Bookmark className="h-3.5 w-3.5" /> Outline
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheetTab('info')}
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      sheetTab === 'info' ? 'bg-[#E80020] text-white' : 'opacity-70'
                    }`}
                  >
                    <Info className="h-3.5 w-3.5" /> Info
                  </button>
                </div>
                <button
                  type="button"
                  aria-label="Close sheet"
                  onClick={() => setSheetOpen(false)}
                  className="rounded-xl p-1.5 opacity-75"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div
                style={{ WebkitOverflowScrolling: 'touch' }}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4"
              >
                {sheetTab === 'pages' && isPdf && (
                  <div className="grid grid-cols-4 gap-2">
                    {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          scrollToPdfPage(p);
                          setSheetOpen(false);
                        }}
                        className={`flex flex-col items-center justify-center rounded-xl border py-3 font-mono text-xs font-semibold transition ${
                          currentPage === p ? 'border-[#E80020] bg-[#E80020]/15 text-[#E80020]' : ''
                        }`}
                        style={currentPage !== p ? { borderColor: theme.glassBorder } : undefined}
                      >
                        <FileText className="mb-1 h-4 w-4 opacity-50" />
                        {p}
                      </button>
                    ))}
                  </div>
                )}

                {sheetTab === 'outline' && (
                  <div className="space-y-1">
                    {textOutline.length === 0 ? (
                      <p style={{ color: theme.muted }} className="text-xs">
                        No table of contents or headings detected.
                      </p>
                    ) : (
                      textOutline.map((item, idx) => (
                        <button
                          key={`${item.title}-${idx}`}
                          type="button"
                          onClick={() => {
                            if (item.pageNumber) scrollToPdfPage(item.pageNumber);
                            else scrollToHeading(item.id);
                            setSheetOpen(false);
                          }}
                          style={{ paddingLeft: `${(item.level - 1) * 12 + 10}px` }}
                          className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs hover:bg-black/5"
                        >
                          <span className="truncate font-medium">{item.title}</span>
                          {item.pageNumber && (
                            <span className="shrink-0 font-mono text-[10px] opacity-60">
                              p.{item.pageNumber}
                            </span>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                )}

                {sheetTab === 'info' && (
                  <div className="space-y-3 text-xs">
                    <div
                      className="rounded-xl border px-3 py-2 font-mono text-[10.5px]"
                      style={{ borderColor: theme.glassBorder, color: theme.muted }}
                    >
                      View-only on mobile · Sign in as Admin on desktop to edit, upload, or organize.
                    </div>
                    <dl className="grid grid-cols-2 gap-3">
                      <div>
                        <dt className="font-mono text-[9.5px] uppercase opacity-60">Format</dt>
                        <dd className="font-mono font-bold uppercase text-[#E80020]">{displayExt}</dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[9.5px] uppercase opacity-60">Size</dt>
                        <dd className="font-mono">{formatBytes(doc.fileSizeBytes)}</dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[9.5px] uppercase opacity-60">Folder</dt>
                        <dd className="truncate">{activeFolder?.name || 'Root'}</dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[9.5px] uppercase opacity-60">
                          {isPdf ? 'Pages' : 'Words'}
                        </dt>
                        <dd className="font-mono">{isPdf ? numPages : wordCount}</dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="font-mono text-[9.5px] uppercase opacity-60">File</dt>
                        <dd className="break-all font-mono text-[11px]">{doc.filename}</dd>
                      </div>
                    </dl>
                    {originalFileUrl && (
                      <a
                        href={originalFileUrl}
                        download={doc.filename}
                        className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold"
                        style={{ borderColor: theme.glassBorder, color: theme.text }}
                      >
                        <Download className="h-4 w-4" /> Save Copy to Device
                      </a>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(readerContent, document.body);
  }
  return readerContent;
};
