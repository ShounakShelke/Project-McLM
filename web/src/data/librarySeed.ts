import type { LibraryDocument, LibraryFolder } from '../types';
import doc01Baseline from './vault/01_Baseline_Validation_Note.md?raw';
import doc03LitMd from './vault/03_Literature_Survey_Draft.md?raw';
import doc04Gaps from './vault/04_Top10_Gaps_Novelty_Methodology.md?raw';
import doc05Report from './vault/05_Day2_Progress_Report.md?raw';
import doc07MethodMd from './vault/07_Experimental_Methodology_Dataset_Protocol.md?raw';
import doc08Catalog from './vault/08_Top_Papers_and_Surveys_2025_2026.md?raw';

const SEED_TIME = '2026-12-28T10:00:00+05:30';

export const PRE_SEEDED_FOLDERS: LibraryFolder[] = [
  {
    id: 'folder-research',
    name: 'Research Track 1',
    category: 'Research',
    parentId: null,
    colorTag: '#E80020',
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
  },
  {
    id: 'folder-research-surveys',
    name: 'Surveys & Gaps',
    category: 'Research',
    parentId: 'folder-research',
    colorTag: '#FF3B48',
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
  },
  {
    id: 'folder-engineering',
    name: 'Protocols & Audits',
    category: 'Engineering',
    parentId: null,
    colorTag: '#7A0010',
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
  },
  {
    id: 'folder-reports',
    name: 'Progress Reports',
    category: 'Reports',
    parentId: null,
    colorTag: '#E80020',
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
  },
  {
    id: 'folder-notes',
    name: 'Working Notes',
    category: 'Notes',
    parentId: null,
    colorTag: '#FFF200',
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
  },
];

