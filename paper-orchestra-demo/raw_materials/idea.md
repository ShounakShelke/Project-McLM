# FactSelfCheck & Lightweight Hallucination Auditing

- **Paper Code:** Paper-1
- **Track:** Track 1 — LLM Hallucinations
- **Status:** Writing
- **Target Venue:** EMNLP / ACL / COLING
- **Paper / arXiv URL:** https://arxiv.org/abs/2405.00000
- **Benchmark:** HaluEval-QA-500 (Raw vs Audited)

## Dataset & Auditing Notes
We evaluate on a 500-sample deterministic slice of `pminervini/HaluEval` (`audited_eval.jsonl`).
Our Mod A auditing pipeline removes:
- Exact and near-duplicate prompts
- Malformed prompts (short length, encoding artifacts, HTML noise)
- Contradictory label pairs

In the preview run (`track1-colab/benchmark_results.json`), auditing removed 18 noisy samples (500 raw -> 482 audited).

## Methodology & Idea Notes
We resurrect the **FactSelfCheck** triple-consistency baseline using `Qwen/Qwen2.5-1.5B-Instruct` (4-bit NF4 on Colab T4):
1. Generate 1 greedy + 3 stochastic (`temp=0.7`) answers per question.
2. Decompose claims into atomic `(subject, relation, object)` triples.
3. Score consistency via `sentence-transformers/all-MiniLM-L6-v2` cosine similarity + NLI entailment (`cross-encoder/nli-deberta-v3-small`).

**Controlled Modification (Mod B — Hybrid Verifier):**
Combine triple-consistency scores with greedy-decoding **token-level predictive entropy** (`-sum p log p`), **top-2 logit margin** (`z_(1) - z_(2)`), and `microsoft/deberta-v3-small` alignment features inside a 5-fold stratified CV logistic meta-verifier.

## Experimental Log (`benchmark_results.json`)
Replace the placeholder metrics below with the real `benchmark_results.json` exported from Google Colab T4:
```json
{
  "paper_id": "track1-paper1",
  "dataset": "HaluEval-QA-500 (Raw vs Audited)",
  "seeds": [42, 101, 2026],
  "model": "Qwen/Qwen2.5-1.5B-Instruct (4-bit NF4)",
  "hardware": "Google Colab (Tesla T4)",
  "samples_raw": 500,
  "samples_audited": 482,
  "samples_removed": 18,
  "bootstrap_iterations": 1000,
  "runs": [
    {
      "name": "Baseline (FactSelfCheck Triple)",
      "auroc_mean": 0.0,
      "auroc_std": 0.0,
      "f1_mean": 0.0,
      "f1_std": 0.0,
      "precision": 0.0,
      "recall": 0.0,
      "latency_ms": 0.0
    },
    {
      "name": "Modified (Audited + Logit-Entropy + DeBERTa)",
      "auroc_mean": 0.0,
      "auroc_std": 0.0,
      "f1_mean": 0.0,
      "f1_std": 0.0,
      "precision": 0.0,
      "recall": 0.0,
      "latency_ms": 0.0,
      "p_value_vs_baseline": 0.0
    }
  ]
}
```

## Run with PaperOrchestra
From your cloned `paper-orchestra` repository:
```bash
python paper_writing_cli.py \
  --raw_materials_dir "/Users/shounak17/Documents/Projects/Project McLM/paper-orchestra-demo/raw_materials" \
  --latex_template_dir templates/cvpr2025 \
  --output_dir ./outputs/track1-paper1 \
  --use_plotting true
```
