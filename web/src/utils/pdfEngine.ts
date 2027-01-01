/**
 * Shared, mobile-safe PDF engine powered by pdfjs-dist/legacy.
 *
 * Why legacy + robust loader:
 * - Standard pdfjs-dist/build/pdf.worker.min.mjs runs inside an isolated Web Worker
 *   and calls URL.parse, Promise.withResolvers, and Map.prototype.getOrInsertComputed,
 *   which crash iOS < 18 and older Android WebViews where main-thread polyfills do not reach.
 * - pdfjs-dist/legacy bundles core-js polyfills for both the main thread AND worker.
 * - If a WebView blocks module Web Workers or CORS range requests, this loader automatically
 *   falls back to main-thread fetch + in-thread fake worker mode.
 */
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

let workerConfigured = false;
let workerFailedOnce = false;

export function ensurePdfWorkerConfigured(): void {
  if (workerConfigured) return;
  workerConfigured = true;
  try {
    if (pdfjs.GlobalWorkerOptions) {
      pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    }
  } catch {
    // Ignore in restricted WebViews — fallback path handles in-thread mode
  }
}

ensurePdfWorkerConfigured();

function decodeDataUrlToBytes(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const b64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function fetchPdfBytes(url: string, signal?: AbortSignal): Promise<Uint8Array> {
  if (url.startsWith('data:')) {
    return decodeDataUrlToBytes(url);
  }
  const response = await fetch(url, { mode: 'cors', credentials: 'omit', signal });
  if (!response.ok) {
    throw new Error(`Could not download PDF (HTTP ${response.status}).`);
  }
  const buf = await response.arrayBuffer();
  if (!buf || buf.byteLength === 0) {
    throw new Error('The PDF file appears to be empty.');
  }
  return new Uint8Array(buf);
}

/**
 * Dynamically registers the legacy PDF.js WorkerMessageHandler on globalThis
 * so PDF.js can run in fake/in-thread worker mode when a WebView blocks Web Workers.
 */
async function ensureInThreadWorkerReady(): Promise<boolean> {
  try {
    const g = globalThis as unknown as { pdfjsWorker?: { WorkerMessageHandler?: unknown } };
    if (g.pdfjsWorker?.WorkerMessageHandler) return true;
    const absoluteWorkerUrl =
      typeof window !== 'undefined' ? new URL(pdfWorkerUrl, window.location.href).href : pdfWorkerUrl;
    const mod = await import(/* @vite-ignore */ absoluteWorkerUrl);
    if (g.pdfjsWorker?.WorkerMessageHandler) return true;
    if ((mod as { WorkerMessageHandler?: unknown })?.WorkerMessageHandler) {
      g.pdfjsWorker = { WorkerMessageHandler: (mod as { WorkerMessageHandler: unknown }).WorkerMessageHandler };
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export interface LoadedPdfHandle {
  pdf: any;
  destroy: () => void;
}

/**
 * Robustly loads a PDF from either raw bytes or a URL / data URL.
 * Always passes a fresh copy of Uint8Array on retry because PDF.js transfers/detaches buffers.
 */
export async function loadPdfDocumentRobust(
  source: { url?: string; data?: Uint8Array },
  options?: { preferMainThread?: boolean; signal?: AbortSignal }
): Promise<LoadedPdfHandle> {
  ensurePdfWorkerConfigured();

  let baseBytes: Uint8Array | null = source.data ? source.data.slice() : null;
  const preferMainThread = Boolean(options?.preferMainThread);

  // If we have a URL and either prefer main-thread fetch (mobile) or it's a data: URL,
  // read the bytes cleanly first so CORS byte-range requests and data: URL length limits never break.
  if (!baseBytes && source.url && (preferMainThread || source.url.startsWith('data:'))) {
    baseBytes = await fetchPdfBytes(source.url, options?.signal);
  }

  let activeTask: any = null;
  const makeHandle = (pdf: any, task: any): LoadedPdfHandle => ({
    pdf,
    destroy: () => {
      try {
        task?.destroy?.()?.catch?.(() => {});
      } catch {
        // ignore cleanup errors
      }
      try {
        pdf?.cleanup?.();
      } catch {
        // ignore cleanup errors
      }
    },
  });

  // Attempt 1: Normal worker-backed PDF.js (unless a previous worker attempt already failed in this session)
  if (!workerFailedOnce && typeof Worker !== 'undefined') {
    try {
      const srcParam = baseBytes
        ? { data: baseBytes.slice(), isEvalSupported: false, useSystemFonts: true }
        : { url: source.url, isEvalSupported: false, useSystemFonts: true };
      activeTask = pdfjs.getDocument(srcParam);
      const pdf = await activeTask.promise;
      return makeHandle(pdf, activeTask);
    } catch (err) {
      try {
        activeTask?.destroy?.()?.catch?.(() => {});
      } catch {
        // ignore
      }
      // If it was a password error or caller aborted, rethrow immediately
      if (options?.signal?.aborted) throw err;
      const errName = (err as { name?: string })?.name || '';
      if (errName === 'PasswordException') {
        throw new Error('This PDF is password-protected.');
      }
      // Fall through to main-thread fetch + in-thread fake worker fallback
      workerFailedOnce = true;
    }
  }

  // Attempt 2: Ensure we have bytes on the main thread
  if (!baseBytes && source.url) {
    baseBytes = await fetchPdfBytes(source.url, options?.signal);
  }
  if (!baseBytes) {
    throw new Error('No PDF data available to display.');
  }

  // Attempt 3: In-thread fake worker fallback (works even if WebView blocks module Web Workers)
  const inThreadReady = await ensureInThreadWorkerReady();
  try {
    if (inThreadReady && pdfjs.GlobalWorkerOptions) {
      pdfjs.GlobalWorkerOptions.workerPort = null;
    }
  } catch {
    // ignore
  }

  // Note: PDF.js checks `globalThis.pdfjsWorker.WorkerMessageHandler` automatically
  // when creating a fake worker or when workerPort is unset and workerSrc fails.
  activeTask = pdfjs.getDocument({
    data: baseBytes.slice(),
    isEvalSupported: false,
    useSystemFonts: true,
    useWorkerFetch: false,
  } as any);
  const pdf = await activeTask.promise;
  return makeHandle(pdf, activeTask);
}

/**
 * Compute a safe canvas DPR & scale so iOS Safari / WKWebView / Android WebView
 * never silently blank out or crash on oversized canvas allocations (> 4MP mobile / 12MP desktop).
 */
export function computeSafeCanvasMetrics(
  pageWidthPt: number,
  pageHeightPt: number,
  requestedDpr: number,
  isMobile: boolean
): { dpr: number; pixelWidth: number; pixelHeight: number } {
  const maxPixels = isMobile ? 4_000_000 : 12_000_000;
  const maxDim = isMobile ? 2560 : 4096;
  let dpr = Math.max(0.5, requestedDpr);

  const area = pageWidthPt * pageHeightPt * dpr * dpr;
  if (area > maxPixels) {
    dpr = Math.sqrt(maxPixels / Math.max(1, pageWidthPt * pageHeightPt));
  }
  if (pageWidthPt * dpr > maxDim) {
    dpr = maxDim / Math.max(1, pageWidthPt);
  }
  if (pageHeightPt * dpr > maxDim) {
    dpr = maxDim / Math.max(1, pageHeightPt);
  }

  return {
    dpr: Math.max(0.5, dpr),
    pixelWidth: Math.max(1, Math.floor(pageWidthPt * dpr)),
    pixelHeight: Math.max(1, Math.floor(pageHeightPt * dpr)),
  };
}