export const PRE_SEEDED_LIBRARY_DOCS: LibraryDocument[] = [
  {
    id: 'lib-01-baseline-validation',
    folderId: 'folder-engineering',
    trackId: 'track-1',
    filename: '01_Baseline_Validation_Note.md',
    title: 'Day 1 Forensic Audit — Baseline Validation Note',
    fileType: 'md',
    category: 'Engineering',
    contentText: doc01Baseline,
    fileSizeBytes: doc01Baseline.length,
    isPublic: true,
    tags: ['Track-1', 'AUROC', 'HaluEval-QA-500'],
    summary:
      'Forensic audit explaining why raw FactSelfCheck scored 0.3905 AUROC and documenting the +0.3680 gain from Mod B.',
    createdAt: '2026-12-21T21:00:00+05:30',
    updatedAt: SEED_TIME,
  },
  {
    id: 'lib-03-lit-survey-md',
    folderId: 'folder-research-surveys',
    trackId: 'track-1',
    filename: '03_Literature_Survey_Draft.md',
    title: 'Literature Survey Draft',
    fileType: 'md',
    category: 'Research',
    contentText: doc03LitMd,
    fileSizeBytes: doc03LitMd.length,
    isPublic: true,
    tags: ['Lit-Survey', '2025-2026', 'Comparative-Analysis'],
    summary:
      'Publication-ready Markdown literature survey covering taxonomy, 4 detection paradigms, synthesis table, and references.',
    createdAt: '2026-12-22T22:20:00+05:30',
    updatedAt: SEED_TIME,
  },
  {
    id: 'lib-04-top10-gaps',
    folderId: 'folder-research-surveys',
    trackId: 'track-1',
    filename: '04_Top10_Gaps_Novelty_Methodology.md',
    title: 'Top 10 Research Gaps & Proposed Methodology',
    fileType: 'md',
    category: 'Research',
    contentText: doc04Gaps,
    fileSizeBytes: doc04Gaps.length,
    isPublic: true,
    tags: ['Gaps', 'Novelty', 'Paper-1'],
    summary:
      'Ranked Top 10 research gaps, problem statement, 4-stage proposed pipeline, and 4x4 dataset/LLM suite.',
    createdAt: '2026-12-22T22:20:00+05:30',
    updatedAt: SEED_TIME,
  },
  {
    id: 'lib-05-day2-report',
    folderId: 'folder-reports',
    trackId: 'track-1',
    filename: '05_Day2_Progress_Report.pdf',
    title: 'Day 2 Progress Report (PDF Brief)',
    fileType: 'pdf',
    category: 'Reports',
    contentText: doc05Report,
    fileSizeBytes: doc05Report.length,
    isPublic: true,
    tags: ['Progress-Report', 'PDF', 'Mentor-Checklist'],
    summary:
      'Read-only PDF briefing summarizing completed Day 2 deliverables and readiness matrix against mentor requirements.',
    createdAt: '2026-12-22T22:20:00+05:30',
    updatedAt: SEED_TIME,
  },
  {
    id: 'lib-07-methodology-md',
    folderId: 'folder-engineering',
    trackId: 'track-1',
    filename: '07_Experimental_Methodology_Dataset_Protocol.md',
    title: 'Experimental Methodology & Evaluation Protocol',
    fileType: 'md',
    category: 'Engineering',
    contentText: doc07MethodMd,
    fileSizeBytes: doc07MethodMd.length,
    isPublic: true,
    tags: ['Methodology', 'Dataset', 'Protocol'],
    summary:
      'Standalone experimental protocol covering HaluEval-QA-500 audit rules, hardware/model stack, and ablation matrix.',
    createdAt: '2026-12-22T22:23:00+05:30',
    updatedAt: SEED_TIME,
  },
  {
    id: 'lib-08-catalog-2025-2026',
    folderId: 'folder-research',
    trackId: 'track-1',
    filename: '08_Top_Papers_and_Surveys_2025_2026.md',
    title: 'Verified 2025–2026 Catalog (30 Papers + 3 Surveys)',
    fileType: 'md',
    category: 'Research',
    contentText: doc08Catalog,
    fileSizeBytes: doc08Catalog.length,
    isPublic: true,
    tags: ['Catalog', '2025-2026', 'Benchmarks'],
    summary:
      'Authoritative master table of 30 verified 2025–2026 papers across 4 buckets plus 3 comprehensive surveys.',
    createdAt: '2026-12-23T00:36:00+05:30',
    updatedAt: SEED_TIME,
  },
  {
    id: 'lib-09-working-draft-docx',
    folderId: 'folder-notes',
    trackId: 'track-1',
    filename: 'Project_McLM_Working_Draft.docx',
    title: 'Project McLM Working Draft',
    fileType: 'docx',
    category: 'Notes',
    contentText: `<h1>Project McLM — Working Manuscript Draft</h1>
<p>This editable document demonstrates the Google Docs-style <strong>.docx</strong> workspace integrated directly inside the Supabase-synced Library.</p>
<h2>1. Executive Summary</h2>
<p>Project McLM v3.1 unifies <strong>Markdown</strong> authoring, <strong>DOCX</strong> rich document editing, and an <strong>Adobe-style PDF</strong> reader under a single categorized folder system.</p>
<h2>2. Next Milestones</h2>
<ul>
  <li>Finalize Track 1 ablation runs across HaluEval-QA-500.</li>
  <li>Export polished milestone briefs directly to PDF and store them inside the Reports folder.</li>
  <li>Share read-only Guest links with advisors for instant review.</li>
</ul>
<h2>3. Evaluation Snapshot</h2>
<table>
  <thead>
    <tr><th>Metric</th><th>Baseline</th><th>Modified Pipeline</th><th>Delta</th></tr>
  </thead>
  <tbody>
    <tr><td>AUROC</td><td>0.3905</td><td>0.7585</td><td>+0.3680</td></tr>
    <tr><td>Coverage</td><td>100%</td><td>100%</td><td>0%</td></tr>
  </tbody>
</table>`,
    fileSizeBytes: 2450,
    isPublic: true,
    tags: ['DOCX', 'Draft', 'Editable'],
    summary:
      'Editable rich-text DOCX document demonstrating WYSIWYG formatting, tables, auto-save, and one-click PDF export.',
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
  },
];
