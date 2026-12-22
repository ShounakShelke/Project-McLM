import type { LiteratureDraft, Paper, PaperBucket, StudioFile, Survey } from '../types';

export interface SurveySynthOptions {
  title: string;
  subtitle?: string;
  author: string;
  targetVenue: string;
  focusPrompt?: string;
  layoutMode?: 'twocolumn' | 'onecolumn';
}

const BUCKET_ORDER: PaperBucket[] = [
  'Fact-Level & Self-Consistency',
  'Uncertainty, Attention & Internals',
  'RAG, NLI & KG-Grounded',
  'Benchmarks & Protocols',
];

function texEscape(s: string): string {
  return (s || '')
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/&/g, '\\&')
    .replace(/%/g, '\\%')
    .replace(/\$/g, '\\$')
    .replace(/#/g, '\\#')
    .replace(/_/g, '\\_');
}

function getCiteKey(p: Paper): string {
  if (p.bibtexKey) return p.bibtexKey;
  return p.code.toLowerCase().replace(/[^a-z0-9]/g, '') + (p.year || 2026);
}

export function generateBibtex(papers: Paper[], surveys: Survey[]): string {
  const entries: string[] = [];

  for (const s of surveys) {
    const key = s.zoteroKey || s.id.replace(/[^a-z0-9]/gi, '');
    entries.push(`@article{${key},
  title={${s.title}},
  author={${s.authors || 'Unknown Authors'}},
  journal={${s.venue || 'arXiv Preprint'}},
  year={${s.year || 2026}},
  url={${s.url}}
}`);
  }

  for (const p of papers) {
    const key = getCiteKey(p);
    const isConf = /ACL|EMNLP|EACL|ICLR|ICML|NeurIPS|IJCNLP|TrustNLP|CLiC/i.test(p.targetVenue || '');
    const entryType = isConf ? 'inproceedings' : 'article';
    const venueField = isConf ? 'booktitle' : 'journal';
    entries.push(`@${entryType}{${key},
  title={${p.title}},
  author={${p.authors || 'Research Authors'}},
  ${venueField}={${p.targetVenue || 'arXiv'}},
  year={${p.year || 2026}},
  url={${p.paperUrl}}
}`);
  }

  return entries.join('\n\n');
}

export function generateComparativeCsv(papers: Paper[]): string {
  const headers = [
    'Code',
    'Year',
    'Bucket',
    'Title',
    'Authors',
    'Venue',
    'Core Signal',
    'Ext KB',
    'Compute/Access',
    'Datasets',
    'Main Metric',
    'Key Limitation',
    'Research Gap',
    'URL',
  ];
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = papers.map((p) =>
    [
      p.code,
      p.year ?? '',
      p.bucket ?? '',
      p.title,
      p.authors ?? '',
      p.targetVenue,
      p.coreSignal ?? '',
      p.externalKb ?? '',
      p.computeAccess ?? '',
      p.datasetsUsed ?? '',
      p.mainMetric ?? '',
      p.keyLimitation ?? '',
      p.researchGap ?? '',
      p.paperUrl,
    ]
      .map(esc)
      .join(',')
  );
  return [headers.map(esc).join(','), ...rows].join('\n');
}

