import type { LibraryDocument } from '../types';
import doc01Baseline from './vault/01_Baseline_Validation_Note.md?raw';
import doc03LitMd from './vault/03_Literature_Survey_Draft.md?raw';
import doc03LitTex from './vault/03_Literature_Survey_Draft.tex?raw';
import doc04Gaps from './vault/04_Top10_Gaps_Novelty_Methodology.md?raw';
import doc05Report from './vault/05_Day2_Progress_Report.md?raw';
import doc07MethodMd from './vault/07_Experimental_Methodology_Dataset_Protocol.md?raw';
import doc07MethodTex from './vault/07_Experimental_Methodology_Dataset_Protocol.tex?raw';
import doc08Catalog from './vault/08_Top_Papers_and_Surveys_2025_2026.md?raw';

const SEED_TIME = '2026-12-23T01:00:00+05:30';

export const PRE_SEEDED_LIBRARY_DOCS: LibraryDocument[] = [
  {
    id: 'lib-01-baseline-validation',
    trackId: 'track-1',
    filename: '01_Baseline_Validation_Note.md',
    title: 'Day 1 Forensic Audit — Baseline Validation Note (0.3905 AUROC)',
    category: 'Baseline Audit',
    format: 'markdown',
    content: doc01Baseline,
    tags: ['Track-1', 'Day-1', 'AUROC', 'HaluEval-QA-500', 'Mod-A', 'Mod-B'],
    summary:
      'Forensic audit explaining why raw FactSelfCheck scored 0.3905 AUROC (length asymmetry + <3-word is_stated fallback), proving 100% of +0.3680 gain came from Mod B.',
    createdAt: '2026-12-21T21:00:00+05:30',
    updatedAt: SEED_TIME,
  },
  {
    id: 'lib-03-lit-survey-md',
    trackId: 'track-1',
    filename: '03_Literature_Survey_Draft.md',
    title: 'Literature Survey Draft (Markdown)',
    category: 'Lit Survey',
    format: 'markdown',
    content: doc03LitMd,
    tags: ['Track-1', 'Day-2', 'Lit-Survey', '2025-2026', 'Comparative-Analysis'],
    summary:
      'Publication-ready Markdown literature survey covering taxonomy, 4 detection paradigms, synthesis table, research gaps, and references.',
    createdAt: '2026-12-22T22:20:00+05:30',
    updatedAt: SEED_TIME,
  },
  {
    id: 'lib-03-lit-survey-tex',
    trackId: 'track-1',
    filename: '03_Literature_Survey_Draft.tex',
    title: 'Literature Survey Draft (Overleaf LaTeX)',
    category: 'Lit Survey',
    format: 'latex',
    content: doc03LitTex,
    tags: ['Track-1', 'Day-2', 'LaTeX', 'Overleaf', 'EMNLP-ACL'],
    summary:
      'Compile-ready ACL/EMNLP LaTeX draft with booktabs comparative table, taxonomy sections, and formatted citations.',
    createdAt: '2026-12-22T22:20:00+05:30',
    updatedAt: SEED_TIME,
  },
  {
    id: 'lib-04-top10-gaps',
    trackId: 'track-1',
    filename: '04_Top10_Gaps_Novelty_Methodology.md',
    title: 'Top 10 Research Gaps, Novelty & Proposed Methodology',
    category: 'Gaps',
    format: 'markdown',
    content: doc04Gaps,
    tags: ['Track-1', 'Gaps', 'Novelty', 'Paper-1', 'Problem-Definition'],
    summary:
      'Ranked Top 10 research gaps, finalized working title & problem statement, 4-stage proposed pipeline, and 4×4 dataset/LLM suite.',
    createdAt: '2026-12-22T22:20:00+05:30',
    updatedAt: SEED_TIME,
  },
  {
    id: 'lib-05-day2-report',
    trackId: 'track-1',
    filename: '05_Day2_Progress_Report.md',
    title: 'Day 2 Progress Report — Readiness Matrix for Mentor Email',
    category: 'Report',
    format: 'markdown',
    content: doc05Report,
    tags: ['Track-1', 'Day-2', 'Progress-Report', 'Mentor-Checklist'],
    summary:
      'Summary of completed Day 2 deliverables, action checklist, and readiness matrix against all 6 mentor requirements.',
    createdAt: '2026-12-22T22:20:00+05:30',
    updatedAt: SEED_TIME,
  },
  {
    id: 'lib-07-methodology-md',
    trackId: 'track-1',
    filename: '07_Experimental_Methodology_Dataset_Protocol.md',
    title: 'Experimental Methodology, Dataset & Evaluation Protocol (Markdown)',
    category: 'Methodology',
    format: 'markdown',
    content: doc07MethodMd,
    tags: ['Track-1', 'Methodology', 'Dataset', 'Protocol', 'Bootstrap'],
    summary:
      'Complete standalone experimental protocol: HaluEval-QA-500 audit rules, hardware/model stack, formulas, multi-seed stats, and ablation matrix.',
    createdAt: '2026-12-22T22:23:00+05:30',
    updatedAt: SEED_TIME,
  },
  {
    id: 'lib-07-methodology-tex',
    trackId: 'track-1',
    filename: '07_Experimental_Methodology_Dataset_Protocol.tex',
    title: 'Experimental Methodology, Dataset & Evaluation Protocol (LaTeX)',
    category: 'Methodology',
    format: 'latex',
    content: doc07MethodTex,
    tags: ['Track-1', 'Methodology', 'LaTeX', 'Overleaf'],
    summary:
      'Overleaf-ready LaTeX section documenting datasets, hardware stack, mathematical formulation, and paired bootstrap evaluation.',
    createdAt: '2026-12-22T22:24:00+05:30',
    updatedAt: SEED_TIME,
  },
  {
    id: 'lib-08-catalog-2025-2026',
    trackId: 'track-1',
    filename: '08_Top_Papers_and_Surveys_2025_2026.md',
    title: 'Verified 2025–2026 Catalog (30 Core Papers + 3 Surveys)',
    category: 'Catalog',
    format: 'markdown',
    content: doc08Catalog,
    tags: ['Track-1', 'Catalog', '2025-2026', 'MRLS', 'Benchmarks'],
    summary:
      'Authoritative master table of 30 verified 2025–2026 papers across 4 buckets plus 3 comprehensive surveys/meta-audits.',
    createdAt: '2026-12-23T00:36:00+05:30',
    updatedAt: SEED_TIME,
  },
];
