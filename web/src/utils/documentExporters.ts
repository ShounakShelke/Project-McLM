import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { saveAs } from 'file-saver';
import { jsPDF } from 'jspdf';
import { stripHtmlToPlainText } from './markdownRenderer';

function triggerDownload(
  content: string | Blob,
  filename: string,
  mime = 'text/plain;charset=utf-8'
) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  try {
    saveAs(blob, filename);
  } catch {
    // Fallback for restricted mobile WebViews where FileSaver throws
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener noreferrer';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      // Nothing else possible inside a sandboxed wrapper without native bridge
    }
  }
}

export function downloadMarkdown(content: string, filename = 'document.md'): void {
  triggerDownload(
    content,
    filename.endsWith('.md') ? filename : `${filename}.md`,
    'text/markdown;charset=utf-8'
  );
}

export function downloadCsv(content: string, filename = 'comparative_matrix.csv'): void {
  triggerDownload(
    content,
    filename.endsWith('.csv') ? filename : `${filename}.csv`,
    'text/csv;charset=utf-8'
  );
}

export function downloadBibtex(content: string, filename = 'references.bib'): void {
  triggerDownload(
    content,
    filename.endsWith('.bib') ? filename : `${filename}.bib`,
    'text/plain;charset=utf-8'
  );
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, b64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const binary = atob(b64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read blob'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Generate a crisp, print-styled A4 PDF Blob from Markdown or plain/rich text.
 * Supports optional HTML input (from the DOCX WYSIWYG editor).
 */
export function buildPdfBlobFromContent(
  title: string,
  content: string,
  options?: { isHtml?: boolean; subtitle?: string }
): Blob {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 48;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  // Title banner
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(12, 13, 16);
  const titleLines = doc.splitTextToSize(title || 'Project McLM Document', maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 22 + 4;

  // Crimson accent rule (design.md v4.0.0)
  doc.setDrawColor(232, 0, 32);
  doc.setLineWidth(1.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 14;

  // Meta line
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(96, 102, 114);
  doc.text(
    options?.subtitle || `Project McLM v3.1 · Document Suite & Library · ${new Date().toLocaleDateString()}`,
    margin,
    y
  );
  y += 20;
  doc.setTextColor(22, 24, 29);

  const normalized = options?.isHtml ? stripHtmlToPlainText(content) : content || '';
  const lines = normalized.replace(/\r\n/g, '\n').split('\n');

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      y += 7;
      continue;
    }

    if (/^<!--\s*pagebreak\s*-->$/i.test(line.trim()) || line.trim() === '===PAGE===') {
      doc.addPage();
      y = margin;
      continue;
    }

    if (/^(---|\*\*\*|___)$/.test(line.trim())) {
      doc.setDrawColor(215, 218, 224);
      doc.setLineWidth(0.75);
      doc.line(margin, y, pageWidth - margin, y);
      y += 12;
      continue;
    }

    const isH1 = line.startsWith('# ');
    const isH2 = line.startsWith('## ');
    const isH3 = line.startsWith('### ');
    const isBullet = /^[-*+]\s+/.test(line.trim());

    if (isH1) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(12, 13, 16);
      y += 8;
    } else if (isH2) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(122, 0, 16);
      y += 6;
    } else if (isH3) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(22, 24, 29);
      y += 4;
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(32, 35, 42);
    }

    const clean = line
      .replace(/^#{1,6}\s+/, '')
      .replace(/^[-*+]\s+/, '• ')
      .replace(/\*\*/g, '')
      .replace(/__/g, '')
      .replace(/`([^`]+)`/g, '$1');

    const indent = isBullet ? 12 : 0;
    const wrapped = doc.splitTextToSize(clean, maxWidth - indent);
    const step = isH1 ? 18 : isH2 ? 15.5 : isH3 ? 14 : 13.5;

    if (y + wrapped.length * step > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
    doc.text(wrapped, margin + indent, y);
    y += wrapped.length * step;
  }

  // Page footers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(130, 135, 145);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin - 52, pageHeight - 24);
  }

  return doc.output('blob');
}

export function downloadPdfFromText(
  title: string,
  content: string,
  filename = 'document.pdf',
  options?: { isHtml?: boolean }
): Blob {
  const blob = buildPdfBlobFromContent(title, content, options);
  saveAs(blob, filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
  return blob;
}

export async function downloadDocxFromText(
  title: string,
  content: string,
  filename = 'document.docx',
  options?: { isHtml?: boolean }
): Promise<Blob> {
  const normalized = options?.isHtml ? stripHtmlToPlainText(content) : content || '';
  const children: Paragraph[] = [
    new Paragraph({
      text: title || 'Project McLM Document',
      heading: HeadingLevel.TITLE,
      spacing: { after: 180 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: 'Project McLM v3.1 — Document Suite & Library · Shounak Shelke',
          italics: true,
          color: '58595B',
          size: 20,
        }),
      ],
      spacing: { after: 240 },
    }),
  ];

  const lines = normalized.replace(/\r\n/g, '\n').split('\n');

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    if (line.startsWith('# ')) {
      children.push(
        new Paragraph({
          text: line.slice(2).trim(),
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 240, after: 100 },
        })
      );
    } else if (line.startsWith('## ')) {
      children.push(
        new Paragraph({
          text: line.slice(3).trim(),
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 180, after: 80 },
        })
      );
    } else if (line.startsWith('### ')) {
      children.push(
        new Paragraph({
          text: line.slice(4).trim(),
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 140, after: 60 },
        })
      );
    } else {
      const parts = line.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
      children.push(
        new Paragraph({
          children: parts.map((pt) =>
            pt.startsWith('**') && pt.endsWith('**')
              ? new TextRun({ text: pt.slice(2, -2), bold: true, size: 21 })
              : new TextRun({ text: pt, size: 21 })
          ),
          spacing: { after: 80 },
        })
      );
    }
  }

  const docx = new Document({
    sections: [{ properties: {}, children }],
  });
  const blob = await Packer.toBlob(docx);
  saveAs(blob, filename.endsWith('.docx') ? filename : `${filename}.docx`);
  return blob;
}

export function downloadStandaloneHtmlReport(
  title: string,
  renderedBodyHtml: string,
  filename = 'report.html'
): void {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>${title}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet">
<style>
  :root { --bg:#F6F6F8; --surface:#FFFFFF; --border:#E5E7EB; --primary:#E80020; --ink:#000000; --muted:#4A4F59; }
  body { margin:0; font-family:'Inter',sans-serif; color:var(--ink); background-color:var(--bg); }
  .wrap { max-width:920px; margin:32px auto; padding:36px; background:var(--surface); border:1px solid var(--border); border-radius:14px; box-shadow:0 12px 30px rgba(0,0,0,.06); }
  h1,h2,h3 { font-family:'Space Grotesk',sans-serif; letter-spacing:-0.02em; }
  h1 { margin-top:0; border-bottom:2px solid var(--primary); padding-bottom:10px; }
  table { width:100%; border-collapse:collapse; margin:14px 0; font-size:13px; }
  th,td { border:1px solid var(--border); padding:7px 9px; text-align:left; vertical-align:top; }
  th { background:#F1F3F5; }
  code { font-family:'JetBrains Mono',monospace; background:#F1F3F5; padding:1px 5px; border-radius:4px; font-size:12px; }
  .meta { font-size:12px; color:var(--muted); margin-bottom:20px; font-family:'JetBrains Mono',monospace; }
</style>
</head>
<body>
<div class="wrap">
  <h1>${title}</h1>
  <div class="meta">Project McLM v3.1 · Standalone Report · Shounak Shelke</div>
  ${renderedBodyHtml}
</div>
</body>
</html>`;
  triggerDownload(
    html,
    filename.endsWith('.html') ? filename : `${filename}.html`,
    'text/html;charset=utf-8'
  );
}
