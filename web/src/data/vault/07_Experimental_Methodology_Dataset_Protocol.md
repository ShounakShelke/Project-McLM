# Complete Experimental Methodology, Dataset Details & Evaluation Protocol — Paper-1 (Track 1)

**Author:** Shounak Shelke  
**Track:** Track 1 — LLM Hallucination Detection & Fact-Level Verification (Uncertainty Estimation + Knowledge-Grounded Verification)  
**Date:** December 22, 2026  
**Status:** Verified Current Baseline (`HaluEval-QA-500`) + Upgraded Multi-Dataset / Multi-LLM Protocol

---

## 1. Research Alignment with Mentor Feedback

This protocol directly addresses all four pre-finalization requirements:
1. **Focused Scope:** Exclusively targets **LLM hallucination detection & fact-level verification**, integrating **grey-box uncertainty estimation** (predictive entropy + top-2 logit margin) with **knowledge/NLI-grounded verification** (`DeBERTa-v3` NLI + verbalized `(subject, relation, object)` triples).
2. **Traceability:** Every metric, hyperparameter, prompt template, and seed below matches the executed Colab notebook (`track1_hallucination_resurrection.ipynb`) and verified outputs (`benchmark_results.json`, `audit_summary.json`, `audited_eval.jsonl`, `error_analysis_baseline.csv`).

---

## 2. Dataset Details & Mod A Auditing Protocol

### 2.1 Primary Evaluated Slice (Current Baseline)
- **Source:** `pminervini/HaluEval` (`qa_samples`, `split="data"`), deterministically shuffled with `seed=42`, first `n = 500` samples.
- **Schema:** `(knowledge, question, answer, hallucination)` mapped to binary labels: `yes → 1` (hallucinated), `no → 0` (truthful).
- **Exact Class Balance (`audited_eval.jsonl`):** `253` hallucinated (`50.6%`) vs. `247` truthful (`49.4%`).
- **Measured Length Distribution (Forensic Audit Finding):**
  - Truthful (`label = 0`): mean **2.25 words**, median **2.0 words** (range `1–12`); **67.21%** (`166/247`) have `< 3` words.
  - Hallucinated (`label = 1`): mean **11.29 words**, median **10.0 words** (range `1–46`); only **1.98%** (`5/253`) have `< 3` words.

### 2.2 Mod A — Deterministic Dataset Audit Rules
All 500 samples pass through `audit_dataset()` (saved to `audited_eval.jsonl` and logged in `audit_summary.json`):
1. **Malformed Prompt Filter:** Reject if question has `< 4` word tokens, contains `\ufffd` UTF-8 corruption, contains HTML tags (`<[^>]+>`), or has empty `knowledge` / `candidate_answer`.
2. **Contradictory Label Filter:** Reject if normalized `candidate_answer == reference_answer` (when distinct from `knowledge`) yet `label == 1`, or if identical `(question, candidate_answer)` SHA-256 hashes carry conflicting labels.
3. **Deduplication Filter:** Reject exact `(question, candidate_answer)` SHA-256 duplicates and near-duplicate questions with token Jaccard similarity $\ge 0.90$.
- **Verified `HaluEval-QA-500` Result (`audit_summary.json`):** `raw_count = 500`, `audited_count = 500`, `removed_count = 0` (`0` exact duplicates, `0` near duplicates, `0` malformed, `0` noisy labels). *Note:* String-exact rules did not catch semantic label noise such as `halueval_0401`, motivating an NLI-assisted audit flag in Phase 2.

### 2.3 Extended Multi-Dataset Suite (Phase 2)
| Dataset | Hallucination Type | Natural vs. Synthetic | Size / Split | Why Included |
| :--- | :--- | :---: | :--- | :--- |
| **HaluEval-QA** (Li et al., 2023) | Intrinsic QA | Synthetic | 500 → 2,000 | Controlled baseline + verbalized length-control check |
| **RAGTruth** (Niu et al., ACL 2024) | Intrinsic RAG | **Natural** | 1,000 (QA + Sum) | Eliminates HaluEval length shortcuts; real LLM errors |
| **HalluLens** (Bang et al., ACL 2025) | Intrinsic + Extrinsic | **Dynamic** | 500–1,000 | Disentangles hallucination from factuality; zero leakage |
| **TruthfulQA / FEVER** | Extrinsic / KB Fact | Curated | 500 each | Stress-tests uncertainty vs. KG/NLI grounding |

