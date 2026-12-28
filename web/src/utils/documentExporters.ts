import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { saveAs } from 'file-saver';
import { jsPDF } from 'jspdf';

function triggerDownload(content: string | Blob, filename: string, mime = 'text/plain;charset=utf-8') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  saveAs(blob, filename);
}

export function downloadMarkdown(content: string, filename = 'document.md'): void {
  triggerDownload(content, filename.endsWith('.md') ? filename : `${filename}.md`, 'text/markdown;charset=utf-8');
}

export function downloadLatex(content: string, filename = 'main.tex'): void {
  triggerDownload(content, filename.endsWith('.tex') ? filename : `${filename}.tex`, 'application/x-tex;charset=utf-8');
}

export function downloadBibtex(content: string, filename = 'references.bib'): void {
  triggerDownload(content, filename.endsWith('.bib') ? filename : `${filename}.bib`, 'text/plain;charset=utf-8');
}

export function downloadCsv(content: string, filename = 'comparative_matrix.csv'): void {
  triggerDownload(content, filename.endsWith('.csv') ? filename : `${filename}.csv`, 'text/csv;charset=utf-8');
}

export function downloadPdfFromText(title: string, content: string, filename = 'document.pdf'): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 48;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  // Title banner
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  const titleLines = doc.splitTextToSize(title || 'Project McLM Document', maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 19 + 4;

  doc.setDrawColor(183, 32, 46);
  doc.setLineWidth(1.2);
  doc.line(margin, y, pageWidth - margin, y);
  y += 14;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(80, 80, 80);
  doc.text('Project McLM — Track 1 (LLM Hallucinations) · Shounak Shelke', margin, y);
  y += 18;
  doc.setTextColor(26, 29, 32);

  const lines = content
    .replace(/\\textbf\{([^}]*)\}/g, '$1')
    .replace(/\\textit\{([^}]*)\}/g, '$1')
    .replace(/\\texttt\{([^}]*)\}/g, '$1')
    .replace(/\\section\*?\{([^}]*)\}/g, '\n# $1')
    .replace(/\\subsection\*?\{([^}]*)\}/g, '\n## $1')
    .replace(/\\subsubsection\*?\{([^}]*)\}/g, '\n### $1')
    .split('\n');

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      y += 6;
      continue;
    }
    if (
      /^\\(?:newpage|pagebreak|clearpage|cleardoublepage)\b/.test(line.trim()) ||
      /^<!--\s*pagebreak\s*-->$/i.test(line.trim())
    ) {
      doc.addPage();
      y = margin;
      continue;
    }
    const isH1 = line.startsWith('# ');
    const isH2 = line.startsWith('## ');
    const isH3 = line.startsWith('### ');

    if (isH1) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      y += 6;
    } else if (isH2) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      y += 4;
    } else if (isH3) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      y += 2;
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
    }

    const clean = line.replace(/^#{1,3}\s+/, '').replace(/\*\*/g, '');
    const wrapped = doc.splitTextToSize(clean, maxWidth);
    const step = isH1 ? 16 : isH2 ? 14 : 12.5;

    if (y + wrapped.length * step > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
    doc.text(wrapped, margin, y);
    y += wrapped.length * step;
  }

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export async function downloadDocxFromText(
  title: string,
  content: string,
  filename = 'document.docx'
): Promise<void> {
  const children: Paragraph[] = [
    new Paragraph({
      text: title || 'Project McLM Document',
      heading: HeadingLevel.TITLE,
      spacing: { after: 180 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: 'Project McLM — Track 1 (LLM Hallucinations) · Shounak Shelke',
          italics: true,
          color: '58595B',
          size: 20,
        }),
      ],
      spacing: { after: 240 },
    }),
  ];

  const lines = content
    .replace(/\\textbf\{([^}]*)\}/g, '**$1**')
    .replace(/\\textit\{([^}]*)\}/g, '$1')
    .replace(/\\texttt\{([^}]*)\}/g, '$1')
    .replace(/\\section\*?\{([^}]*)\}/g, '# $1')
    .replace(/\\subsection\*?\{([^}]*)\}/g, '## $1')
    .replace(/\\subsubsection\*?\{([^}]*)\}/g, '### $1')
    .split('\n');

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
          spacing: { after: 70 },
        })
      );
    }
  }

  const docx = new Document({
    sections: [{ properties: {}, children }],
  });
  const blob = await Packer.toBlob(docx);
  saveAs(blob, filename.endsWith('.docx') ? filename : `${filename}.docx`);
}

export function downloadStandaloneHtmlReport(
  title: string,
  renderedBodyHtml: string,
  filename = 'S1_Report.html'
): void {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>${title}</title>
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Plus+Jakarta+Sans:wght@400;600;700&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet">
<style>
  :root { --bg:#F8F9FA; --surface:#FFFFFF; --border:#E5E7EB; --primary:#B7202E; --ink:#1A1D20; --muted:#58595B; --grid:rgba(26,29,32,.055); }
  body { margin:0; font-family:'Plus Jakarta Sans',sans-serif; color:var(--ink); background-color:var(--bg);
    background-image:linear-gradient(to right,var(--grid) 1px,transparent 1px),linear-gradient(to bottom,var(--grid) 1px,transparent 1px); background-size:26px 26px; }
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
  <div class="meta">Project McLM v3.0 · Obsidian Ink · Standalone S1 Report · Shounak Shelke</div>
  ${renderedBodyHtml}
</div>
</body>
</html>`;
  triggerDownload(html, filename.endsWith('.html') ? filename : `${filename}.html`, 'text/html;charset=utf-8');
}
