import mammoth from 'mammoth';
import * as pdfjs from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { LibraryDocType } from '../types';

if (pdfjs.GlobalWorkerOptions) {
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

export interface DecodedFileResult {
  filename: string;
  title: string;
  fileType: LibraryDocType;
  contentText: string;
  summary: string;
  fileSizeBytes: number;
  sourceDataUrl?: string;
}

const MAX_DATA_URL_BYTES = 4 * 1024 * 1024;

function cleanTitleFromFilename(name: string): string {
  return (
    name
      .replace(/\.(md|markdown|pdf|docx|doc|rtf|txt|html|htm|csv|json|odt)$/i, '')
      .replace(/[_-]+/g, ' ')
      .trim() || 'Untitled Document'
  );
}

export function summarizeText(text: string): string {
  const plain = (text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`~{}|[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.slice(0, 180) || 'Document stored in Project McLM Library.';
}

export function detectDocType(filename: string): LibraryDocType {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pdf')) return 'pdf';
  if (
    lower.endsWith('.docx') ||
    lower.endsWith('.doc') ||
    lower.endsWith('.rtf') ||
    lower.endsWith('.odt') ||
    lower.endsWith('.html') ||
    lower.endsWith('.htm')
  ) {
    return 'docx';
  }
  return 'md';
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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function stripRtf(raw: string): string {
  return raw
    .replace(/\\par[d]?/g, '\n')
    .replace(/\\line/g, '\n')
    .replace(/\\'[0-9a-fA-F]{2}/g, ' ')
    .replace(/\\[a-z]+-?\d* ?/g, '')
    .replace(/[{}]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function plainTextToHtml(text: string, fallbackTitle: string): string {
  const cleaned = (text || '').replace(/\r\n/g, '\n').trim();
  if (!cleaned) {
    return `<h1>${escapeHtml(fallbackTitle)}</h1><p>Uploaded document ready for editing.</p>`;
  }
  return cleaned
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`)
    .join('\n');
}

function extractReadableBinaryText(buffer: ArrayBuffer): string {
  try {
    const decoder = new TextDecoder('latin1');
    const raw = decoder.decode(buffer);
    const runs = raw.match(/[A-Za-z0-9 ,.;:'"()\[\]/\-+%@?!]{12,}/g) || [];
    return runs
      .map((s) => s.trim())
      .filter((s) => s.length >= 12 && /[a-zA-Z]{3,}/.test(s))
      .slice(0, 400)
      .join('\n\n');
  } catch {
    return '';
  }
}

async function decodeDocFile(file: File, title: string): Promise<string> {
  const lower = file.name.toLowerCase();

  // HTML documents — sanitize script/style tags and keep body markup
  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    const raw = await file.text();
    const bodyMatch = raw.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    const content = (bodyMatch ? bodyMatch[1] : raw)
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .trim();
    return content || plainTextToHtml('', title);
  }

  // RTF documents
  if (lower.endsWith('.rtf')) {
    const raw = await file.text();
    return plainTextToHtml(stripRtf(raw), title);
  }

  // DOCX (and OOXML) via statically bundled mammoth
  const arrayBuffer = await file.arrayBuffer();
  try {
    const htmlRes = await mammoth.convertToHtml({ arrayBuffer });
    if (htmlRes.value && htmlRes.value.trim()) {
      return htmlRes.value.trim();
    }
  } catch {
    // Continue to raw text extraction
  }

  try {
    const textRes = await mammoth.extractRawText({ arrayBuffer });
    if (textRes.value && textRes.value.trim()) {
      return plainTextToHtml(textRes.value, title);
    }
  } catch {
    // Continue to safe text extraction for legacy binary .doc / .odt files
  }

  const fallback = extractReadableBinaryText(arrayBuffer);
  return plainTextToHtml(
    fallback ||
      'This document was uploaded and saved safely. You can edit its contents here or download the original file.',
    title
  );
}

async function decodePdfFile(file: File): Promise<string> {
  try {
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
          currentLine +=
            (currentLine && !currentLine.endsWith(' ') && !text.startsWith(' ') ? ' ' : '') + text;
        }
        if (y !== null) lastY = y;
      }
      if (currentLine.trim()) lines.push(currentLine.trim());
      if (lines.length > 0) {
        pages.push(pdf.numPages > 1 ? `## Page ${i}\n\n${lines.join('\n')}` : lines.join('\n'));
      }
    }

    if (pages.length > 0) {
      return pages.join('\n\n').trim();
    }
    return 'No extractable text found in this PDF (it may be scanned or image-only).';
  } catch {
    return 'PDF uploaded successfully. Open in the Library viewer to read the original pages.';
  }
}

export async function decodeUploadedDocument(file: File): Promise<DecodedFileResult> {
  const fileType = detectDocType(file.name);
  const title = cleanTitleFromFilename(file.name);
  let contentText = '';
  let sourceDataUrl: string | undefined;

  if (fileType === 'docx') {
    contentText = await decodeDocFile(file, title);
    sourceDataUrl = await fileToOptionalDataUrl(file);
  } else if (fileType === 'pdf') {
    contentText = await decodePdfFile(file);
    sourceDataUrl = await fileToOptionalDataUrl(file);
  } else {
    const raw = await file.text();
    if (file.name.toLowerCase().endsWith('.csv')) {
      const rows = raw.trim().split('\n').slice(0, 200);
      const header = rows[0]?.split(',') || [];
      const sep = header.map(() => '---').join(' | ');
      const body = rows.slice(1).map((r) => `| ${r.split(',').join(' | ')} |`).join('\n');
      contentText = `# ${title}\n\n| ${header.join(' | ')} |\n| ${sep} |\n${body}`;
    } else if (file.name.toLowerCase().endsWith('.json')) {
      contentText = `# ${title}\n\n\`\`\`json\n${raw.trim()}\n\`\`\`\n`;
    } else {
      contentText = raw;
    }
  }

  return {
    filename: file.name,
    title,
    fileType,
    contentText,
    summary: summarizeText(contentText),
    fileSizeBytes: file.size || new Blob([contentText]).size,
    sourceDataUrl,
  };
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
