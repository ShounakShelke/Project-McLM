import katex from 'katex';
import type { AuthorBlock } from '../types';

export type { AuthorBlock };

export interface OutlineHeading {
  id: string;
  level: number;
  title: string;
  line: number;
}

export interface LintWarning {
  line?: number;
  severity: 'warning' | 'error';
  message: string;
}

export interface CompileResult {
  html: string;
  title: string;
  author: string;
  authors: AuthorBlock[];
  abstractText: string;
  keywords: string;
  outline: OutlineHeading[];
  warnings: LintWarning[];
  citationCount: number;
  wordCount: number;
  hasExplicitPageBreaks: boolean;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function slugify(text: string, idx: number): string {
  return `sec-${idx}-${text.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}`;
}

function toRoman(num: number): string {
  const map: Array<[number, string]> = [
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = Math.max(1, num);
  let out = '';
  for (const [val, sym] of map) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

function renderKatex(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return `<code>${escapeHtml(expr)}</code>`;
  }
}

function unescapeTexText(s: string): string {
  return s
    .replace(/\\(?:tiny|scriptsize|footnotesize|small|normalsize|large|Large)\b/g, '')
    .replace(/\\q?quad\b/g, ' ')
    .replace(/\$\\cdot\$/g, '·')
    .replace(/\\cdot/g, '·')
    .replace(/\\textbf\{([^{}]*)\}/g, '$1')
    .replace(/\\textit\{([^{}]*)\}/g, '$1')
    .replace(/\\emph\{([^{}]*)\}/g, '$1')
    .replace(/\\texttt\{([^{}]*)\}/g, '$1')
    .replace(/\\textsc\{([^{}]*)\}/g, '$1')
    .replace(/\\&/g, '&')
    .replace(/\\%/g, '%')
    .replace(/\\_/g, '_')
    .replace(/\\#/g, '#')
    .replace(/\\\$/g, '$')
    .replace(/\\[,;:!]/g, ' ')
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    .replace(/\\\s+/g, ' ')
    .replace(/~/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Match a balanced `{...}` group starting at `startIdx` (pointing at `{`). */
function readBalancedBraces(src: string, startIdx: number): { content: string; end: number } | null {
  if (src[startIdx] !== '{') return null;
  let depth = 0;
  for (let i = startIdx; i < src.length; i++) {
    const ch = src[i];
    if (ch === '\\') {
      i++;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return { content: src.slice(startIdx + 1, i), end: i + 1 };
      }
    }
  }
  return null;
}

/** Remove `\command{...}` with arbitrarily nested braces. */
function stripCommandWithBalancedArg(src: string, cmdName: string): string {
  let out = src;
  const token = `\\${cmdName}`;
  let idx = out.indexOf(token);
  while (idx >= 0) {
    let cursor = idx + token.length;
    // Skip optional whitespace & [...] option
    while (cursor < out.length && /\s/.test(out[cursor])) cursor++;
    if (out[cursor] === '[') {
      const closeOpt = out.indexOf(']', cursor);
      if (closeOpt >= 0) cursor = closeOpt + 1;
    }
    while (cursor < out.length && /\s/.test(out[cursor])) cursor++;
    if (out[cursor] === '{') {
      const grp = readBalancedBraces(out, cursor);
      if (grp) {
        out = out.slice(0, idx) + out.slice(grp.end);
        idx = out.indexOf(token, idx);
        continue;
      }
    }
    idx = out.indexOf(token, idx + token.length);
  }
  return out;
}

/** Extract the content of `\command{...}` with balanced braces. */
function extractCommandArg(src: string, cmdName: string): string | null {
  const token = `\\${cmdName}`;
  let searchFrom = 0;
  while (searchFrom < src.length) {
    const idx = src.indexOf(token, searchFrom);
    if (idx < 0) return null;
    const nextChar = src[idx + token.length];
    if (nextChar && /[a-zA-Z]/.test(nextChar)) {
      searchFrom = idx + token.length;
      continue;
    }
    let cursor = idx + token.length;
    while (cursor < src.length && /\s/.test(src[cursor])) cursor++;
    if (outIsBrace(src[cursor])) {
      const grp = readBalancedBraces(src, cursor);
      if (grp) return grp.content;
    }
    searchFrom = idx + token.length;
  }
  return null;
}

function outIsBrace(ch: string | undefined): boolean {
  return ch === '{';
}

/** Strip `\def\Name{...}` blocks with balanced braces. */
function stripDefBlocks(src: string): string {
  let out = src;
  let idx = out.indexOf('\\def\\');
  while (idx >= 0) {
    let cursor = idx + 5;
    while (cursor < out.length && /[a-zA-Z]/.test(out[cursor])) cursor++;
    while (cursor < out.length && /\s/.test(out[cursor])) cursor++;
    if (out[cursor] === '{') {
      const grp = readBalancedBraces(out, cursor);
      if (grp) {
        out = out.slice(0, idx) + out.slice(grp.end);
        idx = out.indexOf('\\def\\', idx);
        continue;
      }
    }
    idx = out.indexOf('\\def\\', cursor);
  }
  return out;
}

/** Parse IEEE `\IEEEauthorblockN` / `\IEEEauthorblockA` blocks separated by `\and`. */
function parseAuthorBlocks(rawAuthor: string): AuthorBlock[] {
  if (!rawAuthor.trim()) return [];
  if (rawAuthor.includes('\\IEEEauthorblockN') || rawAuthor.includes('\\and')) {
    const parts = rawAuthor.split(/\\and\b/);
    const blocks: AuthorBlock[] = [];
    for (const part of parts) {
      const nameArg = extractCommandArg(part, 'IEEEauthorblockN');
      const affArg = extractCommandArg(part, 'IEEEauthorblockA');
      if (nameArg) {
        const cleanName = unescapeTexText(nameArg.replace(/\s+/g, ' '));
        const rawLines = (affArg || '')
          .split(/\\\\/)
          .map((l) => l.trim())
          .filter(Boolean);
        let email: string | undefined;
        const lines: string[] = [];
        for (const l of rawLines) {
          const plain = unescapeTexText(l);
          if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(plain)) {
            email = plain;
          } else {
            // Preserve italic marker if wrapped in \textit
            const isItalic = /^\\textit\{[\s\S]*\}$/.test(l);
            lines.push(isItalic ? `*${plain}*` : plain);
          }
        }
        blocks.push({ name: cleanName, lines, email });
      } else {
        const fallbackLines = part
          .split(/\\\\/)
          .map((l) => unescapeTexText(l))
          .filter(Boolean);
        if (fallbackLines.length > 0) {
          blocks.push({ name: fallbackLines[0], lines: fallbackLines.slice(1) });
        }
      }
    }
    return blocks;
  }

  const lines = rawAuthor
    .split(/\\\\/)
    .map((l) => unescapeTexText(l))
    .filter(Boolean);
  if (lines.length === 0) return [];
  return [{ name: lines[0], lines: lines.slice(1) }];
}

export function parseBibKeys(
  bibtex: string
): Map<string, { num: number; title: string; author: string; year: string }> {
  const map = new Map<string, { num: number; title: string; author: string; year: string }>();
  const entryRe = /@\w+\s*\{\s*([^,\s]+)\s*,([\s\S]*?)\r?\n?\}/g;
  let match: RegExpExecArray | null;
  let num = 1;
  while ((match = entryRe.exec(bibtex || '')) !== null) {
    const key = match[1].trim();
    const body = match[2];
    const title = body.match(/title\s*=\s*\{([^}]+)\}/i)?.[1] || key;
    const author = body.match(/author\s*=\s*\{([^}]+)\}/i)?.[1] || 'Author';
    const year = body.match(/year\s*=\s*\{([^}]+)\}/i)?.[1] || '';
    if (!map.has(key)) {
      map.set(key, { num: num++, title, author, year });
    }
  }
  return map;
}

