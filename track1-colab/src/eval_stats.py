"""Step 3: Multi-seed metrics, 1,000-iteration paired bootstrap p-value, and McLM JSON export."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List, Optional

import numpy as np
from sklearn.metrics import f1_score, precision_score, recall_score, roc_auc_score


def compute_binary_metrics(y_true: np.ndarray, y_scores: np.ndarray, threshold: float = 0.5) -> Dict[str, float]:
    """Compute AUROC, F1, Precision, Recall safely even on small dry-run slices."""
    y_pred = (y_scores >= threshold).astype(int)
    if len(np.unique(y_true)) > 1:
        auroc = float(roc_auc_score(y_true, y_scores))
    else:
        auroc = 0.5
    f1 = float(f1_score(y_true, y_pred, zero_division=0))
    precision = float(precision_score(y_true, y_pred, zero_division=0))
    recall = float(recall_score(y_true, y_pred, zero_division=0))
    return {
        "auroc": auroc,
        "f1": f1,
        "precision": precision,
        "recall": recall,
    }


def paired_bootstrap_pvalue(
    y_true: np.ndarray,
    baseline_scores: np.ndarray,
    modified_scores: np.ndarray,
    n_bootstrap: int = 1000,
    seed: int = 42,
) -> float:
    """Two-sided / one-sided paired bootstrap test on AUROC difference (modified > baseline).

    Uses 1,000 resamples with replacement over aligned samples; returns the proportion of
    bootstrap replicates where modified AUROC <= baseline AUROC (p-value against H0: mod <= base).
    """
    n = len(y_true)
    if n == 0 or len(np.unique(y_true)) < 2:
        return 1.0

    rng = np.random.default_rng(seed)
    non_better = 0
    valid_iters = 0

    for _ in range(n_bootstrap):
        idx = rng.integers(0, n, size=n)
        yt = y_true[idx]
        if len(np.unique(yt)) < 2:
            continue
        valid_iters += 1
        auc_base = roc_auc_score(yt, baseline_scores[idx])
        auc_mod = roc_auc_score(yt, modified_scores[idx])
        if auc_mod <= auc_base:
            non_better += 1

    if valid_iters == 0:
        return 1.0
    p_val = (non_better + 1.0) / (valid_iters + 1.0)
    return float(round(min(1.0, max(0.0, p_val)), 4))


def aggregate_seed_runs(
    seed_metrics: List[Dict[str, float]],
    run_name: str,
    p_value_vs_baseline: Optional[float] = None,
) -> Dict:
    """Aggregate per-seed metrics into exact Project McLM benchmark_results.json run entry."""
    aurocs = [m["auroc"] for m in seed_metrics]
    f1s = [m["f1"] for m in seed_metrics]
    precisions = [m["precision"] for m in seed_metrics]
    recalls = [m["recall"] for m in seed_metrics]
    latencies = [m["latency_ms"] for m in seed_metrics]

    entry: Dict = {
        "name": run_name,
        "auroc_mean": round(float(np.mean(aurocs)), 4),
        "auroc_std": round(float(np.std(aurocs, ddof=0)), 4),
        "f1_mean": round(float(np.mean(f1s)), 4),
        "f1_std": round(float(np.std(f1s, ddof=0)), 4),
        "precision": round(float(np.mean(precisions)), 4),
        "recall": round(float(np.mean(recalls)), 4),
        "latency_ms": round(float(np.mean(latencies)), 2),
    }
    if p_value_vs_baseline is not None:
        entry["p_value_vs_baseline"] = round(float(p_value_vs_baseline), 4)
    return entry


def export_benchmark_results(
    output_path: Path,
    paper_id: str,
    dataset_label: str,
    seeds: List[int],
    baseline_run: Dict,
    modified_run: Dict,
) -> Path:
    """Write benchmark_results.json matching Project McLM's exact import schema."""
    payload = {
        "paper_id": paper_id,
        "dataset": dataset_label,
        "seeds": seeds,
        "runs": [baseline_run, modified_run],
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    return output_path
