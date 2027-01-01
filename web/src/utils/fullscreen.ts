import { dataUrlToBlob } from './documentExporters';
import { renderMarkdownToHtml } from './markdownRenderer';
import { sanitizeDocumentHtml } from './webviewCompat';

type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenEl = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

export function getNativeFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const d = document as FullscreenDoc;
  return d.fullscreenElement || d.webkitFullscreenElement || null;
}

export function isNativeFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as FullscreenEl;
  return Boolean(el.requestFullscreen || el.webkitRequestFullscreen);
}

export async function enterNativeFullscreen(el?: HTMLElement | null): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const target = (el || document.documentElement) as FullscreenEl;
  try {
    if (target.requestFullscreen) {
      await target.requestFullscreen();
      return true;
    }
    if (target.webkitRequestFullscreen) {
      await target.webkitRequestFullscreen();
      return true;
    }
  } catch {
    // Expected on iOS Safari / restricted WebViews — CSS fullscreen remains active
  }
  return false;
}

export async function exitNativeFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  const d = document as FullscreenDoc;
  try {
    if (d.fullscreenElement && d.exitFullscreen) {
      await d.exitFullscreen();
    } else if (d.webkitFullscreenElement && d.webkitExitFullscreen) {
      await d.webkitExitFullscreen();
    }
  } catch {
    // Ignore errors when fullscreen was already exited by OS Back gesture
  }
}

export async function toggleAppFullscreen(): Promise<boolean> {
  if (getNativeFullscreenElement()) {
    await exitNativeFullscreen();
    return false;
  }
  return enterNativeFullscreen(document.documentElement);
}

function escapeTitle(raw: string): string {
  return (raw || 'Document')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function openUrlInNewTab(url: string): boolean {
  try {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch {
    try {
      return Boolean(window.open(url, '_blank', 'noopener,noreferrer'));
    } catch {
      return false;
    }
  }
}

/**
 * Opens a document completely in the browser's own full-screen reader:
 * - For PDFs: opens the raw PDF URL (or Blob URL for data: PDFs) so Chrome/Safari/OS renders it natively.
 * - For MD/DOCX/DOCM: builds a clean semantic standalone HTML <article> compatible with
 *   Safari Reader View / Chrome Reading Mode and opens it in a fresh browser tab.
 */
export function openDocumentInBrowserReader(params: {
  title: string;
  fileType: 'pdf' | 'docx' | 'md';
  content: string;
  originalPdfUrl?: string | null;
}): boolean {
  const { title, fileType, content, originalPdfUrl } = params;

  if (fileType === 'pdf' && originalPdfUrl) {
    if (originalPdfUrl.startsWith('data:')) {
      try {
        const blob = dataUrlToBlob(originalPdfUrl);
        const blobUrl = URL.createObjectURL(blob);
        const opened = openUrlInNewTab(blobUrl);
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
        return opened;
      } catch {
        return openUrlInNewTab(originalPdfUrl);
      }
    }
    return openUrlInNewTab(originalPdfUrl);
  }

  // Standalone semantic HTML Reader View page for MD / DOCX / DOCM (or text-only PDF fallback)
  const bodyHtml =
    fileType === 'docx'
      ? sanitizeDocumentHtml(content)
      : renderMarkdownToHtml(content).html;

  const safeTitle = escapeTitle(title);
  const readerHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${safeTitle}</title>
  <style>
    :root { color-scheme: light dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: max(20px, env(safe-area-inset-top)) max(18px, env(safe-area-inset-right)) max(40px, env(safe-area-inset-bottom)) max(18px, env(safe-area-inset-left));
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, Georgia, serif;
      line-height: 1.68;
      background: #fafafa;
      color: #111827;
    }
    @media (prefers-color-scheme: dark) {
      body { background: #0f1117; color: #eceff4; }
      article { background: #161922; border-color: rgba(255,255,255,0.08); }
      code, pre { background: #0b0d13; border-color: rgba(255,255,255,0.12); }
      th, td { border-color: rgba(255,255,255,0.14); }
      th { background: rgba(255,255,255,0.06); }
      a { color: #8ab4f8; }
    }
    main { max-width: 780px; margin: 0 auto; }
    article {
      background: #ffffff;
      border: 1px solid rgba(0,0,0,0.08);
      border-radius: 14px;
      padding: 28px 24px;
      box-shadow: 0 8px 30px rgba(0,0,0,0.06);
    }
    @media (min-width: 640px) { article { padding: 44px 48px; } }
    h1 { font-size: 1.75rem; line-height: 1.25; margin: 0 0 1rem; border-bottom: 2px solid #b7202e; padding-bottom: 0.45rem; }
    h2 { font-size: 1.3rem; margin: 1.5rem 0 0.5rem; }
    h3 { font-size: 1.08rem; margin: 1.2rem 0 0.4rem; }
    p { margin: 0.65rem 0; }
    img { max-width: 100%; height: auto; border-radius: 6px; }
    pre { overflow-x: auto; padding: 12px 14px; border-radius: 8px; border: 1px solid #e5e7eb; background: #f3f4f6; font-size: 0.85rem; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.88em; background: #f3f4f6; padding: 1px 5px; border-radius: 4px; }
    pre code { background: transparent; padding: 0; }
    table { width: 100%; border-collapse: collapse; margin: 1rem 0; font-size: 0.9rem; display: block; overflow-x: auto; }
    th, td { border: 1px solid #d1d5db; padding: 6px 10px; text-align: left; vertical-align: top; }
    th { background: #f3f4f6; }
    blockquote { margin: 1rem 0; padding: 0.5rem 1rem; border-left: 3px solid #b7202e; opacity: 0.9; }
    a { color: #1d4ed8; }
  </style>
</head>
<body>
  <main>
    <article>
      <h1>${safeTitle}</h1>
      ${bodyHtml}
    </article>
  </main>
</body>
</html>`;

  try {
    const blob = new Blob([readerHtml], { type: 'text/html;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const opened = openUrlInNewTab(blobUrl);
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    return opened;
  } catch {
    return false;
  }
}