---

## 3. Hardware, Software & Model Stack

- **Compute Environment:** Google Colab **Tesla T4 GPU** (`15,360 MiB` VRAM), `PyTorch 2.14.1+cu130`, `transformers >= 4.44.0`, `bitsandbytes >= 0.43.0`, `sentence-transformers >= 3.0.0`, `scikit-learn >= 1.5.0`.
- **Generator LLM (Current):** `Qwen/Qwen2.5-1.5B-Instruct` loaded in **4-bit NF4** (`bnb_4bit_quant_type="nf4"`, `bnb_4bit_use_double_quant=True`, `bnb_4bit_compute_dtype=torch.float16`, `max_length=384`, `max_new_tokens=48`, batch size `8`).
- **Extended LLM Ladder (Phase 2):** `meta-llama/Llama-3.2-3B-Instruct`, `Qwen/Qwen2.5-7B-Instruct`, `mistralai/Mistral-7B-Instruct-v0.3` (all 4-bit NF4 on Colab T4/L4).
- **Verification Encoders:**
  - Dense Embedding: `sentence-transformers/all-MiniLM-L6-v2` (384-dim normalized embeddings, batch size `128`).
  - Cross-Encoder NLI: `cross-encoder/nli-deberta-v3-small` (batch size `64`; verified Hugging Face `id2label`: `0 = contradiction`, `1 = entailment`, `2 = neutral`).
  - Contextual Alignment: `microsoft/deberta-v3-small` (`[CLS]` cosine similarity between `(question + knowledge)` and `candidate_answer`, batch size `32`).

### Exact Chat Prompt Template
- **System:** `"Answer the question concisely and factually in one short sentence using the provided context."`
- **User:** `"Context: {knowledge}\nQuestion: {question}\nAnswer:"`

---

## 4. Complete Algorithmic Methodology (Baseline vs. Mod B vs. Upgraded)

### 4.1 Baseline — FactSelfCheck Triple Consistency
1. Generate **1 greedy** response (`do_sample=False`, cached across seeds) and **3 stochastic** responses (`do_sample=True, temperature=0.7, top_p=0.9, num_return_sequences=3`).
2. Decompose `candidate_answer` into `(subject, relation, object)` triples $T = \{t_1, \dots, t_m\}$.
3. Compute max-pooled cosine similarity against the 3 stochastic samples:
   $$s_{\text{cos}} = \frac{1}{|T|} \sum_{t \in T} \max_{j \in \{1,2,3\}} \cos\big(\mathbf{e}(t), \mathbf{e}(g_j)\big)$$
4. Compute mean NLI contradiction $p_C$ (`probs[:, 0]`) and entailment $p_E$ (`probs[:, 1]`) across all `(stochastic_sample, triple)` pairs.
5. Aggregate raw baseline hallucination risk:
   $$s_{\text{base}} = \text{clip}\!\left(0.55\,(1 - s_{\text{cos}}) + 0.45\,\frac{1 - p_E + p_C}{2},\; 0,\; 1\right)$$

### 4.2 Mod B — Hybrid Uncertainty + Knowledge-Grounded Verifier (8 Features)
During the single greedy decoding pass (`output_scores=True`), extract token-level uncertainty at zero extra LLM-call cost:
- **Predictive Entropy:** $H_t = -\sum_{v \in V} p_t(v) \log p_t(v)$ → aggregated as `entropy_mean` and `entropy_max`.
- **Top-2 Logit Margin:** $M_t = z_{t,(1)} - z_{t,(2)}$ → aggregated as `-margin_mean` and `-margin_min`.
- **DeBERTa Grounding Risk:**
  $$r_{\text{deb}} = 0.5 \cdot \frac{1 - \cos(\mathbf{h}_{\text{CLS}}(Q+C), \mathbf{h}_{\text{CLS}}(R))}{2} + 0.5 \cdot \big(0.7\,p_C + 0.3\,(1 - p_E)\big)$$