export function extractOutline(
  source: string,
  language: 'latex' | 'markdown' | 'bibtex'
): OutlineHeading[] {
  const lines = source.split('\n');
  const out: OutlineHeading[] = [];
  let idx = 0;

  if (language === 'latex') {
    const re = /\\(section|subsection|subsubsection)\*?\s*\{/;
    lines.forEach((line, i) => {
      const m = line.match(re);
      if (m && m.index !== undefined) {
        const grp = readBalancedBraces(line, m.index + m[0].length - 1);
        if (grp) {
          const level = m[1] === 'section' ? 1 : m[1] === 'subsection' ? 2 : 3;
          out.push({ id: slugify(grp.content, idx++), level, title: unescapeTexText(grp.content), line: i + 1 });
        }
      }
    });
  } else if (language === 'markdown') {
    lines.forEach((line, i) => {
      const m = line.match(/^(#{1,3})\s+(.+)/);
      if (m) {
        out.push({ id: slugify(m[2], idx++), level: m[1].length, title: m[2].trim(), line: i + 1 });
      }
    });
  }
  return out;
}

/** Parse column alignment & vertical rule positions from a tabular spec like `@{ }lc|lc@{}` */
function parseTabularSpec(spec: string): { aligns: string[]; vbarsAfter: boolean[]; vbarBeforeFirst: boolean } {
  const cleaned = spec.replace(/@\{[^}]*\}/g, '');
  const aligns: string[] = [];
  const vbarsAfter: boolean[] = [];
  let vbarBeforeFirst = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === '|') {
      if (aligns.length === 0) vbarBeforeFirst = true;
      else vbarsAfter[aligns.length - 1] = true;
    } else if (/[lcrp]/.test(ch)) {
      aligns.push(ch === 'r' ? 'right' : ch === 'c' ? 'center' : 'left');
      vbarsAfter.push(false);
    }
  }
  return { aligns, vbarsAfter, vbarBeforeFirst };
}

