import { useEffect, useState } from 'react';

/**
 * Mobile web wrapper (Android WebView, iOS WKWebView, Capacitor, PWA) runtime helpers.
 * Desktop browsers always take the standard code path.
 */

export function isCompactViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768;
}

export function isMobileWrapperActive(): boolean {
  return isCompactViewport() || isMobileWebView();
}

/**
 * Reactive hook returning true on phones (< 768px) or native mobile WebView wrappers.
 * Desktop browsers (>= 768px) always receive false so desktop functionality stays 100% intact.
 */
export function useIsMobileWrapper(): boolean {
  const [mobile, setMobile] = useState<boolean>(() => isMobileWrapperActive());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => setMobile(isMobileWrapperActive());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return mobile;
}

export function isMobileWebView(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isAndroidWV = /\bwv\b|Android.*Version\/[\d.]+.*Chrome/i.test(ua);
  const isIosWV =
    /iPad|iPhone|iPod/.test(ua) &&
    /AppleWebKit/.test(ua) &&
    !/Safari\//i.test(ua);
  const isHybrid =
    Boolean((window as unknown as Record<string, unknown>).Capacitor) ||
    Boolean((window as unknown as Record<string, unknown>).ReactNativeWebView) ||
    Boolean((window as unknown as Record<string, unknown>).webkit && (window as unknown as { webkit?: { messageHandlers?: unknown } }).webkit?.messageHandlers);
  return isAndroidWV || isIosWV || isHybrid;
}

/**
 * Safe Storage wrapper matching the Web Storage interface.
 * Uses window.sessionStorage when accessible, falling back to an in-memory Map
 * inside restricted WebViews where DOM storage throws SecurityError.
 */
export function createSafeSessionStorage(): Storage {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const probeKey = '__mclm_storage_probe__';
      window.sessionStorage.setItem(probeKey, '1');
      window.sessionStorage.removeItem(probeKey);
      return window.sessionStorage;
    }
  } catch {
    // Fall through to memory storage
  }

  const mem = new Map<string, string>();
  return {
    get length() {
      return mem.size;
    },
    clear() {
      mem.clear();
    },
    getItem(key: string) {
      return mem.has(key) ? mem.get(key)! : null;
    },
    key(index: number) {
      return Array.from(mem.keys())[index] ?? null;
    },
    removeItem(key: string) {
      mem.delete(key);
    },
    setItem(key: string, value: string) {
      mem.set(key, String(value));
    },
  };
}

/**
 * Detect whether a text string looks like raw binary/ZIP archive bytes
 * (for example, a .docm/.docx uploaded previously as plain text).
 */
export function isLikelyBinaryContent(raw: string): boolean {
  if (!raw) return false;
  if (raw.startsWith('PK\x03\x04') || raw.startsWith('PK\x05\x06') || raw.startsWith('\xD0\xCF\x11\xE0')) {
    return true;
  }
  const sampleLen = Math.min(raw.length, 1024);
  if (sampleLen === 0) return false;
  let bad = 0;
  for (let i = 0; i < sampleLen; i++) {
    const code = raw.charCodeAt(i);
    if (code === 0 || (code < 9 && code !== 0) || (code > 13 && code < 32) || code === 65533) {
      bad++;
    }
  }
  return bad / sampleLen > 0.08;
}

/**
 * Detect macro-enabled or Word document extension from a filename.
 */
export function getDocumentExtension(filename: string): string {
  const clean = (filename || '').trim().toLowerCase();
  const idx = clean.lastIndexOf('.');
  if (idx < 0) return '';
  return clean.slice(idx + 1);
}

/**
 * Defensive HTML sanitizer for DOCX/DOCM/HTML document previews and editors.
 * Strips executable elements, event handlers, javascript: URLs, and oversized styles
 * to prevent crashes and XSS inside mobile WebViews.
 */
export function sanitizeDocumentHtml(html: string): string {
  if (!html) return '';
  if (isLikelyBinaryContent(html)) {
    return '<p>This document contains raw binary data that cannot be displayed inline. Download the original file to open it safely.</p>';
  }

  // Cap pathological payloads on mobile wrappers so the WebView renderer never OOMs
  const maxChars = isCompactViewport() || isMobileWebView() ? 350_000 : 1_500_000;
  let safe = html.length > maxChars ? html.slice(0, maxChars) : html;

  try {
    if (typeof DOMParser !== 'undefined') {
      const parser = new DOMParser();
      const parsed = parser.parseFromString(safe, 'text/html');
      const blocked = parsed.querySelectorAll(
        'script, style, iframe, object, embed, applet, frame, frameset, form, input, button, textarea, select, meta, link, base, noscript'
      );
      blocked.forEach((node) => node.remove());

      const all = parsed.body.querySelectorAll('*');
      all.forEach((el) => {
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          const val = attr.value.trim().toLowerCase();
          if (name.startsWith('on') || name === 'srcdoc' || name === 'formaction') {
            el.removeAttribute(attr.name);
            continue;
          }
          if ((name === 'href' || name === 'src' || name === 'xlink:href') && /^\s*(javascript|vbscript):/i.test(val)) {
            el.removeAttribute(attr.name);
            continue;
          }
          // Avoid huge inline base64 images crashing mobile WebView GPU memory
          if (name === 'src' && val.startsWith('data:image/') && attr.value.length > 600_000 && (isCompactViewport() || isMobileWebView())) {
            el.removeAttribute('src');
            el.setAttribute('alt', '[Large embedded image omitted on mobile to prevent crash]');
          }
        }
        if (el.tagName.toLowerCase() === 'img') {
          el.setAttribute('loading', 'lazy');
          el.setAttribute('decoding', 'async');
          (el as HTMLImageElement).style.maxWidth = '100%';
          (el as HTMLImageElement).style.height = 'auto';
        }
      });

      return parsed.body.innerHTML;
    }
  } catch {
    // Fall through to regex sanitization
  }

  return safe
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<(object|embed|applet|link|meta|base)[^>]*>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(href|src)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '');
}
