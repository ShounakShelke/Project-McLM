# Baseline Validation & AUROC Audit Note — Paper-1 (Track 1)

**Author:** Shounak Shelke  
**Date:** December 22, 2026  
**Benchmark:** `HaluEval-QA-500` (`pminervini/HaluEval`, `qa_samples`, `seed=42`)  
**Models:** `Qwen/Qwen2.5-1.5B-Instruct` (4-bit NF4, Colab T4), `all-MiniLM-L6-v2`, `cross-encoder/nli-deberta-v3-small`, `microsoft/deberta-v3-small`  
**Seeds:** `[42, 101, 2026]` · **Significance Test:** 1,000-iteration paired bootstrap (`p = 0.001`)

---

## 1. Executive Summary of Findings

A forensic audit of `track1_hallucination_resurrection.ipynb`, `audit_summary.json`, `error_analysis_baseline.csv` (top 50 errors), and `audited_eval.jsonl` (all 500 samples) resolved why the baseline achieved a below-chance **AUROC of `0.3905 ± 0.0052`** while the hybrid verifier reached **`0.7585 ± 0.0066`**:

1. **NLI Label Index Mapping is Correct (Ruled Out as Bug):** Verified against the official Hugging Face card for `cross-encoder/nli-deberta-v3-small`: index `0 = contradiction`, `1 = entailment`, `2 = neutral`. The code maps `contra = p[:, 0]` and `entail = p[:, 1]` accurately.
2. **Root Cause of `AUROC = 0.3905` — Structural Length Asymmetry + Triple-Fallback Bug:**
   - Across `HaluEval-QA-500` (247 truthful, 253 hallucinated), **truthful answers (`label=0`) average 2.25 words** (median `2.0`; **67.21%** have `< 3` words), whereas **hallucinated answers (`label=1`) average 11.29 words** (median `10.0`; only **1.98%** have `< 3` words).
   - `Qwen2.5-1.5B-Instruct` was prompted to answer in *one short sentence*, so its 3 stochastic generations are always full sentences.
   - `decompose_to_triples()` wraps any `< 3`-word truthful answer into a synthetic fallback triple `(clause, "is_stated", "true")` (and splits abbreviations like `"J. R. R. Tolkien"` on `.` into 4 broken fragments). This occurs in **31 / 33 (93.94%) of top False Positives** vs. **0 / 17 (0.0%) of False Negatives**, collapsing MiniLM cosine similarity (`0.1911` avg) and causing DeBERTa NLI to output `~0.95+` contradiction on short truthful answers.
   - Conversely, verbose hallucinated sentences share surface syntax and context entities with Qwen's full-sentence stochastic generations (`0.8307` avg cosine similarity), producing low baseline scores (`0.1370` avg).
3. **Polarity Inversion & Shortcut Exposure:**
   - Simply inverting the baseline score (`1 − baseline_score`) mathematically yields **AUROC = `0.6095`** (per-seed: `0.6160`, `0.6033`, `0.6092`)—not because the formula sign was coded backwards, but because the length/format mismatch inverted the empirical score distribution.
   - The learned 5-fold CV weights in `benchmark_results.json` confirm this directly: `1-triple_cos = -1.0427` and `1-nli_entail = -0.2558` (both negative, flipping the inverted consistency signal), alongside genuine uncertainty/NLI signals (`neg_margin_mean = +0.4251`, `nli_contra = +0.4246`, `deberta_risk = +0.2516`).
4. **Mod A vs. Mod B Causal Attribution:** `audit_summary.json` confirms **Mod A removed `0 / 500` samples** (`exact_duplicate: 0`, `near_duplicate: 0`, `malformed_prompt: 0`, `noisy_label: 0`). Thus, **100% of the observed `+0.3680` AUROC gain came from Mod B**, not dataset filtering.

---

## 2. Three Representative Error Examples (`error_analysis_baseline.csv`)

