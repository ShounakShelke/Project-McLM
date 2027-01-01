import type { LibraryDocType } from '../types';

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
      .replace(/\.(md|markdown|pdf|docx|txt)$/i, '')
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
  if (lower.endsWith('.docx')) return 'docx';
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

async function decodeDocxFile(file: File): Promise<string> {
  const mammoth = await import('mammoth');
  const arrayBuffer = await file.arrayBuffer();
  try {
    const htmlRes = await mammoth.convertToHtml({ arrayBuffer });
    if (htmlRes.value && htmlRes.value.trim()) {
      return htmlRes.value.trim();
    }
  } catch {
    // Fallback to raw text extraction
  }
  const textRes = await mammoth.extractRawText({ arrayBuffer });
  const text = (textRes.value || '').replace(/\r\n/g, '\n').trim();
  return text
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/\n/g, '<br/>')}</p>`)
    .join('\n');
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

  return (
    pages.join('\n\n').trim() ||
    'No extractable text found in this PDF (it may be scanned or image-only).'
  );
}

export async function decodeUploadedDocument(file: File): Promise<DecodedFileResult> {
  const fileType = detectDocType(file.name);
  const title = cleanTitleFromFilename(file.name);
  let contentText = '';
  let sourceDataUrl: string | undefined;

  if (fileType === 'docx') {
    contentText = await decodeDocxFile(file);
    sourceDataUrl = await fileToOptionalDataUrl(file);
  } else if (fileType === 'pdf') {
    contentText = await decodePdfFile(file);
    sourceDataUrl = await fileToOptionalDataUrl(file);
  } else {
    contentText = await file.text();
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