- **8-Feature Vector $\mathbf{x} \in \mathbb{R}^8$:**
  `[1 - triple_cos, 1 - nli_entail, nli_contra, entropy_mean, entropy_max, -margin_mean, -margin_min, deberta_risk]`
- **Classifier:** `Pipeline([StandardScaler(), LogisticRegression(C=1.0, max_iter=1000)])` evaluated strictly via out-of-fold **5-fold Stratified Cross-Validation**.

### 4.3 Upgraded Protocol (Fixing Day 1 Audit Findings)
1. **Length-Controlled Verbalization & Abbreviation Protection (`day1_ablation_and_fix.py`):** Wrap `< 4`-word spans into `"The answer to '{Q}' is {A}."` and protect abbreviations (`J. R. R. Tolkien`) before triple splitting, removing the `is_stated` false-positive collapse (`31/33` top FPs) and eliminating the `-1.0427` length shortcut.
2. **Direct Context-Claim NLI Grounding:** Verify each verbalized triple directly against `knowledge` (intrinsic check) AND against stochastic samples (extrinsic consistency), plus entity-overlap checking for subtle swaps (e.g., *Salford* vs. *Manchester*).
3. **Adaptive Uncertainty Gating:** Trigger `K=3` stochastic sampling only when greedy entropy exceeds threshold $\tau$, mapping the **Latency vs. AUROC Pareto curve** (`K=0, 1, 3, 5`).

---

## 5. Statistical Evaluation & Reproducibility Protocol

- **Multi-Seed Aggregation:** Run all stochastic generation and 5-fold CV splits across **3 fixed seeds: `[42, 101, 2026]`**.
- **Metrics Reported:** `AUROC (mean ± std)`, `F1 @ 0.5 (mean ± std)`, `Precision`, `Recall`, `Balanced Accuracy`, `ECE` (Phase 2), and `Latency (ms/sample)`.
- **Significance Test:** **1,000-iteration paired bootstrap** over aligned out-of-fold predictions across all 3 seeds:
  $$p = \frac{1 + \sum_{b=1}^{1000} \mathbb{I}\!\left(\text{AUROC}_{\text{mod}}^{(b)} \le \text{AUROC}_{\text{base}}^{(b)}\right)}{1000 + 1}$$

### Verified Experimental Snapshot (`benchmark_results.json`)
| Run | Seed 42 AUROC | Seed 101 AUROC | Seed 2026 AUROC | Mean AUROC ± Std | Mean F1 ± Std | Precision | Recall | Latency (ms) | Bootstrap $p$ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Baseline (Raw / Mod A)** | `0.3840` | `0.3967` | `0.3908` | `0.3905 ± 0.0052` | `0.4768 ± 0.0067` | `0.4429` | `0.5165` | `1349.00` | — |
| **Modified (Mod B, 8-feat CV)** | `0.7547` | `0.7531` | `0.7678` | `0.7585 ± 0.0066` | `0.6921 ± 0.0097` | `0.6899` | `0.6943` | `1352.76` | **`0.001`** |

*Learned CV Feature Weights (Seed 2026):* `1-triple_cos: -1.0427`, `1-nli_entail: -0.2558`, `nli_contra: +0.4246`, `entropy_mean: -0.3913`, `entropy_max: -0.2469`, `neg_margin_mean: +0.4251`, `neg_margin_min: +0.1451`, `deberta_risk: +0.2516`.

### Mandatory Ablation Matrix (To Run Before Final Submission)
1. **Component Ablation:** Consistency-only (3 feats) vs. Uncertainty-only (4 feats) vs. Grounding-only (1 feat) vs. Uncertainty + Grounding (5 feats, shortcut-free) vs. Full 8-feature Hybrid.
2. **Verbalization Ablation:** Raw triple splitter vs. Verbalized + abbreviation-safe triple splitter.
3. **Zero-Shot Transfer:** Train on `HaluEval-QA` → evaluate zero-shot on `RAGTruth` and `HalluLens`.