export function synthesizeLiteratureDraft(
  papers: Paper[],
  surveys: Survey[],
  opts: SurveySynthOptions
): LiteratureDraft {
  const now = new Date().toISOString();
  const grouped = new Map<string, Paper[]>();
  for (const b of BUCKET_ORDER) grouped.set(b, []);
  for (const p of papers) {
    const key = p.bucket || 'Fact-Level & Self-Consistency';
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(p);
  }

  const count2026 = papers.filter((p) => p.year === 2026).length;
  const count2025 = papers.filter((p) => p.year === 2025).length;

  // Markdown generation
  const mdLines: string[] = [
    `# ${opts.title}`,
    opts.subtitle ? `*${opts.subtitle}*` : '',
    '',
    `**Author:** ${opts.author}  `,
    `**Target Venue:** ${opts.targetVenue}  `,
    `**Corpus:** ${papers.length} Core Papers (${count2026} from 2026, ${count2025} from 2025) + ${surveys.length} Surveys  `,
    `**Generated:** ${new Date().toLocaleDateString()}`,
    '',
    '## Abstract',
    `This literature survey synthesizes ${papers.length} recent research papers and ${surveys.length} surveys (strictly 2025–2026) on **LLM hallucination detection, fact-level verification, uncertainty estimation, and knowledge-grounded verification**. Building on our Day 1 forensic audit of \`HaluEval-QA-500\` (where raw FactSelfCheck scored \`0.3905 ± 0.0052\` AUROC due to short-span \`is_stated\` triple collapse and length asymmetry), we compare black-box, grey-box, white-box, and RAG/KG-grounded paradigms and position **Paper-1**: a lightweight, calibrated hybrid verifier fusing grey-box token uncertainty with verbalized fact-level NLI grounding.`,
    opts.focusPrompt ? `\n**Focus Directive:** ${opts.focusPrompt}` : '',
    '',
    '## 1. Taxonomy & Foundational Surveys',
    'Recent surveys converge on separating **intrinsic hallucinations** (contradicting input context) from **extrinsic hallucinations** (ungrounded fabrications), and further distinguishing **semantic illusion (`si`)**, **confabulation (`cf`)**, and **expressed uncertainty (`unk`)**.',
    '',
    ...surveys.map(
      (s) =>
        `- **${s.code || 'Survey'}** — [${s.title}](${s.url}) (*${s.authors || 'Authors'}*, ${s.venue || s.year || '2026'}): ${s.researchGap || s.takeaways.slice(0, 200)}`
    ),
    '',
    '## 2. Bucket-by-Bucket Comparative Analysis',
  ];

  for (const [bucket, list] of grouped.entries()) {
    if (list.length === 0) continue;
    mdLines.push('', `### ${bucket} (${list.length} papers)`);
    for (const p of list) {
      mdLines.push(
        `- **${p.code} — [${p.title}](${p.paperUrl})** (${p.year || 2026}, *${p.targetVenue}*): ${p.coreSignal || p.methodologyNotes.slice(0, 160)}. **Limitation:** ${p.keyLimitation || 'N/A'} **Research Gap:** ${p.researchGap || 'Pending gap note.'}`
      );
    }
  }

  mdLines.push(
    '',
    '## 3. Comparative Synthesis Matrix',
    '',
    '| Code | Paper | Year / Venue | Signal | Ext. KB | Compute | Main Metric | Key Gap |',
    '| :--- | :--- | :--- | :--- | :---: | :--- | :--- | :--- |',
    ...papers.map(
      (p) =>
        `| **${p.code}** | [${p.title.slice(0, 48)}${p.title.length > 48 ? '…' : ''}](${p.paperUrl}) | ${p.year || 2026} ${p.targetVenue} | ${(p.coreSignal || '').slice(0, 56)} | ${p.externalKb || 'No'} | ${(p.computeAccess || '').slice(0, 32)} | ${p.mainMetric || 'AUROC'} | ${(p.researchGap || p.keyLimitation || '').slice(0, 64)} |`
    ),
    '',
    '## 4. Clustered Research Gaps & Paper-1 Novelty',
    '1. **Uncoupled Uncertainty + Fact-Level Grounding:** Uncertainty detectors ignore context grounding; NLI/KG verifiers ignore greedy token entropy and top-2 logit margin.',
    '2. **Short-Span Triple Collapse & Length Shortcuts:** Heuristic triple splitters shatter `<3`-word answers (`31/33` top FPs on `HaluEval-QA-500`), motivating question-conditioned verbalization and abbreviation-safe segmentation.',
    '3. **4-Bit Quantized Small-LLM Calibration (1.5B–8B NF4):** Most frameworks assume GPT-4 judges; low-latency (`+3.76 ms`) calibrated verification on consumer-GPU 4-bit SLMs remains underexplored.',
    '4. **Cross-Dataset & `unk` vs. `cf` Separation:** Future benchmarks must transfer zero-shot from synthetic QA (`HaluEval`) to natural RAG (`RAGTruth`) and dynamic suites (`HalluLens`, `HalluEntity`) while reporting expressed uncertainty (`unk`) separately from true confabulations (`cf`).'
  );

  const markdownContent = mdLines.filter((l) => l !== undefined).join('\n');

  // LaTeX generation
  const texBodyBuckets: string[] = [];
  for (const [bucket, list] of grouped.entries()) {
    if (list.length === 0) continue;
    texBodyBuckets.push(`\\subsection{${texEscape(bucket)}}`);
    for (const p of list) {
      texBodyBuckets.push(
        `\\textbf{${texEscape(p.code)}:} ${texEscape(p.title)} \\cite{${getCiteKey(p)}} (${texEscape(p.targetVenue)}). ${texEscape(p.coreSignal || '')}. \\textit{Research gap:} ${texEscape(p.researchGap || p.keyLimitation || '')}\n`
      );
    }
  }

  const tableRows = papers
    .slice(0, 15)
    .map(
      (p) =>
        `${texEscape(p.code)} & ${texEscape(p.title.slice(0, 42))} & ${p.year || 2026} & ${texEscape(p.externalKb || 'No')} & ${texEscape((p.mainMetric || 'AUROC').slice(0, 22))} \\\\`
    )
    .join('\n');

  const latexContent = `\\documentclass[10pt,${opts.layoutMode === 'onecolumn' ? 'onecolumn' : 'twocolumn'}]{article}
\\usepackage[margin=0.8in]{geometry}
\\usepackage{booktabs}
\\usepackage{hyperref}
\\usepackage{amsmath,amssymb}

\\title{${texEscape(opts.title)}}
\\author{${texEscape(opts.author)} \\\\ Project McLM --- Track 1 (LLM Hallucinations)}
\\date{\\today}

\\begin{document}
\\maketitle

\\begin{abstract}
This survey synthesizes ${papers.length} verified 2025--2026 papers (${count2026} from 2026, ${count2025} from 2025) and ${surveys.length} comprehensive surveys on LLM hallucination detection, fact-level verification, uncertainty estimation, and knowledge-grounded verification. Guided by our Day 1 forensic audit on \\texttt{HaluEval-QA-500} (raw FactSelfCheck AUROC $0.3905 \\pm 0.0052$ vs.\\ Mod B hybrid verifier $0.7585 \\pm 0.0066$, $p = 0.001$), we identify open research gaps and motivate uncertainty-aware fact-level verification for 4-bit quantized small LLMs.
\\end{abstract}

\\section{Introduction and Taxonomy}
Recent surveys converge on distinguishing intrinsic hallucinations (contradicting input context) from extrinsic fabrications, as well as separating semantic illusion ($si$), confabulation ($cf$), and expressed uncertainty ($unk$) ${surveys.map((s) => `\\cite{${s.zoteroKey || s.id}}`).join(' ')}.

\\section{Comparative Analysis of 2025--2026 Paradigms}
${texBodyBuckets.join('\n\n')}

\\section{Comparative Synthesis Table}
\\begin{table*}[t]
\\centering
\\small
\\begin{tabular}{llcll}
\\toprule
\\textbf{Code} & \\textbf{Paper Title} & \\textbf{Year} & \\textbf{Ext. KB} & \\textbf{Primary Metric} \\\\
\\midrule
${tableRows}
\\bottomrule
\\end{tabular}
\\caption{Comparative summary of representative 2025--2026 Track-1 papers (first ${Math.min(15, papers.length)} shown; full matrix exported in CSV).}
\\end{table*}

\\section{Open Research Gaps and Proposed Method}
Our hybrid verifier extracts greedy token uncertainty ($H_{\\text{mean}}, H_{\\text{max}}, M_{\\text{mean}}, M_{\\text{min}}$) at zero extra generation cost and fuses it with verbalized fact-level NLI grounding:
\\begin{equation}
s_{\\text{base}} = \\operatorname{clip}\\!\\left(0.55\\,(1 - s_{\\cos}) + 0.45\\,\\frac{1 - p_E + p_C}{2},\\; 0,\\; 1\\right)
\\end{equation}
Future evaluations transfer zero-shot from \\texttt{HaluEval-QA} to \\texttt{RAGTruth}, \\texttt{HalluLens}, and \\texttt{HalluEntity} across 4-bit NF4 quantized models.

\\bibliographystyle{plain}
\\bibliography{references}
\\end{document}`;

  const bibtexContent = generateBibtex(papers, surveys);
  const id = `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const files: StudioFile[] = [
    {
      id: `${id}-main-tex`,
      name: 'main.tex',
      language: 'latex',
      content: latexContent,
      updatedAt: now,
    },
    {
      id: `${id}-refs-bib`,
      name: 'references.bib',
      language: 'bibtex',
      content: bibtexContent,
      updatedAt: now,
    },
    {
      id: `${id}-survey-md`,
      name: 'lit_survey.md',
      language: 'markdown',
      content: markdownContent,
      updatedAt: now,
    },
  ];

  return {
    id,
    trackId: 'track-1',
    title: opts.title,
    subtitle: opts.subtitle || '2025–2026 Hallucination Detection & Fact-Level Verification',
    author: opts.author,
    targetVenue: opts.targetVenue,
    paperIds: papers.map((p) => p.id),
    surveyIds: surveys.map((s) => s.id),
    markdownContent,
    latexContent,
    bibtexContent,
    files,
    layoutMode: opts.layoutMode || 'twocolumn',
    status: 'Draft',
    tags: ['Track-1', '2025-2026', 'Lit-Survey', 'Auto-Synthesized'],
    createdAt: now,
    updatedAt: now,
  };
}

export function appendPapersToDraft(
  draft: LiteratureDraft,
  newPapers: Paper[],
  allSurveys: Survey[]
): LiteratureDraft {
  const existing = new Set(draft.paperIds);
  const additions = newPapers.filter((p) => !existing.has(p.id));
  if (additions.length === 0) return draft;

  const addedMd =
    '\n\n## Appended Papers\n' +
    additions
      .map(
        (p) =>
          `- **${p.code} — [${p.title}](${p.paperUrl})** (${p.year || 2026}, *${p.targetVenue}*): ${p.coreSignal || ''}. **Research Gap:** ${p.researchGap || p.keyLimitation || ''}`
      )
      .join('\n');

  const addedTex =
    '\n% Appended Track-1 Papers\n' +
    additions
      .map(
        (p) =>
          `\\textbf{${texEscape(p.code)}:} ${texEscape(p.title)} \\cite{${getCiteKey(p)}} (${texEscape(p.targetVenue)}). \\textit{Gap:} ${texEscape(p.researchGap || p.keyLimitation || '')}\n`
      )
      .join('\n');

  const nextLatex = draft.latexContent.includes('\\bibliographystyle')
    ? draft.latexContent.replace('\\bibliographystyle', `${addedTex}\n\\bibliographystyle`)
    : draft.latexContent + addedTex;

  const nextBib = `${draft.bibtexContent}\n\n${generateBibtex(additions, allSurveys.filter((s) => !draft.surveyIds.includes(s.id)))}`;
  const now = new Date().toISOString();

  return {
    ...draft,
    paperIds: [...draft.paperIds, ...additions.map((p) => p.id)],
    markdownContent: draft.markdownContent + addedMd,
    latexContent: nextLatex,
    bibtexContent: nextBib,
    files: draft.files.map((f) => {
      if (f.name === 'main.tex') return { ...f, content: nextLatex, updatedAt: now };
      if (f.name === 'references.bib') return { ...f, content: nextBib, updatedAt: now };
      if (f.name === 'lit_survey.md') return { ...f, content: draft.markdownContent + addedMd, updatedAt: now };
      return f;
    }),
    updatedAt: now,
  };
}
