import type { JournalEntry } from '../types';

export const TRACK1_JOURNALS_DEC_2026: JournalEntry[] = [
  {
    id: 'journal-2026-12-20',
    title: 'Track-1 Baseline Resurrection & Mentor Direction Alignment (Paper-1 Kickoff)',
    timestamp: '2026-12-20T18:30:00+05:30',
    tags: ['Track-1', 'HaluEval', 'Qwen2.5-1.5B', 'Mentor-Review', 'Paper-1'],
    notes:
      'Completed initial Colab T4 execution (track1_hallucination_resurrection.ipynb) on HaluEval-QA-500 (pminervini/HaluEval, seed=42, 253 hallucinated / 247 truthful) using Qwen/Qwen2.5-1.5B-Instruct (4-bit NF4, fp16), all-MiniLM-L6-v2, cross-encoder/nli-deberta-v3-small, and microsoft/deberta-v3-small. Recorded 3-seed ([42, 101, 2026]) Baseline AUROC 0.3905 ± 0.0052 (F1 0.4768, 1349.00 ms) vs. Mod A+B Hybrid Verifier AUROC 0.7585 ± 0.0066 (F1 0.6921, 1352.76 ms, +3.76 ms overhead, 1,000-iter paired bootstrap p = 0.001). Received mentor email approving focus on LLM hallucination detection & fact-level verification + integrating uncertainty estimation and knowledge-grounded verification, with 6 pre-finalization tasks before Monday Dec 28.',
    problem:
      'Raw FactSelfCheck triple baseline yielded a below-chance AUROC of 0.3905, requiring immediate validation before finalizing the research problem.',
    solution:
      'Scoped a 6-day sprint (Tue Dec 22 – Sun Dec 27) starting with Day 1 forensic baseline audit, Day 2 literature survey & gap analysis, and Day 3–5 methodology/proposal packaging.',
    futureNote:
      'Inspect error_analysis_baseline.csv and audit_summary.json first thing on Day 1 to diagnose whether 0.3905 is an NLI label bug, score inversion, or dataset artifact.',
    images: [],
    audioNotes: [],
    links: [
      {
        id: 'j20-fsc',
        label: 'FactSelfCheck (EACL 2026 Findings)',
        url: 'https://aclanthology.org/2026.findings-eacl.296/',
      },
    ],
    updatedAt: '2026-12-20T18:30:00+05:30',
  },
  {
    id: 'journal-2026-12-21',
    title: 'Day 1 Forensic Audit: Root Cause of 0.3905 AUROC & Mod A vs. Mod B Attribution',
    timestamp: '2026-12-21T21:00:00+05:30',
    tags: ['Day-1', 'Forensic-Audit', 'AUROC-Debug', 'ModA-vs-ModB', 'S1-Template'],
    notes:
      'Audited all 50 rows of error_analysis_baseline.csv, all 500 rows of audited_eval.jsonl, audit_summary.json, and benchmark_results.json. Verified cross-encoder/nli-deberta-v3-small label order ([0: contradiction, 1: entailment, 2: neutral]) is 100% correct in code. Discovered the true root cause: severe HaluEval-QA length asymmetry (2.25 words mean for truthful, 67.21% < 3 words, vs. 11.29 words for hallucinated, 1.98% < 3 words) combined with the <3-word triple fallback (clause, "is_stated", "true"), which triggered in 31/33 (93.94%) of top False Positives (halueval_0377 "five", halueval_0320 "J. R. R. Tolkien" split on ".") vs. 0/17 False Negatives. Also found benchmark label noise (halueval_0401 "Betty White was born in 1922." labeled hallucinated). Confirmed audit_summary.json removed 0/500 samples, proving 100% of the +0.3680 gain came from Mod B (and 1-triple_cos = -1.0427 flipped the inverted signal). Built 01_Baseline_Validation_Note.md, code/day1_ablation_and_fix.py, and reusable S1_Template.html.',
    problem:
      'Raw baseline AUROC (0.3905) was inverted by short-answer is_stated triple collapse and HaluEval length asymmetry; Logistic Regression partially exploited that length shortcut via negative 1-triple_cos weight (-1.0427).',
    solution:
      'Wrote day1_ablation_and_fix.py implementing question-conditioned short-answer verbalization, abbreviation-safe sentence splitting (_ABBREV_RE), and clean feature-group ablations (Consistency-only vs. Uncertainty-only vs. DeBERTa-only vs. Full).',
    futureNote:
      'Run day1_ablation_and_fix.py in Colab T4 and extend evaluation to natural non-synthetic benchmarks (RAGTruth, HalluLens, HalluEntity) that do not have HaluEval’s length bias.',
    images: [],
    audioNotes: [],
    links: [
      {
        id: 'j21-hl',
        label: 'HalluLens (ACL 2025)',
        url: 'https://aclanthology.org/2025.acl-long.1176/',
      },
    ],
    updatedAt: '2026-12-21T21:00:00+05:30',
  },
  {
    id: 'journal-2026-12-22',
    title: 'Day 2: 2025–2026 Literature Survey (30 Papers + 3 Surveys), Top 10 Gaps & Complete Experimental Protocol',
    timestamp: '2026-12-22T23:55:00+05:30',
    tags: ['Day-2', 'Lit-Survey', '2025-2026', 'Research-Gaps', 'Methodology', 'Overleaf'],
    notes:
      'Curated and verified 30 core 2025–2026 papers + 3 2025–2026 surveys (08_Top_Papers_and_Surveys_2025_2026.md) spanning ACL 2025/2026, EMNLP 2025/2026, EACL 2026, NeurIPS 2025, ICLR 2026, ICML 2026, and TMLR 2025 — anchored by MRLS-01 FactSelfCheck (EACL 2026 Findings), MRLS-02 LUMINA (ICLR 2026), MRLS-03 EAEV (ACL 2026 Findings), MRLS-04 4-Bit NF4 Head-to-Head (arXiv 2026), MRLS-05 Tokens to Semantics (arXiv 2026), MRLS-06 HARP (ICLR 2026), MRLS-07 HaMI (NeurIPS 2025), and Surveys MRLS-S1 Alansari & Luqman (2510.06265) + MRLS-S2 Meta-Audit (2610.38520). Ranked the Top 10 research gaps, locked Paper-1’s novel thesis (Uncertainty-Aware Fact-Level Hallucination Verification for 4-Bit Quantized SLMs), and authored the complete standalone Experimental Methodology, Dataset & Evaluation Protocol plus Overleaf-ready Literature Survey drafts.',
    problem:
      'Needed to unify all research outputs, 2025–2026 Track-1 papers, Colab notebooks, and an Overleaf-style .tex/.md editing & PDF/DOCX viewing pipeline inside Project McLM without any paid LLM API.',
    solution:
      'Designed Project McLM v2.0 with Track-1 2025–2026 seeding, 6 Colab-ready notebooks in ./notebooks/, a zero-API Literature Survey CRUD pipeline, an Overleaf-style 3-pane LaTeX Studio with live client-side PDF/DOCX compilation, a Drafts Library, and Guest-vs-Shounak RBAC.',
    futureNote:
      'Next step (Day 3): draft the preliminary Semester VIII Research Proposal + semester-wise timeline and prepare the Monday, Dec 28 email to mentor with Overleaf PDF attachments.',
    images: [],
    audioNotes: [],
    links: [
      {
        id: 'j22-lumina',
        label: 'LUMINA (ICLR 2026)',
        url: 'https://arxiv.org/abs/2509.21875',
      },
      {
        id: 'j22-survey',
        label: 'Alansari & Luqman Survey (2026)',
        url: 'https://arxiv.org/abs/2510.06265',
      },
    ],
    updatedAt: '2026-12-22T23:55:00+05:30',
  },
];
