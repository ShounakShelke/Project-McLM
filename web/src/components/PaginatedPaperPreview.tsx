import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { AuthorBlock, PaperTemplate } from '../types';

export interface PaginatedPaperPreviewProps {
  html: string;
  title: string;
  authors?: AuthorBlock[];
  authorFallback?: string;
  affiliation?: string;
  email?: string;
  abstractText?: string;
  keywords?: string;
  template: PaperTemplate | 'markdown' | 'docx';
  twoColumn: boolean;
  zoom?: number;
  runningHeader?: string;
  footerLabel?: string;
  onPageCountChange?: (count: number) => void;
}

interface PageSlice {
  isFirst: boolean;
  /** For 2-column mode: separate column HTML. For 1-column: `col1` holds the whole page body. */
  col1: string;
  col2: string;
}

const A4_WIDTH = 794; // 210mm @ 96dpi
const A4_HEIGHT = 1123; // 297mm @ 96dpi
const PAD_X = 52;
const PAD_TOP = 46;
const PAD_BOTTOM = 48;
const HEADER_H = 26;
const FOOTER_H = 26;
const COL_GAP = 22;
const BODY_MAX_HEIGHT = A4_HEIGHT - PAD_TOP - PAD_BOTTOM - HEADER_H - FOOTER_H; // ~977px

function renderAuthorGridHtml(
  authors: AuthorBlock[] | undefined,
  fallbackName: string,
  affiliation?: string,
  email?: string
): string {
  const list =
    authors && authors.length > 0
      ? authors
      : [
          {
            name: fallbackName || 'Shounak Shelke',
            lines: affiliation ? [affiliation] : [],
            email,
          },
        ];

  const cols = Math.min(4, Math.max(1, list.length));
  return `<div class="mclm-ieee-author-grid" style="grid-template-columns: repeat(${cols}, minmax(0, 1fr));">
    ${list
      .map(
        (a) => `<div class="mclm-ieee-author-cell">
          <div class="mclm-ieee-author-name">${a.name}</div>
          ${a.lines
            .map((line) => {
              const isItalic = line.startsWith('*') && line.endsWith('*');
              const txt = isItalic ? line.slice(1, -1) : line;
              return `<div class="${isItalic ? 'italic' : ''}">${txt}</div>`;
            })
            .join('')}
          ${a.email ? `<div class="mclm-ieee-author-email">${a.email}</div>` : ''}
        </div>`
      )
      .join('')}
  </div>`;
}

