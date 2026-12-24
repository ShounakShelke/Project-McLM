import type { LibraryFormat } from '../types';

export interface DecodedFileResult {
  filename: string;
  title: string;
  format: LibraryFormat;
  rawText: string;
  summary: string;
  sourceDataUrl?: string;
}

const MAX_DATA_URL_BYTES = 1.5 * 1024 * 1024; // Avoid blowing up localStorage/Supabase rows

function cleanTitleFromFilename(name: string): string {
  return name.replace(/\.(md|markdown|tex|latex|pdf|docx|txt)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Untitled Document';
}

function summarizeText(text: string): string {
  const plain = text
    .replace(/\\documentclass[\s\S]*?\\begin\{document\}/g, '')
    .replace(/\\[a-zA-Z]+\*?(?:\[[^\]]*\])?/g, ' ')
    .replace(/[#>*_`{}$|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.slice(0, 180) || 'Decoded research document.';
}

function escapeTexSpecials(input: string): string {
  return input
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([&%$#_{}])/g, '\\$1')
    .replace(/\^/g, '\\textasciicircum{}')
    .replace(/~/g, '\\textasciitilde{}');
}

export function detectLibraryFormat(filename: string): LibraryFormat {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.tex') || lower.endsWith('.latex')) return 'latex';
  if (lower.endsWith('.pdf')) return 'pdf';
  if (lower.endsWith('.docx')) return 'docx';
  return 'markdown';
}

async function fileToOptionalDataUrl(file: File): Promise<string | undefined> {
  if (file.size > MAX_DATA_URL_BYTES) return undefined;
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(file);
  });
}

async function decodeDocxFile(file: File): Promise<string> {
  const mammoth = await import('mammoth');
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return (result.value || '').replace(/\r\n/g, '\n').trim();
}

async function decodePdfFile(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  if (workerMod?.default && pdfjs.GlobalWorkerOptions) {
    pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;
  const pages: string[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    let lastY: number | null = null;
    const lines: string[] = [];
    let currentLine = '';

    for (const item of content.items) {
      if (!('str' in item)) continue;
      const text = item.str;
      const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = text;
      } else {
        currentLine += (currentLine && !currentLine.endsWith(' ') && !text.startsWith(' ') ? ' ' : '') + text;
      }
      if (y !== null) lastY = y;
    }
    if (currentLine.trim()) lines.push(currentLine.trim());
    if (lines.length > 0) {
      pages.push(pdf.numPages > 1 ? `## Page ${i}\n\n${lines.join('\n')}` : lines.join('\n'));
    }
  }

  return pages.join('\n\n').trim() || 'No extractable text found in this PDF (it may be scanned or image-only).';
}

export async function decodeUploadedDocument(file: File): Promise<DecodedFileResult> {
  const format = detectLibraryFormat(file.name);
  const title = cleanTitleFromFilename(file.name);
  let rawText = '';
  let sourceDataUrl: string | undefined;

  if (format === 'docx') {
    rawText = await decodeDocxFile(file);
    sourceDataUrl = await fileToOptionalDataUrl(file);
  } else if (format === 'pdf') {
    rawText = await decodePdfFile(file);
    sourceDataUrl = await fileToOptionalDataUrl(file);
  } else {
    rawText = await file.text();
  }

  return {
    filename: file.name,
    title,
    format,
    rawText,
    summary: summarizeText(rawText),
    sourceDataUrl,
  };
}

export function convertDecodedTextToMarkdown(title: string, rawText: string): string {
  const trimmed = rawText.trim();
  if (/^#\s+/m.test(trimmed)) return trimmed;
  return `# ${title}\n\n${trimmed}\n`;
}

export function convertDecodedTextToLatex(title: string, rawText: string): string {
  const safeTitle = escapeTexSpecials(title || 'Decoded Document');
  const paragraphs = rawText
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const bodyLines = paragraphs.map((p) => {
    const mdHeading = p.match(/^(#{1,3})\s+(.+)/);
    if (mdHeading) {
      const cmd =
        mdHeading[1].length === 1
          ? 'section'
          : mdHeading[1].length === 2
            ? 'subsection'
            : 'subsubsection';
      return `\\${cmd}{${escapeTexSpecials(mdHeading[2].trim())}}`;
    }
    return escapeTexSpecials(p.replace(/\n/g, ' '));
  });

  return `\\documentclass[conference]{IEEEtran}
\\begin{document}

\\title{${safeTitle}}
\\author{Shounak Shelke}

\\begin{abstract}
Decoded into LaTeX from uploaded document via Project McLM LM-Studio.
\\end{abstract}

\\section{Content}
${bodyLines.join('\n\n') || 'Start editing your document here.'}

\\end{document}`;
}