interface RefContext {
  bibMap: Map<string, { num: number; title: string; author: string; year: string }>;
  labelMap: Map<string, string>;
  warnings: LintWarning[];
  seenCites: Set<string>;
}

function inlineLatex(text: string, ctx: RefContext): string {
  const { bibMap, labelMap, warnings, seenCites } = ctx;

  // Strip stray \label{...} inside inline runs
  let work = text.replace(/\\label\{[^}]*\}/g, '');

  // Replace inline math first using safe placeholders so escapeHtml won't corrupt LaTeX operators
  const mathTokens: string[] = [];
  work = work.replace(/\$([^$\n]+)\$/g, (_, expr) => {
    mathTokens.push(renderKatex(expr, false));
    return `__MATH_${mathTokens.length - 1}__`;
  });

  // Preserve cite numbers across \cite{a,b}
  const citeTokens: string[] = [];
  work = work.replace(/\\cite[tp]?\{([^}]+)\}/g, (_, keysRaw) => {
    const keys = String(keysRaw)
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    const nums = keys.map((k) => {
      const alreadySeen = seenCites.has(k);
      seenCites.add(k);
      const entry = bibMap.get(k);
      if (!entry) {
        if (!alreadySeen) {
          warnings.push({ severity: 'warning', message: `Undefined citation key: \\cite{${k}}` });
        }
        return `<span class="tex-cite-missing">[?${escapeHtml(k)}]</span>`;
      }
      return `<a href="#bib-${escapeHtml(k)}" class="tex-cite-link">[${entry.num}]</a>`;
    });
    citeTokens.push(nums.join(', '));
    return `__CITE_${citeTokens.length - 1}__`;
  });

  // Resolve \ref{...} & \eqref{...}
  work = work.replace(/\\eqref\{([^}]+)\}/g, (_, key) => {
    const val = labelMap.get(key.trim());
    return val ? `(${val})` : `(?)`;
  });
  work = work.replace(/\\ref\{([^}]+)\}/g, (_, key) => {
    const val = labelMap.get(key.trim());
    return val || '?';
  });

  let out = escapeHtml(work);

  // Typography & escaped chars
  out = out.replace(/---/g, '—').replace(/--/g, '–');
  out = out
    .replace(/\\&amp;/g, '&amp;')
    .replace(/\\&/g, '&amp;')
    .replace(/\\%/g, '%')
    .replace(/\\_/g, '_')
    .replace(/\\#/g, '#')
    .replace(/\\\$/g, '$');
  out = out.replace(/\\[,;:!]/g, ' ');
  out = out.replace(/~/g, '&nbsp;');
  out = out.replace(/\\ /g, ' ');
  out = out.replace(/\\\\/g, '<br/>');

  // Formatting macros (nested passes)
  for (let pass = 0; pass < 3; pass++) {
    out = out.replace(/\\textbf\{([^{}]*)\}/g, '<strong>$1</strong>');
    out = out.replace(/\\textit\{([^{}]*)\}/g, '<em>$1</em>');
    out = out.replace(/\\emph\{([^{}]*)\}/g, '<em>$1</em>');
    out = out.replace(/\\textsc\{([^{}]*)\}/g, '<span class="tex-smallcaps">$1</span>');
    out = out.replace(/\\textrm\{([^{}]*)\}/g, '$1');
    out = out.replace(/\\textsf\{([^{}]*)\}/g, '$1');
    out = out.replace(/\\text\{([^{}]*)\}/g, '$1');
    out = out.replace(/\\texttt\{([^{}]*)\}/g, '<code class="mclm-tex-code">$1</code>');
    out = out.replace(/\\operatorname\{([^{}]*)\}/g, '<span class="italic">$1</span>');
    out = out.replace(/\\mathrm\{([^{}]*)\}/g, '$1');
  }
  out = out.replace(
    /\\href\{([^}]*)\}\{([^}]*)\}/g,
    '<a href="$1" target="_blank" rel="noreferrer" class="text-blue-700 underline">$2</a>'
  );
  out = out.replace(
    /\\url\{([^}]*)\}/g,
    '<a href="$1" target="_blank" rel="noreferrer" class="text-blue-700 underline break-all">$1</a>'
  );

  // Restore citations & rendered KaTeX math
  out = out.replace(/__CITE_(\d+)__/g, (_, i) => citeTokens[Number(i)] || '');
  out = out.replace(/__MATH_(\d+)__/g, (_, i) => mathTokens[Number(i)] || '');

  return out;
}

