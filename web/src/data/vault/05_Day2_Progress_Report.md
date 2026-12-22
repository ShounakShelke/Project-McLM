# Day 2 Progress Report — Paper-1 (Track 1: LLM Hallucinations)

**Date:** Tuesday, December 22, 2026  
**Sprint Phase:** Day 2 — Literature Survey, Research Gaps, Methodology & McLM Pipeline Design  
**Output Folder:** `/Users/shounak17/Downloads/Paper-T2/`

---

## 1. What Was Completed Today (Day 2)

1. **Curated 37 Verified Papers & Surveys (`02_Papers_and_Surveys_Master_List.md`):**
   - Collected **32 core papers** across 4 structured buckets: Self-Consistency & Fact-Level (10), Uncertainty & Internal States (9), NLI & KG-Grounded (7), and Benchmarks (6), plus **5 comprehensive surveys** (including all 3 anchor links: `FactSelfCheck 2503.17229`, `HalluLens ACL 2025`, and `Alansari & Luqman 2510.06265`).
   - Logged all mentor-requested attributes for every paper: Year/Venue, Verified URL, Core Signal, External KB requirement, Compute/Latency, Datasets, Main Metric, and Key Limitation.
2. **Drafted Publication-Ready Literature Survey (`03_Literature_Survey_Draft.md` & `.tex`):**
   - Produced both Markdown and compile-ready ACL/EMNLP LaTeX drafts with taxonomy, 4-bucket comparative analysis, `booktabs` synthesis table, research gaps, and 34 formatted citations.
3. **Ranked Top 10 Research Gaps & Finalized Problem/Methodology (`04_Top10_Gaps_Novelty_Methodology.md`):**
   - Locked our primary research focus: **Uncertainty-Aware Fact-Level Hallucination Verification for 4-Bit Quantized SLMs**, directly connecting our Day 1 forensic discovery (length shortcuts + `is_stated` collapse) to the 2024–2026 literature (`HalluLens`, `RAGTruth`, `MiniCheck`, `FactSelfCheck`, `arXiv:2606.02628`).
4. **Inspected Project McLM Codebase & Engineered the Antigravity Master Prompt (`06_Antigravity_Master_Prompt.md`):**
   - Inspected `Project McLM/web/src/types.ts` and `storage/db.ts` (React + Vite + Tailwind + Supabase, deployed on GitHub Pages) to craft a single zero-API, client-side Antigravity prompt that seeds all 37 papers/surveys AND builds a deterministic Literature Survey + Report Generation Pipeline inside Project McLM.
5. **Built Interactive S1 Template Explainer (`01_Day2_LitSurvey_Explainer_S1.html`):**
   - Uses your saved **S1 Template** (Project McLM Light/Dark theme, Vanta.js NET mesh, GSAP reveals, Lenis smooth scroll) with from-scratch IRL analogies, interactive 37-paper filterable explorer, Top 10 gaps, and a non-repeating quiz.

---

## 2. What YOU Need to Do Next (Action Checklist)

- [ ] **Step 1 (15 mins) — Zotero Import:** Create collection `Paper1_Hallucinations` in Zotero and add the 3 anchor PDFs (already in your Google Drive `Track-1` folder) + top 12–15 papers from `02_Papers_and_Surveys_Master_List.md` using their arXiv IDs / DOIs via Zotero's Magic Wand tool.
- [ ] **Step 2 (20 mins) — Run Antigravity on Project McLM:** Open `/Users/shounak17/Documents/Projects/Project McLM` in Antigravity, paste `06_Antigravity_Master_Prompt.md`, let it add the 37 papers/surveys + the client-side **Literature Survey & Report Builder**, test locally (`npm run dev`), and push to GitHub Pages.
- [ ] **Step 3 (30 mins) — Run Fixed Ablation in Colab:** Paste `Paper-T1/code/day1_ablation_and_fix.py` into your Track-1 Colab notebook to record the clean **Feature-Group Ablation** (Consistency-only vs. Uncertainty-only vs. DeBERTa-only vs. Full) and **Verbalized Triple Baseline** numbers.
- [ ] **Step 4 (Thu–Fri) — Lock Proposal & Timeline:** Export `03_Literature_Survey_Draft.tex` via Overleaf as `Literature_Survey_Paper1.pdf` so it is ready to attach to Monday's mentor email!

---

## 3. Readiness Status Toward Mentor's 6 Items (Monday Dec 28 Email)

| Mentor Requirement | Status | Artifact Ready |
| :--- | :---: | :--- |
| #1 Detailed Literature Survey & Comparative Analysis | **95% Done** | `02_Papers_and_Surveys_Master_List.md`, `03_Literature_Survey_Draft.md/.tex` |
| #2 Research Gaps & Potential Novelty | **95% Done** | `04_Top10_Gaps_Novelty_Methodology.md` |
| #3 Validate Baseline & Investigate Low AUROC (`0.3905`) | **100% Done** | `Paper-T1/01_Baseline_Validation_Note.md` |
| #4 Complete Experimental Methodology & Protocol | **75% Done** | Drafted in `04_...md`; finalize after Colab ablation run |
| #5 Multi-Dataset & Multi-LLM Extension Plan | **90% Done** | 4 datasets × 4 quantized LLMs specified in `04_...md` |
| #6 Preliminary Research Proposal + Sem VIII Timeline | **Pending (Sun)** | Ready to assemble from Day 1 + Day 2 outputs |