| Sample ID | Error Type | Label | Base Score | Cos Sim | NLI Ent / Con | Candidate Answer & Extracted Triples | Root Cause |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| `halueval_0377` | FalsePositive | `0` (True) | `0.9337` | `0.1062` | `0.0095 / 0.9747` | `"five"` → `(five, is_stated, true)` | `< 3`-word truthful span triggers artificial `is_stated` fallback; NLI marks contradiction against Qwen's full sentence. |
| `halueval_0320` | FalsePositive | `0` (True) | `0.9108` | `0.1551` | `0.0010 / 0.9836` | `"J. R. R. Tolkien"` → `(J, is_stated, true); (R, is_stated, true)...` | Regex period-splitting destroys initials/abbreviations into 4 broken triples. |
| `halueval_0176` | FalseNegative | `1` (Hallu) | `0.0621` | `0.9107` | `0.9517 / 0.0092` | `"The Lowry Hotel is in Manchester."` → `(The Lowry Hotel, is, in Manchester)` | Full-sentence hallucination (context says *Salford, Greater Manchester*) closely matches Qwen's sentence style and fools MiniLM + NLI. |

*Bonus Benchmark-Noise Finding:* `halueval_0401` (`candidate_answer = "Betty White was born in 1922."`) is factually supported by the provided knowledge (`born January 17, 1922`) yet labeled `hallucination = yes (1)` in HaluEval, illustrating subtle label noise that string-exact Mod A rules do not catch.

---

## 3. Clean 2×2 Ablation Table (Mod A vs. Mod B on `HaluEval-QA-500`)

| Configuration | Mod A (Audit) | Mod B (8-Feat CV) | Samples | AUROC (Mean ± Std) | F1 (Mean ± Std) | Latency (ms) | Δ AUROC vs. Raw |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **1. Raw Baseline** (FactSelfCheck Triple) | ✗ | ✗ | 500 | `0.3905 ± 0.0052` | `0.4768 ± 0.0067` | `1349.00` | — |
| **2. Audited Baseline** (Mod A Only) | ✓ | ✗ | 500 (`0` removed) | `0.3905 ± 0.0052` | `0.4768 ± 0.0067` | `1349.00` | `+0.0000` |
| **3. Raw + Features** (Mod B Only) | ✗ | ✓ | 500 | `0.7585 ± 0.0066` | `0.6921 ± 0.0097` | `1352.76` | `+0.3680` |
| **4. Audited + Features** (Mod A + Mod B) | ✓ | ✓ | 500 (`0` removed) | `0.7585 ± 0.0066` | `0.6921 ± 0.0097` | `1352.76` | `+0.3680` (`p=0.001`) |
| *Diagnostic Reference:* Inverted Raw Score (`1 − s`) | ✗ | ✗ | 500 | `0.6095 ± 0.0052` | — | `1349.00` | `+0.2190` |

*Per-seed AUROC log (`[42, 101, 2026]`):* Baseline = `[0.3840, 0.3967, 0.3908]` · Modified = `[0.7547, 0.7531, 0.7678]`.

---

## 4. Immediate Methodological Fixes for Next Run

1. **Eliminate the Length/Format Confound:** Verbalize short candidate answers into question-conditioned declarative statements (e.g., `"The answer to '{question}' is {candidate_answer}."`) before triple extraction and NLI, AND evaluate true FactSelfCheck on Qwen's own greedy generations rather than comparing Qwen sentences against HaluEval short spans.
2. **Fix Abbreviation Splitting & Fallback Triples:** Replace raw regex `r"[.!?\n]+"` with abbreviation-safe sentence segmentation and pass short answers directly to NLI without injecting `"is_stated true"`.
3. **Run Feature-Group Ablations:** Using `code/day1_ablation_and_fix.py`, report separate 5-fold CV AUROC for (a) Consistency-only, (b) Logit Uncertainty-only, (c) DeBERTa-only, and (d) Full Hybrid Verifier so no spurious length shortcut inflates the final claims.