export function compileLatexToHtml(texSource: string, bibtex = ''): CompileResult {
  const warnings: LintWarning[] = [];
  const outline: OutlineHeading[] = [];
  const seenCites = new Set<string>();
  const bibMap = parseBibKeys(bibtex);
  const labelMap = new Map<string, string>();

  // Lint: braces balance (ignore escaped \{ \})
  const unesc = texSource.replace(/\\[{}]/g, '');
  const openBraces = (unesc.match(/\{/g) || []).length;
  const closeBraces = (unesc.match(/\}/g) || []).length;
  if (openBraces !== closeBraces) {
    warnings.push({
      severity: 'error',
      message: `Unbalanced braces: ${openBraces} "{" vs ${closeBraces} "}"`,
    });
  }

  // Lint: begin/end balance
  const begins = Array.from(texSource.matchAll(/\\begin\{([^}]+)\}/g)).map((m) => m[1]);
  const ends = Array.from(texSource.matchAll(/\\end\{([^}]+)\}/g)).map((m) => m[1]);
  if (begins.length !== ends.length) {
    warnings.push({
      severity: 'warning',
      message: `Mismatched environments: ${begins.length} \\begin vs ${ends.length} \\end`,
    });
  }

  // Extract metadata before stripping preamble
  const rawTitle = extractCommandArg(texSource, 'title') || 'Untitled Research Paper';
  const title = unescapeTexText(rawTitle.replace(/\s+/g, ' '));
  const rawAuthor = extractCommandArg(texSource, 'author') || '';
  const authors = parseAuthorBlocks(rawAuthor);
  const author =
    authors.length > 0 ? authors.map((a) => a.name).join(', ') : 'Shounak Shelke';

  const abstractRaw =
    texSource.match(/\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/)?.[1]?.trim() || '';
  const keywordsRaw =
    texSource.match(/\\begin\{IEEEkeywords\}([\s\S]*?)\\end\{IEEEkeywords\}/)?.[1]?.trim() || '';

  // Isolate document body & strip preamble commands cleanly
  const beginIdx = texSource.search(/\\begin\{document\}/);
  let docBody = beginIdx >= 0 ? texSource.slice(beginIdx) : texSource;
  docBody = stripDefBlocks(docBody);
  docBody = stripCommandWithBalancedArg(docBody, 'title');
  docBody = stripCommandWithBalancedArg(docBody, 'author');
  docBody = stripCommandWithBalancedArg(docBody, 'date');
  docBody = docBody
    .replace(/\\begin\{document\}/g, '')
    .replace(/\\end\{document\}[\s\S]*$/g, '')
    .replace(/\\documentclass(?:\[[^\]]*\])?\{[^}]*\}/g, '')
    .replace(/\\usepackage(?:\[[^\]]*\])?\{[^}]*\}/g, '')
    .replace(/\\IEEEoverridecommandlockouts/g, '')
    .replace(/\\maketitle/g, '')
    .replace(/\\begin\{abstract\}[\s\S]*?\\end\{abstract\}/g, '')
    .replace(/\\begin\{IEEEkeywords\}[\s\S]*?\\end\{IEEEkeywords\}/g, '')
    .replace(/\\bibliographystyle\{[^}]+\}/g, '')
    .replace(/\\bibliography\{[^}]+\}/g, '')
    .replace(/\\centering/g, '')
    .replace(/\\(?:tiny|scriptsize|footnotesize|small|normalsize|large|Large)\b/g, '')
    .replace(/(?<!\\)%.*$/gm, '');

  const hasExplicitPageBreaks = /\\(?:newpage|pagebreak|clearpage|cleardoublepage)\b/.test(docBody);

  // Convert explicit LaTeX page breaks into unique block markers
  docBody = docBody.replace(
    /\\(?:newpage|pagebreak|clearpage|cleardoublepage)\b/g,
    '\n\n__PAGEBREAK__\n\n'
  );

  // Pre-index labels for tables, figures, equations so forward & backward \ref work!
  let preEqCount = 0;
  docBody.replace(/\\begin\{equation\*?\}([\s\S]*?)\\end\{equation\*?\}/g, (m, inner) => {
    preEqCount++;
    const lbl = inner.match(/\\label\{([^}]+)\}/)?.[1]?.trim();
    if (lbl) labelMap.set(lbl, String(preEqCount));
    return m;
  });
  let preFigCount = 0;
  docBody.replace(/\\begin\{figure\*?\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{figure\*?\}/g, (m, inner) => {
    preFigCount++;
    const lbl = inner.match(/\\label\{([^}]+)\}/)?.[1]?.trim();
    if (lbl) labelMap.set(lbl, String(preFigCount));
    return m;
  });
  let preTblCount = 0;
  docBody.replace(/\\begin\{table\*?\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{table\*?\}/g, (m, inner) => {
    preTblCount++;
    const lbl = inner.match(/\\label\{([^}]+)\}/)?.[1]?.trim();
    if (lbl) labelMap.set(lbl, toRoman(preTblCount));
    return m;
  });

  const ctx: RefContext = { bibMap, labelMap, warnings, seenCites };

  // Extract display equations FIRST (including ones nested inside \begin{enumerate}!)
  const eqs: string[] = [];
  docBody = docBody.replace(/\\begin\{equation\*?\}([\s\S]*?)\\end\{equation\*?\}/g, (_, eq) => {
    const cleanEq = eq.replace(/\\label\{[^}]*\}/g, '').trim();
    const isStarred = false;
    eqs.push(
      `<div class="tex-equation">${renderKatex(cleanEq, true)}${
        isStarred ? '' : `<span class="tex-eq-num">(${eqs.length + 1})</span>`
      }</div>`
    );
    return `\n\n__EQ_${eqs.length - 1}__\n\n`;
  });
  docBody = docBody.replace(/\$\$([\s\S]*?)\$\$/g, (_, eq) => {
    eqs.push(`<div class="tex-equation">${renderKatex(eq, true)}</div>`);
    return `\n\n__EQ_${eqs.length - 1}__\n\n`;
  });

  // Extract figures
  const figs: string[] = [];
  docBody = docBody.replace(
    /\\begin\{(figure\*?)\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{\1\}/g,
    (_, envName, inner) => {
      const figNum = figs.length + 1;
      const isWide = envName === 'figure*';
      const imgMatch = inner.match(/\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/);
      const imgPath = imgMatch?.[1]?.trim() || 'figure.png';
      const isDataUrl = imgPath.startsWith('data:image/') || /^https?:\/\//i.test(imgPath);
      const captionRaw = extractCommandArg(inner, 'caption') || '';
      const figLabel = inner.match(/\\label\{([^}]+)\}/)?.[1]?.trim() || `fig-${figNum}`;

      const visual = isDataUrl
        ? `<img src="${escapeHtml(imgPath)}" alt="${escapeHtml(unescapeTexText(captionRaw))}" class="tex-figure-img" />`
        : `<div class="tex-figure-placeholder">
            <div class="tex-figure-placeholder-icon">FIG ${figNum}</div>
            <div class="tex-figure-placeholder-path">${escapeHtml(imgPath)}</div>
            <div class="tex-figure-placeholder-sub">Asset path referenced in LaTeX source</div>
          </div>`;

      figs.push(
        `<figure id="${escapeHtml(figLabel)}" class="tex-figure-wrap${isWide ? ' tex-span-all' : ''}">
          ${visual}
          ${
            captionRaw
              ? `<figcaption class="tex-fig-caption"><strong>Fig. ${figNum}.</strong> ${inlineLatex(
                  captionRaw,
                  ctx
                )}</figcaption>`
              : ''
          }
        </figure>`
      );
      return `\n\n__FIG_${figs.length - 1}__\n\n`;
    }
  );

  // Extract tables (IEEE-authentic caption ABOVE table, Roman numeral, vertical rule support)
  const tables: string[] = [];
  docBody = docBody.replace(
    /\\begin\{(table\*?)\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{\1\}/g,
    (_, envName, inner) => {
      const tblNum = tables.length + 1;
      const isWide = envName === 'table*';
      const captionRaw = extractCommandArg(inner, 'caption') || '';
      const tblLabel = inner.match(/\\label\{([^}]+)\}/)?.[1]?.trim() || `tab-${tblNum}`;

      const tabMatch = inner.match(
        /\\begin\{tabular\}(?:\[[^\]]*\])?\{((?:[^{}]|\{[^{}]*\})*)\}([\s\S]*?)\\end\{tabular\}/
      );
      const spec = tabMatch?.[1] || '';
      const tabular = tabMatch?.[2] || '';
      const { aligns, vbarsAfter, vbarBeforeFirst } = parseTabularSpec(spec);

      // Parse rows & keep track of \midrule separators cleanly
      const rawTokens = tabular.split(/(\\\\)/);
      const rows: Array<{ cells: string[]; ruleAfter: boolean }> = [];
      let pendingRule = false;
      for (let i = 0; i < rawTokens.length; i++) {
        const tok = rawTokens[i];
        if (tok === '\\\\') continue;
        const hasMidrule = /\\midrule|\\hline/.test(tok);
        const cleanRow = tok
          .replace(/\\toprule|\\midrule|\\bottomrule|\\hline|\\cmidrule(?:\([^)]*\))?\{[^}]*\}/g, '')
          .trim();
        if (!cleanRow) {
          if (hasMidrule && rows.length > 0) rows[rows.length - 1].ruleAfter = true;
          continue;
        }
        if (hasMidrule && rows.length > 0) {
          rows[rows.length - 1].ruleAfter = true;
        }
        pendingRule = false;
        const cells = cleanRow
          .split(/(?<!\\)&/)
          .map((c: string) => inlineLatex(c.trim(), ctx));
        rows.push({ cells, ruleAfter: pendingRule });
      }

      let tbl = `<div id="${escapeHtml(tblLabel)}" class="tex-table-wrap${
        isWide ? ' tex-span-all' : ''
      }">`;
      if (captionRaw) {
        tbl += `<div class="tex-table-caption"><div class="tex-table-num">TABLE ${toRoman(
          tblNum
        )}</div><div class="tex-table-title">${inlineLatex(captionRaw, ctx)}</div></div>`;
      }
      tbl += '<table class="tex-table">';
      rows.forEach((row, rIdx) => {
        const tag = rIdx === 0 ? 'th' : 'td';
        const trClass = row.ruleAfter ? ' class="tex-row-midrule"' : '';
        tbl += `<tr${trClass}>${row.cells
          .map((c, cIdx) => {
            const align = aligns[cIdx] || (cIdx === 0 ? 'left' : 'center');
            const borders = [
              vbarBeforeFirst && cIdx === 0 ? 'border-left:1px solid #cbd5e1;' : '',
              vbarsAfter[cIdx] ? 'border-right:1px solid #cbd5e1;' : '',
            ].join('');
            return `<${tag} style="text-align:${align};${borders}">${c}</${tag}>`;
          })
          .join('')}</tr>`;
      });
      tbl += '</table></div>';
      tables.push(tbl);
      return `\n\n__TABLE_${tables.length - 1}__\n\n`;
    }
  );

  // Ensure list environments ALWAYS break cleanly into standalone blocks and collapse blank lines inside them
  docBody = docBody.replace(
    /\\begin\{(itemize|enumerate)\}([\s\S]*?)\\end\{\1\}/g,
    (_, env, inner) => {
      const compactInner = inner.replace(/\n{2,}/g, '\n');
      return `\n\n\\begin{${env}}\n${compactInner.trim()}\n\\end{${env}}\n\n`;
    }
  );

  // Restore helper for inline equation tokens inside list items
  const restoreEqs = (htmlStr: string) =>
    htmlStr.replace(/__EQ_(\d+)__/g, (_, i) => eqs[Number(i)] || '');

  // Process blocks
  const htmlParts: string[] = [];
  let secIdx = 0;
  const blocks = docBody.split(/\n{2,}/);
  for (const rawBlock of blocks) {
    const b = rawBlock.trim();
    if (!b) continue;

    if (b === '__PAGEBREAK__') {
      htmlParts.push('<div class="tex-pagebreak" data-pagebreak="true"></div>');
      continue;
    }

    const tblMatch = b.match(/^__TABLE_(\d+)__$/);
    if (tblMatch) {
      htmlParts.push(tables[Number(tblMatch[1])]);
      continue;
    }
    const figMatch = b.match(/^__FIG_(\d+)__$/);
    if (figMatch) {
      htmlParts.push(figs[Number(figMatch[1])]);
      continue;
    }
    const eqMatch = b.match(/^__EQ_(\d+)__$/);
    if (eqMatch) {
      htmlParts.push(eqs[Number(eqMatch[1])]);
      continue;
    }

    // Handle \begin{enumerate} / \begin{itemize} (may span multiple blocks if equations nested!)
    if (b.startsWith('\\begin{itemize}') || b.startsWith('\\begin{enumerate}')) {
      const ordered = b.startsWith('\\begin{enumerate}');
      const innerList = b.replace(/\\begin\{(itemize|enumerate)\}|\\end\{(itemize|enumerate)\}/g, '');
      const items = innerList
        .split(/\\item\b/)
        .map((it) => it.trim())
        .filter(Boolean);
      const tag = ordered ? 'ol' : 'ul';
      htmlParts.push(
        `<${tag} class="tex-list${ordered ? ' tex-enum' : ''}">${items
          .map((it) => {
            // Split out any embedded __EQ_n__ placeholders cleanly
            const segments = it
              .split(/(__EQ_\d+__)/)
              .map((seg) => seg.trim())
              .filter(Boolean);
            const rendered = segments
              .map((seg) =>
                /^__EQ_\d+__$/.test(seg) ? restoreEqs(seg) : inlineLatex(seg, ctx)
              )
              .join(' ');
            return `<li>${rendered}</li>`;
          })
          .join('')}</${tag}>`
      );
      continue;
    }

    const secTokenMatch = b.match(/^\\(section|subsection|subsubsection)\*?\s*\{/);
    if (secTokenMatch) {
      const cmdLen = secTokenMatch[0].length - 1;
      const grp = readBalancedBraces(b, cmdLen);
      if (grp) {
        const level = secTokenMatch[1] === 'section' ? 1 : secTokenMatch[1] === 'subsection' ? 2 : 3;
        const heading = unescapeTexText(grp.content);
        const rest = b.slice(grp.end).trim();
        const id = slugify(heading, secIdx++);
        outline.push({ id, level, title: heading, line: 0 });
        const tag = level === 1 ? 'h2' : level === 2 ? 'h3' : 'h4';
        htmlParts.push(`<${tag} id="${id}" class="tex-h${level}">${escapeHtml(heading)}</${tag}>`);
        if (rest) {
          htmlParts.push(`<p class="tex-p">${restoreEqs(inlineLatex(rest, ctx))}</p>`);
        }
        continue;
      }
    }

    // Handle blocks that end a list without opening it (defensive)
    if (b === '\\end{enumerate}' || b === '\\end{itemize}') continue;

    // Handle standalone text containing inline placeholders
    const cleanP = b.replace(/\\end\{(enumerate|itemize)\}/g, '').trim();
    if (!cleanP) continue;
    htmlParts.push(`<p class="tex-p">${restoreEqs(inlineLatex(cleanP, ctx))}</p>`);
  }

  // Append formatted References from BibTeX
  if (bibMap.size > 0) {
    htmlParts.push('<h2 class="tex-h1 tex-unnumbered" id="sec-references">References</h2><ol class="tex-refs">');
    for (const [key, entry] of bibMap.entries()) {
      htmlParts.push(
        `<li id="bib-${escapeHtml(key)}">[${entry.num}] ${escapeHtml(entry.author)}, &ldquo;${escapeHtml(
          entry.title
        )},&rdquo; ${escapeHtml(entry.year)}.</li>`
      );
    }
    htmlParts.push('</ol>');
  }

  const wordCount = texSource
    .replace(/\\[a-zA-Z]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;

  return {
    html: htmlParts.join('\n'),
    title,
    author,
    authors,
    abstractText: abstractRaw ? inlineLatex(abstractRaw, ctx) : '',
    keywords: keywordsRaw ? unescapeTexText(keywordsRaw.replace(/\s+/g, ' ')) : '',
    outline,
    warnings,
    citationCount: seenCites.size,
    wordCount,
    hasExplicitPageBreaks,
  };
}

export function compileMarkdownToAcademicHtml(mdSource: string): CompileResult {
  const outline = extractOutline(mdSource, 'markdown');
  const lines = mdSource.split('\n');
  const html: string[] = [];
  let title = 'Research Document';
  let inTable = false;
  let tableRows: string[] = [];
  let secIdx = 0;
  let hasExplicitPageBreaks = false;

  const fmtInline = (s: string) => {
    let r = escapeHtml(s);
    r = r.replace(/\$\$([^$]+)\$\$/g, (_, e) => renderKatex(e, true));
    r = r.replace(/\$([^$\n]+)\$/g, (_, e) => renderKatex(e, false));
    r = r.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    r = r.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    r = r.replace(/`([^`]+)`/g, '<code class="mclm-tex-code">$1</code>');
    r = r.replace(
      /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,
      '<a href="$2" target="_blank" rel="noreferrer" class="text-blue-700 underline">$1</a>'
    );
    return r;
  };

  const flushTable = () => {
    if (!tableRows.length) return;
    html.push('<div class="tex-table-wrap"><table class="tex-table">');
    tableRows.forEach((row, idx) => {
      if (row.replace(/[\s|:-]/g, '') === '') return;
      const cells = row
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => fmtInline(c.trim()));
      const tag = idx === 0 ? 'th' : 'td';
      html.push(`<tr>${cells.map((c) => `<${tag}>${c}</${tag}>`).join('')}</tr>`);
    });
    html.push('</table></div>');
    tableRows = [];
    inTable = false;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const trimmed = line.trim();

    if (
      /^<!--\s*pagebreak\s*-->$/i.test(trimmed) ||
      /^\\(?:newpage|pagebreak|clearpage)$/.test(trimmed)
    ) {
      if (inTable) flushTable();
      hasExplicitPageBreaks = true;
      html.push('<div class="tex-pagebreak" data-pagebreak="true"></div>');
      continue;
    }

    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      inTable = true;
      tableRows.push(trimmed);
      continue;
    } else if (inTable) {
      flushTable();
    }

    if (!trimmed || trimmed === '---') continue;
    const h = line.match(/^(#{1,3})\s+(.+)/);
    if (h) {
      const level = h[1].length;
      const text = h[2].trim();
      if (level === 1 && title === 'Research Document') title = text;
      const id = slugify(text, secIdx++);
      const tag = level === 1 ? 'h2' : level === 2 ? 'h3' : 'h4';
      html.push(`<${tag} id="${id}" class="tex-h${level}">${fmtInline(text)}</${tag}>`);
      continue;
    }
    if (line.match(/^\s*[-*]\s+/)) {
      html.push(`<div class="tex-li">• ${fmtInline(line.replace(/^\s*[-*]\s+/, ''))}</div>`);
      continue;
    }
    if (line.match(/^\s*\d+\.\s+/)) {
      html.push(`<div class="tex-li">${fmtInline(trimmed)}</div>`);
      continue;
    }
    html.push(`<p class="tex-p">${fmtInline(line)}</p>`);
  }
  if (inTable) flushTable();

  return {
    html: html.join('\n'),
    title,
    author: 'Shounak Shelke',
    authors: [],
    abstractText: '',
    keywords: '',
    outline,
    warnings: [],
    citationCount: 0,
    wordCount: mdSource.split(/\s+/).filter(Boolean).length,
    hasExplicitPageBreaks,
  };
}
