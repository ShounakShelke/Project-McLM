import katex from 'katex';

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
  abstractText: string;
  outline: OutlineHeading[];
  warnings: LintWarning[];
  citationCount: number;
  wordCount: number;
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
    .replace(/\\&/g, '&')
    .replace(/\\%/g, '%')
    .replace(/\\_/g, '_')
    .replace(/\\#/g, '#')
    .replace(/\\\$/g, '$')
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    .replace(/\\\s+/g, ' ')
    .replace(/~/g, ' ')
    .trim();
}

export function parseBibKeys(bibtex: string): Map<string, { num: number; title: string; author: string; year: string }> {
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

export function extractOutline(source: string, language: 'latex' | 'markdown' | 'bibtex'): OutlineHeading[] {
  const lines = source.split('\n');
  const out: OutlineHeading[] = [];
  let idx = 0;

  if (language === 'latex') {
    const re = /\\(section|subsection|subsubsection)\*?\{([^}]+)\}/;
    lines.forEach((line, i) => {
      const m = line.match(re);
      if (m) {
        const level = m[1] === 'section' ? 1 : m[1] === 'subsection' ? 2 : 3;
        out.push({ id: slugify(m[2], idx++), level, title: unescapeTexText(m[2]), line: i + 1 });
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

function inlineLatex(text: string, bibMap: Map<string, { num: number; title: string; author: string; year: string }>, warnings: LintWarning[], seenCites: Set<string>): string {
  // Replace inline math first using safe placeholders so escapeHtml won't corrupt LaTeX operators
  const mathTokens: string[] = [];
  let work = text.replace(/\$([^$\n]+)\$/g, (_, expr) => {
    mathTokens.push(renderKatex(expr, false));
    return `__MATH_${mathTokens.length - 1}__`;
  });

  let out = escapeHtml(work);

  // Typography & escaped chars
  out = out.replace(/---/g, '—').replace(/--/g, '–');
  out = out.replace(/\\&/g, '&amp;').replace(/\\%/g, '%').replace(/\\_/g, '_').replace(/\\#/g, '#').replace(/\\\$/g, '$');
  out = out.replace(/\\ /g, ' ');
  out = out.replace(/\\\\/g, '<br/>');

  // Basic formatting macros (handle nested runs cleanly)
  for (let pass = 0; pass < 2; pass++) {
    out = out.replace(/\\textbf\{([^{}]*)\}/g, '<strong>$1</strong>');
    out = out.replace(/\\textit\{([^{}]*)\}/g, '<em>$1</em>');
    out = out.replace(/\\emph\{([^{}]*)\}/g, '<em>$1</em>');
    out = out.replace(/\\texttt\{([^{}]*)\}/g, '<code class="mclm-tex-code">$1</code>');
    out = out.replace(/\\operatorname\{([^{}]*)\}/g, '<span class="italic">$1</span>');
  }
  out = out.replace(/\\href\{([^}]*)\}\{([^}]*)\}/g, '<a href="$1" target="_blank" rel="noreferrer" class="text-blue-700 underline">$2</a>');
  out = out.replace(/\\url\{([^}]*)\}/g, '<a href="$1" target="_blank" rel="noreferrer" class="text-blue-700 underline break-all">$1</a>');

  // Citations
  out = out.replace(/\\cite[tp]?\{([^}]+)\}/g, (_, keysRaw) => {
    const keys = String(keysRaw).split(',').map((k) => k.trim()).filter(Boolean);
    const nums = keys.map((k) => {
      const alreadySeen = seenCites.has(k);
      seenCites.add(k);
      const entry = bibMap.get(k);
      if (!entry) {
        if (!alreadySeen) {
          warnings.push({ severity: 'warning', message: `Undefined citation key: \\cite{${k}}` });
        }
        return `<span class="text-red-600 font-semibold">[?${escapeHtml(k)}]</span>`;
      }
      return `<a href="#bib-${escapeHtml(k)}" class="text-blue-800 hover:underline">[${entry.num}]</a>`;
    });
    return nums.join(', ');
  });

  // Restore rendered KaTeX math
  out = out.replace(/__MATH_(\d+)__/g, (_, i) => mathTokens[Number(i)] || '');

  return out;
}

export function compileLatexToHtml(texSource: string, bibtex = ''): CompileResult {
  const warnings: LintWarning[] = [];
  const outline: OutlineHeading[] = [];
  const seenCites = new Set<string>();
  const bibMap = parseBibKeys(bibtex);

  // Lint: braces balance
  const openBraces = (texSource.match(/\{/g) || []).length;
  const closeBraces = (texSource.match(/\}/g) || []).length;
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

  const titleRaw = texSource.match(/\\title\{([\s\S]*?)\}/)?.[1]?.replace(/\n/g, ' ').trim() || 'Untitled Research Paper';
  const title = unescapeTexText(titleRaw);
  const authorRaw =
    texSource
      .match(/\\author\{([\s\S]*?)\}/)?.[1]
      ?.replace(/\\\\/g, ' · ')
      .replace(/\s+/g, ' ')
      .trim() || 'Shounak Shelke';
  const author = unescapeTexText(authorRaw);
  const abstractRaw = texSource.match(/\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/)?.[1]?.trim() || '';

  // Always isolate document body AND strip any leftover preamble commands even if \end{document} is missing
  const beginIdx = texSource.search(/\\begin\{document\}/);
  let docBody = beginIdx >= 0 ? texSource.slice(beginIdx) : texSource;
  docBody = docBody
    .replace(/\\begin\{document\}/g, '')
    .replace(/\\end\{document\}[\s\S]*$/g, '')
    .replace(/\\documentclass(?:\[[^\]]*\])?\{[^}]*\}/g, '')
    .replace(/\\usepackage(?:\[[^\]]*\])?\{[^}]*\}/g, '')
    .replace(/\\title\{[\s\S]*?\}/g, '')
    .replace(/\\author\{[\s\S]*?\}/g, '')
    .replace(/\\date\{[\s\S]*?\}/g, '');

  let body = docBody
    .replace(/\\maketitle/g, '')
    .replace(/\\begin\{abstract\}[\s\S]*?\\end\{abstract\}/g, '')
    .replace(/\\bibliographystyle\{[^}]+\}/g, '')
    .replace(/\\bibliography\{[^}]+\}/g, '')
    .replace(/\\centering/g, '')
    .replace(/\\small/g, '')
    .replace(/%.*$/gm, '');

  const htmlParts: string[] = [];

  // Process tables first using placeholders
  const tables: string[] = [];
  body = body.replace(/\\begin\{table\*?\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{table\*?\}/g, (_, inner) => {
    const caption = inner.match(/\\caption\{([\s\S]*?)\}/)?.[1]?.trim() || '';
    const tabular = inner.match(/\\begin\{tabular\}\{[^}]+\}([\s\S]*?)\\end\{tabular\}/)?.[1] || '';
    const rows = tabular
      .replace(/\\toprule|\\midrule|\\bottomrule|\\hline/g, '')
      .split(/\\\\/)
      .map((r: string) => r.trim())
      .filter(Boolean);

    let tbl = '<div class="tex-table-wrap"><table class="tex-table">';
    rows.forEach((row: string, rIdx: number) => {
      const cells = row.split('&').map((c: string) => inlineLatex(c.trim(), bibMap, warnings, seenCites));
      const tag = rIdx === 0 ? 'th' : 'td';
      tbl += `<tr>${cells.map((c: string) => `<${tag}>${c}</${tag}>`).join('')}</tr>`;
    });
    tbl += '</table>';
    if (caption) {
      tbl += `<div class="tex-caption"><strong>Table ${tables.length + 1}:</strong> ${inlineLatex(caption, bibMap, warnings, seenCites)}</div>`;
    }
    tbl += '</div>';
    tables.push(tbl);
    return `\n\n__TABLE_${tables.length - 1}__\n\n`;
  });

  // Process display equations
  const eqs: string[] = [];
  body = body.replace(/\\begin\{equation\*?\}([\s\S]*?)\\end\{equation\*?\}/g, (_, eq) => {
    eqs.push(`<div class="tex-equation">${renderKatex(eq, true)}<span class="tex-eq-num">(${eqs.length + 1})</span></div>`);
    return `\n\n__EQ_${eqs.length - 1}__\n\n`;
  });
  body = body.replace(/\$\$([\s\S]*?)\$\$/g, (_, eq) => {
    eqs.push(`<div class="tex-equation">${renderKatex(eq, true)}</div>`);
    return `\n\n__EQ_${eqs.length - 1}__\n\n`;
  });

  // Process blocks
  let secIdx = 0;
  const blocks = body.split(/\n{2,}/);
  for (const rawBlock of blocks) {
    const b = rawBlock.trim();
    if (!b) continue;

    const tblMatch = b.match(/^__TABLE_(\d+)__$/);
    if (tblMatch) {
      htmlParts.push(tables[Number(tblMatch[1])]);
      continue;
    }
    const eqMatch = b.match(/^__EQ_(\d+)__$/);
    if (eqMatch) {
      htmlParts.push(eqs[Number(eqMatch[1])]);
      continue;
    }

    const secMatch = b.match(/^\\(section|subsection|subsubsection)\*?\{([^}]+)\}([\s\S]*)$/);
    if (secMatch) {
      const level = secMatch[1] === 'section' ? 1 : secMatch[1] === 'subsection' ? 2 : 3;
      const heading = unescapeTexText(secMatch[2]);
      const id = slugify(heading, secIdx++);
      outline.push({ id, level, title: heading, line: 0 });
      const tag = level === 1 ? 'h2' : level === 2 ? 'h3' : 'h4';
      htmlParts.push(`<${tag} id="${id}" class="tex-h${level}">${escapeHtml(heading)}</${tag}>`);
      if (secMatch[3].trim()) {
        htmlParts.push(`<p class="tex-p">${inlineLatex(secMatch[3].trim(), bibMap, warnings, seenCites)}</p>`);
      }
      continue;
    }

    if (b.startsWith('\\begin{itemize}') || b.startsWith('\\begin{enumerate}')) {
      const ordered = b.startsWith('\\begin{enumerate}');
      const items = b
        .replace(/\\begin\{(itemize|enumerate)\}|\\end\{(itemize|enumerate)\}/g, '')
        .split(/\\item/)
        .map((it) => it.trim())
        .filter(Boolean);
      const tag = ordered ? 'ol' : 'ul';
      htmlParts.push(`<${tag} class="tex-list">${items.map((it) => `<li>${inlineLatex(it, bibMap, warnings, seenCites)}</li>`).join('')}</${tag}>`);
      continue;
    }

    htmlParts.push(`<p class="tex-p">${inlineLatex(b, bibMap, warnings, seenCites)}</p>`);
  }

  // Append formatted References from BibTeX
  if (bibMap.size > 0) {
    htmlParts.push('<h2 class="tex-h1" id="sec-references">References</h2><ol class="tex-refs">');
    for (const [key, entry] of bibMap.entries()) {
      htmlParts.push(
        `<li id="bib-${escapeHtml(key)}"><strong>[${entry.num}]</strong> ${escapeHtml(entry.author)} (${escapeHtml(entry.year)}). <em>${escapeHtml(entry.title)}</em>.</li>`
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
    abstractText: abstractRaw ? inlineLatex(abstractRaw, bibMap, warnings, seenCites) : '',
    outline,
    warnings,
    citationCount: seenCites.size,
    wordCount,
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

  const fmtInline = (s: string) => {
    let r = escapeHtml(s);
    r = r.replace(/\$\$([^$]+)\$\$/g, (_, e) => renderKatex(e, true));
    r = r.replace(/\$([^$\n]+)\$/g, (_, e) => renderKatex(e, false));
    r = r.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    r = r.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    r = r.replace(/`([^`]+)`/g, '<code class="mclm-tex-code">$1</code>');
    r = r.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer" class="text-blue-700 underline">$1</a>');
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
    if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
      inTable = true;
      tableRows.push(line.trim());
      continue;
    } else if (inTable) {
      flushTable();
    }

    if (!line.trim() || line.trim() === '---') continue;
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
      html.push(`<div class="tex-li">${fmtInline(line.trim())}</div>`);
      continue;
    }
    html.push(`<p class="tex-p">${fmtInline(line)}</p>`);
  }
  if (inTable) flushTable();

  return {
    html: html.join('\n'),
    title,
    author: 'Shounak Shelke',
    abstractText: '',
    outline,
    warnings: [],
    citationCount: 0,
    wordCount: mdSource.split(/\s+/).filter(Boolean).length,
  };
}