export const PaginatedPaperPreview: React.FC<PaginatedPaperPreviewProps> = ({
  html,
  title,
  authors,
  authorFallback = 'Shounak Shelke',
  affiliation,
  email,
  abstractText,
  keywords,
  template,
  twoColumn,
  zoom = 100,
  runningHeader,
  footerLabel,
  onPageCountChange,
}) => {
  const measureRef = useRef<HTMLDivElement>(null);
  const titleMeasureRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<PageSlice[]>([{ isFirst: true, col1: html, col2: '' }]);

  const isIEEE = template === 'ieee';
  const isSpringer = template === 'springer';
  const isDocx = template === 'docx';
  const isMarkdown = template === 'markdown';

  const templateClass = isIEEE
    ? 'mclm-template-ieee'
    : isSpringer
      ? 'mclm-template-springer'
      : isDocx
        ? 'mclm-template-docx'
        : isMarkdown
          ? 'mclm-template-md'
          : 'mclm-template-acl';

  // Build combined body HTML including Abstract / Index Terms right at the start of IEEE two-column body
  const combinedBodyHtml = useMemo(() => {
    if (isIEEE) {
      const lead: string[] = [];
      if (abstractText) {
        lead.push(
          `<p class="mclm-ieee-abstract"><strong><em>Abstract</em>—</strong>${abstractText}</p>`
        );
      }
      if (keywords) {
        lead.push(
          `<p class="mclm-ieee-abstract"><strong><em>Index Terms</em>—</strong>${keywords}</p>`
        );
      }
      return lead.join('\n') + '\n' + html;
    }
    if (template === 'acl' && abstractText) {
      return (
        `<div class="mb-3 px-3 py-2 rounded bg-slate-50 border border-slate-200 text-[9.6px] text-slate-800"><div class="font-bold text-center uppercase tracking-wider text-[8.5px] mb-1">Abstract</div>${abstractText}</div>` +
        html
      );
    }
    return html;
  }, [html, abstractText, keywords, isIEEE, template]);

  const authorGridHtml = useMemo(
    () => renderAuthorGridHtml(authors, authorFallback, affiliation, email),
    [authors, authorFallback, affiliation, email]
  );

  // Measure actual block heights and slice into discrete A4 pages
  const runPagination = () => {
    const bodyEl = measureRef.current;
    if (!bodyEl) return;

    const titleHeight = titleMeasureRef.current
      ? titleMeasureRef.current.getBoundingClientRect().height + 16
      : 140;

    const children = Array.from(bodyEl.children) as HTMLElement[];
    if (children.length === 0) {
      setPages([{ isFirst: true, col1: '', col2: '' }]);
      return;
    }

    const result: PageSlice[] = [];
    let isFirst = true;
    let colIdx = 0; // 0 = left/only, 1 = right (twoColumn only)
    let col1Arr: string[] = [];
    let col2Arr: string[] = [];
    let curHeight = 0;

    const colLimit = () =>
      isFirst ? Math.max(180, BODY_MAX_HEIGHT - titleHeight) : BODY_MAX_HEIGHT;

    const flushPage = () => {
      result.push({
        isFirst,
        col1: col1Arr.join('\n'),
        col2: col2Arr.join('\n'),
      });
      isFirst = false;
      colIdx = 0;
      col1Arr = [];
      col2Arr = [];
      curHeight = 0;
    };

    const advanceColumnOrPage = () => {
      if (twoColumn && colIdx === 0) {
        colIdx = 1;
        curHeight = 0;
      } else {
        flushPage();
      }
    };

    for (let i = 0; i < children.length; i++) {
      const node = children[i];
      if (node.dataset.pagebreak === 'true') {
        flushPage();
        continue;
      }

      const style = window.getComputedStyle(node);
      const marginTop = parseFloat(style.marginTop) || 0;
      const marginBottom = parseFloat(style.marginBottom) || 0;
      const h = node.getBoundingClientRect().height + Math.max(0, marginTop) + Math.max(0, marginBottom);

      // Keep heading with next block when near bottom of column
      const isHeading = /^H[2-4]$/.test(node.tagName);
      const nextEl = children[i + 1];
      const nextH =
        isHeading && nextEl && nextEl.dataset.pagebreak !== 'true'
          ? nextEl.getBoundingClientRect().height
          : 0;
      const needed = isHeading ? h + Math.min(nextH, 90) : h;

      if (curHeight > 0 && curHeight + needed > colLimit()) {
        advanceColumnOrPage();
      }

      const outer = node.outerHTML;
      if (colIdx === 0) col1Arr.push(outer);
      else col2Arr.push(outer);
      curHeight += h;
    }

    if (col1Arr.length > 0 || col2Arr.length > 0 || result.length === 0) {
      flushPage();
    }

    setPages(result);
  };

  useLayoutEffect(() => {
    runPagination();
    // Re-run once fonts settle for accurate IEEE Times/KaTeX heights
    const t = window.setTimeout(runPagination, 180);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [combinedBodyHtml, title, authorGridHtml, template, twoColumn]);

  useEffect(() => {
    onPageCountChange?.(pages.length);
  }, [pages.length, onPageCountChange]);

  const colWidthPx = twoColumn
    ? Math.floor((A4_WIDTH - PAD_X * 2 - COL_GAP) / 2)
    : A4_WIDTH - PAD_X * 2;

  const scale = zoom / 100;
  const scaledW = Math.round(A4_WIDTH * scale);
  const effectiveRunningHeader =
    runningHeader || (title.length > 88 ? `${title.slice(0, 88)}…` : title);

  // Counters persist naturally across pages for IEEE Roman / Springer numbered headings
  return (
    <div className={`mclm-paginated-wrap ${templateClass}`}>
      {/* Hidden offscreen measurer matching exact column width and typography */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-9999px',
          top: 0,
          width: `${A4_WIDTH}px`,
          visibility: 'hidden',
          pointerEvents: 'none',
          padding: `0 ${PAD_X}px`,
        }}
      >
        <div ref={titleMeasureRef} className="mclm-page-title-block">
          {isIEEE ? (
            <div className="text-center">
              <h1 className="mclm-paper-title">{title}</h1>
              <div dangerouslySetInnerHTML={{ __html: authorGridHtml }} />
            </div>
          ) : isSpringer ? (
            <div className="text-center">
              <h1 className="mclm-paper-title">{title}</h1>
              <p className="text-[11px] text-slate-900 mt-3">{authorFallback}</p>
              {affiliation && <p className="text-[9px] text-slate-700 mt-1">{affiliation}</p>}
              {abstractText && (
                <div className="mclm-springer-abstract text-left">
                  <div className="font-bold text-center text-[9.5px] mb-1">Abstract</div>
                  <div dangerouslySetInnerHTML={{ __html: abstractText }} />
                </div>
              )}
              {keywords && (
                <div className="mclm-springer-keywords text-left">
                  <strong>Keywords:</strong> {keywords}
                </div>
              )}
            </div>
          ) : isDocx ? (
            <div className="border-b-2 border-blue-800 pb-2.5 mb-3">
              <div className="text-[9.5px] uppercase tracking-wider text-blue-800 font-bold">
                Microsoft Word Preview
              </div>
              <h1 className="text-xl font-bold text-slate-900 mt-1">{title}</h1>
            </div>
          ) : (
            <div className="text-center border-b border-slate-200 pb-3 mb-3">
              <h1 className="mclm-paper-title">{title}</h1>
              <p className="text-[10px] text-slate-600 mt-1.5 font-mono">{authorFallback}</p>
            </div>
          )}
        </div>

        <div
          ref={measureRef}
          className="mclm-paper-body mclm-measure-col"
          style={{ width: `${colWidthPx}px` }}
          dangerouslySetInnerHTML={{ __html: combinedBodyHtml }}
        />
      </div>

      {/* Visible Stack of Discrete A4 Pages */}
      <div
        className="flex flex-col items-center"
        style={{ gap: `${Math.max(14, Math.round(24 * scale))}px` }}
      >
        {pages.map((page, pIdx) => (
          <div
            key={pIdx}
            style={{
              width: `${scaledW}px`,
              height: `${Math.round(A4_HEIGHT * scale)}px`,
              position: 'relative',
              flexShrink: 0,
            }}
          >
            <div
              className={`mclm-a4-page ${isDocx ? 'font-sans' : ''}`}
              style={{
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
                width: `${A4_WIDTH}px`,
                height: `${A4_HEIGHT}px`,
                padding: `${PAD_TOP}px ${PAD_X}px ${PAD_BOTTOM}px ${PAD_X}px`,
              }}
            >
              {/* Running Header on Pages 2..N */}
              {!page.isFirst ? (
                <div className="mclm-a4-header" style={{ height: `${HEADER_H}px` }}>
                  <span className="truncate pr-4">{effectiveRunningHeader}</span>
                  <span className="shrink-0 font-mono text-[7pt] text-slate-400">
                    {isIEEE ? 'IEEEtran · A4' : isDocx ? 'DOCX · A4' : 'A4'}
                  </span>
                </div>
              ) : (
                <div style={{ height: `${HEADER_H - 12}px` }} />
              )}

              {/* Title & Author Block on Page 1 */}
              {page.isFirst && (
                <div className="mb-3">
                  {isIEEE ? (
                    <div className="text-center">
                      <h1 className="mclm-paper-title">{title}</h1>
                      <div dangerouslySetInnerHTML={{ __html: authorGridHtml }} />
                    </div>
                  ) : isSpringer ? (
                    <div className="text-center mb-3">
                      <h1 className="mclm-paper-title">{title}</h1>
                      <p className="text-[11px] text-slate-900 mt-3">{authorFallback}</p>
                      {affiliation && (
                        <p className="text-[9px] text-slate-700 mt-1">{affiliation}</p>
                      )}
                      {abstractText && (
                        <div className="mclm-springer-abstract text-left">
                          <div className="font-bold text-center text-[9.5px] mb-1">Abstract</div>
                          <div dangerouslySetInnerHTML={{ __html: abstractText }} />
                        </div>
                      )}
                      {keywords && (
                        <div className="mclm-springer-keywords text-left">
                          <strong>Keywords:</strong> {keywords}
                        </div>
                      )}
                    </div>
                  ) : isDocx ? (
                    <div className="border-b-2 border-blue-800 pb-2.5 mb-4">
                      <div className="text-[9.5px] uppercase tracking-wider text-blue-800 font-bold">
                        Microsoft Word Preview
                      </div>
                      <h1 className="text-xl font-bold text-slate-900 mt-1">{title}</h1>
                    </div>
                  ) : (
                    <div className="text-center border-b border-slate-200 pb-3 mb-4">
                      <h1 className="mclm-paper-title">{title}</h1>
                      <p className="text-[10px] text-slate-600 mt-1.5 font-mono">
                        {authorFallback}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Page Body — Authentic 2-Column or 1-Column */}
              {twoColumn ? (
                <div
                  className="mclm-paper-body mclm-two-col-grid flex-1"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
                    columnGap: `${COL_GAP}px`,
                    alignItems: 'start',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    className="mclm-col-flow"
                    dangerouslySetInnerHTML={{ __html: page.col1 }}
                  />
                  <div
                    className="mclm-col-flow"
                    dangerouslySetInnerHTML={{ __html: page.col2 }}
                  />
                </div>
              ) : (
                <div
                  className="mclm-paper-body mclm-col-flow flex-1"
                  style={{ overflow: 'hidden' }}
                  dangerouslySetInnerHTML={{ __html: page.col1 }}
                />
              )}

              {/* Centered IEEE-style Page Footer ("1 / 5") */}
              <div className="mclm-a4-page-footer" style={{ height: `${FOOTER_H}px` }}>
                <span className="truncate text-[7pt] text-slate-400">
                  {footerLabel || ''}
                </span>
                <span className="font-serif text-[8.5pt] text-slate-700">
                  {pIdx + 1} / {pages.length}
                </span>
                <span className="text-[7pt] text-slate-400 text-right">
                  {!page.isFirst ? '' : 'Project McLM'}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
