/**
 * Clean Markdown -> HTML renderer for Project McLM v3.1 Document Suite.
 * Supports headings, paragraphs, bold, italic, underline, strikethrough,
 * inline code, fenced code blocks, links, blockquotes, lists, tables,
 * horizontal rules, and page-break markers.
 */

import { isCompactViewport, isLikelyBinaryContent, isMobileWebView } from './webviewCompat';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderInline(raw: string): string {
  let out = escapeHtml(raw);
  // Inline code first
  out = out.replace(/`([^`]+)`/g, '<code class="mclm-inline-code">$1</code>');
  // Links [text](url)
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noreferrer" class="mclm-md-link">$1</a>'
  );
  // Bold + italic
  out = out.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
  // Bold
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  // Italic
  out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  out = out.replace(/(^|\s)_([^_\n]+)_(?=\s|$|[.,;:!?])/g, '$1<em>$2</em>');
  // Strikethrough
  out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  return out;
}

export interface RenderedMarkdownResult {
  html: string;
  headings: Array<{ level: number; text: string; id: string }>;
  wordCount: number;
}

export function renderMarkdownToHtml(markdown: string): RenderedMarkdownResult {
  const rawInput = markdown || '';
  if (isLikelyBinaryContent(rawInput)) {
    return {
      html: '<p class="mclm-md-p">This file contains binary data (for example a compressed <code>.docm</code> / <code>.docx</code> archive) that cannot be displayed as plain text. Download the original file to view it safely.</p>',
      headings: [],
      wordCount: 0,
    };
  }

  const maxChars = isCompactViewport() || isMobileWebView() ? 250_000 : 1_200_000;
  const truncated = rawInput.length > maxChars;
  const src = (truncated ? rawInput.slice(0, maxChars) : rawInput).replace(/\r\n/g, '\n');
  const lines = src.split('\n');
  const blocks: string[] = [];
  const headings: Array<{ level: number; text: string; id: string }> = [];

  let i = 0;
  let inCode = false;
  let codeLang = '';
  let codeBuf: string[] = [];

  const flushCode = () => {
    const langAttr = codeLang ? ` data-lang="${escapeHtml(codeLang)}"` : '';
    const langBadge = codeLang
      ? `<div class="mclm-code-lang">${escapeHtml(codeLang)}</div>`
      : '';
    blocks.push(
      `<div class="mclm-code-wrap">${langBadge}<pre class="mclm-code-block"><code${langAttr}>${escapeHtml(
        codeBuf.join('\n')
      )}</code></pre></div>`
    );
    codeBuf = [];
    codeLang = '';
  };

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      if (inCode) {
        flushCode();
        inCode = false;
      } else {
        inCode = true;
        codeLang = trimmed.slice(3).trim();
      }
      i++;
      continue;
    }

    if (inCode) {
      codeBuf.push(rawLine);
      i++;
      continue;
    }

    if (!trimmed) {
      i++;
      continue;
    }

    // Explicit page break
    if (/^<!--\s*pagebreak\s*-->$/i.test(trimmed) || trimmed === '===PAGE===') {
      blocks.push('<div class="mclm-page-break"><span>Page Break</span></div>');
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(---|\*\*\*|___)$/.test(trimmed)) {
      blocks.push('<hr class="mclm-md-hr" />');
      i++;
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      const id = `sec-${headings.length}-${text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}`;
      headings.push({ level, text, id });
      blocks.push(`<h${level} id="${id}" class="mclm-md-h${level}">${renderInline(text)}</h${level}>`);
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(`<blockquote class="mclm-md-quote">${renderInline(quoteLines.join(' '))}</blockquote>`);
      continue;
    }

    // Markdown table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1].trim())
    ) {
      const splitRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const headers = splitRow(trimmed);
      i += 2; // skip separator row
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim()) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((row) => `<tr>${headers.map((_, idx) => `<td>${renderInline(row[idx] || '')}</td>`).join('')}</tr>`)
        .join('')}</tbody>`;
      blocks.push(`<div class="mclm-table-wrap"><table class="mclm-md-table">${thead}${tbody}</table></div>`);
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        const item = lines[i].trim().replace(/^[-*+]\s+/, '');
        if (/^\[x\]\s+/i.test(item)) {
          items.push(
            `<li class="mclm-task-item"><span class="mclm-task-box is-checked">✓</span><span>${renderInline(
              item.replace(/^\[x\]\s+/i, '')
            )}</span></li>`
          );
        } else if (/^\[\s\]\s+/.test(item)) {
          items.push(
            `<li class="mclm-task-item"><span class="mclm-task-box"></span><span>${renderInline(
              item.replace(/^\[\s\]\s+/, '')
            )}</span></li>`
          );
        } else {
          items.push(`<li>${renderInline(item)}</li>`);
        }
        i++;
      }
      blocks.push(`<ul class="mclm-md-ul">${items.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInline(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
        i++;
      }
      blocks.push(`<ol class="mclm-md-ol">${items.join('')}</ol>`);
      continue;
    }

    // Paragraph (collect consecutive non-empty plain lines)
    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('>') &&
      !lines[i].trim().startsWith('```') &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^(---|\*\*\*|___)$/.test(lines[i].trim())
    ) {
      pLines.push(lines[i].trim());
      i++;
    }
    blocks.push(`<p class="mclm-md-p">${renderInline(pLines.join(' '))}</p>`);
  }

  if (inCode && codeBuf.length > 0) flushCode();
  if (truncated) {
    blocks.push(
      '<p class="mclm-md-p"><em>Document preview truncated to keep this mobile view responsive. Export or download to inspect the full file.</em></p>'
    );
  }

  const wordCount = src
    .replace(/[#>*_`~|\-[\]()]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;

  return {
    html: blocks.join('\n'),
    headings,
    wordCount,
  };
}

export function stripHtmlToPlainText(html: string): string {
  return (html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
