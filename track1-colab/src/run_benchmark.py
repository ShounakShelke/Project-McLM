"""CLI orchestrator for Track 1: Resurrection, Mod A (Audit), Mod B (Hybrid Verifier), and Multi-Seed Stats."""

from __future__ import annotations

import argparse
import json
import time
from dataclasses import asdict
from pathlib import Path
from typing import Dict, List

import numpy as np

from .config import PipelineConfig, get_device_summary
from .data_audit import audit_dataset, load_eval_slice
from .eval_stats import (
    aggregate_seed_runs,
    compute_binary_metrics,
    export_benchmark_results,
    paired_bootstrap_pvalue,
)
from .fact_self_check import (
    HFFactSelfCheckEngine,
    SampleFeatures,
    SmokeFactSelfCheckEngine,
    export_baseline_errors,
)
from .hybrid_verifier import run_cv_hybrid_verifier


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Track 1 Hallucination Resurrection & Modification Pipeline")
    parser.add_argument("--dry_run", action="store_true", help="Run 32-sample fast check (<60s)")
    parser.add_argument("--dataset", choices=["halueval_qa", "truthfulqa"], default="halueval_qa")
    parser.add_argument("--sample_size", type=int, default=500)
    parser.add_argument("--seeds", type=int, nargs="+", default=[42, 101, 2026])
    parser.add_argument("--output_dir", type=str, default=None)
    parser.add_argument("--backend", choices=["auto", "hf", "smoke"], default="auto")
    parser.add_argument("--offline", action="store_true", help="Skip HF dataset downloads and use built-in slice")
    return parser.parse_args()


def _select_backend(requested: str, dry_run: bool, device_info: Dict) -> str:
    if requested != "auto":
        return requested
    # On Colab/Kaggle CUDA GPUs use full HuggingFace Qwen2.5-1.5B-Instruct (4-bit NF4).
    # On local MacBook Air M5 / CPU dry-runs, default to lightweight smoke engine unless --backend hf is set.
    if device_info.get("cuda"):
        return "hf"
    if dry_run:
        return "smoke"
    return "hf"


def main() -> None:
    t_start = time.perf_counter()
    args = parse_args()
    cfg = PipelineConfig(
        dataset_name=args.dataset,
        sample_size=args.sample_size,
        dry_run=args.dry_run,
        seeds=args.seeds,
        backend=args.backend,
        output_dir=args.output_dir,
    )
    out_root = cfg.root_path
    device_info = get_device_summary()
    active_backend = _select_backend(cfg.backend, cfg.dry_run, device_info)

    print("=== Project McLM | Track 1 Pipeline ===")
    print(f"Output Root : {out_root}")
    print(f"Device Info : {device_info}")
    print(f"Backend     : {active_backend} (dry_run={cfg.dry_run}, n={cfg.effective_size})")
    print(f"Seeds       : {cfg.seeds}")

    # 1. Load deterministic raw slice
    raw_samples = load_eval_slice(
        dataset_name=cfg.dataset_name,
        sample_size=cfg.effective_size,
        cache_dir=out_root / "cache",
        allow_hf_download=not (args.offline or active_backend == "smoke"),
        seed=42,
    )
    print(f"[1/4] Loaded {len(raw_samples)} raw samples ({cfg.dataset_name}).")

    # 2. Mod A: Dataset Audit -> audited_eval.jsonl
    audited_samples, audit_summary = audit_dataset(raw_samples, output_dir=out_root)
    audited_ids = {s.sample_id for s in audited_samples}
    print(
        f"[2/4] Dataset Audit complete: {audit_summary['audited_count']}/{audit_summary['raw_count']} kept "
        f"(removed {audit_summary['removed_count']})."
    )

    # 3. Run Baseline (Raw) and Modified (Audited + Hybrid) across seeds
    baseline_seed_metrics: List[Dict[str, float]] = []
    modified_seed_metrics: List[Dict[str, float]] = []

    aligned_true: List[np.ndarray] = []
    aligned_base_scores: List[np.ndarray] = []
    aligned_mod_scores: List[np.ndarray] = []
    first_seed_raw_features: List[SampleFeatures] = []

    for seed_idx, seed in enumerate(cfg.seeds):
        print(f"\n--- Seed {seed} ({seed_idx + 1}/{len(cfg.seeds)}) ---")
        if active_backend == "hf":
            engine = HFFactSelfCheckEngine(
                generator_model=cfg.generator_model,
                embed_model=cfg.embed_model,
                nli_model=cfg.nli_model,
                max_new_tokens=cfg.max_new_tokens,
                num_stochastic=cfg.num_stochastic_samples,
                stochastic_temp=cfg.stochastic_temp,
                seed=seed,
            )
        else:
            engine = SmokeFactSelfCheckEngine(seed=seed, num_stochastic=cfg.num_stochastic_samples)

        raw_features = engine.evaluate_samples(raw_samples)
        if seed_idx == 0:
            first_seed_raw_features = raw_features
            err_csv = export_baseline_errors(
                raw_features,
                output_path=out_root / "error_analysis_baseline.csv",
                top_k=50,
            )
            print(f"[step1] Exported baseline error analysis -> {err_csv}")

        # Checkpoint raw features per seed
        ckpt_path = out_root / "checkpoints" / f"raw_features_seed{seed}.jsonl"
        ckpt_path.write_text(
            "\n".join(json.dumps(asdict(f), ensure_ascii=False) for f in raw_features) + "\n",
            encoding="utf-8",
        )

        # Baseline metrics on raw slice
        y_raw = np.array([f.label for f in raw_features], dtype=np.int64)
        s_raw = np.array([f.baseline_hallucination_score for f in raw_features], dtype=np.float64)
        base_m = compute_binary_metrics(y_raw, s_raw)
        base_m["latency_ms"] = float(np.mean([f.latency_ms for f in raw_features]))
        baseline_seed_metrics.append(base_m)

        # Mod A + Mod B on audited subset (reusing generated features for shared sample_ids)
        audited_features = [f for f in raw_features if f.sample_id in audited_ids]
        oof_probs, verifier_ms, cv_meta = run_cv_hybrid_verifier(
            audited_features,
            n_folds=cfg.n_folds,
            seed=seed,
            deberta_model=cfg.deberta_model,
            use_hf_deberta=(active_backend == "hf"),
        )
        y_aud = np.array([f.label for f in audited_features], dtype=np.int64)
        mod_m = compute_binary_metrics(y_aud, oof_probs)
        mod_m["latency_ms"] = float(np.mean([f.latency_ms for f in audited_features])) + verifier_ms
        modified_seed_metrics.append(mod_m)

        # Save aligned scores on audited subset for paired bootstrap comparison
        s_base_aligned = np.array([f.baseline_hallucination_score for f in audited_features], dtype=np.float64)
        aligned_true.append(y_aud)
        aligned_base_scores.append(s_base_aligned)
        aligned_mod_scores.append(oof_probs)

        print(
            f"[seed {seed}] Baseline AUROC={base_m['auroc']:.4f} F1={base_m['f1']:.4f} | "
            f"Modified AUROC={mod_m['auroc']:.4f} F1={mod_m['f1']:.4f} (CV folds={cv_meta['n_folds']})"
        )

    # 4. 1,000-iteration paired bootstrap p-value & export benchmark_results.json
    y_boot = np.concatenate(aligned_true)
    base_boot = np.concatenate(aligned_base_scores)
    mod_boot = np.concatenate(aligned_mod_scores)
    p_val = paired_bootstrap_pvalue(
        y_true=y_boot,
        baseline_scores=base_boot,
        modified_scores=mod_boot,
        n_bootstrap=cfg.bootstrap_iters,
        seed=42,
    )

    dataset_tag = (
        f"HaluEval-QA-{'32-DryRun' if cfg.dry_run else cfg.sample_size} (Raw vs Audited)"
        if cfg.dataset_name == "halueval_qa"
        else f"TruthfulQA-{'32-DryRun' if cfg.dry_run else cfg.sample_size} (Raw vs Audited)"
    )

    baseline_run = aggregate_seed_runs(
        baseline_seed_metrics,
        run_name="Baseline (FactSelfCheck Triple)",
    )
    modified_run = aggregate_seed_runs(
        modified_seed_metrics,
        run_name="Modified (Audited + Logit-Entropy + DeBERTa)",
        p_value_vs_baseline=p_val,
    )

    results_path = export_benchmark_results(
        output_path=out_root / "benchmark_results.json",
        paper_id=cfg.paper_id,
        dataset_label=dataset_tag,
        seeds=cfg.seeds,
        baseline_run=baseline_run,
        modified_run=modified_run,
    )

    elapsed = time.perf_counter() - t_start
    print("\n=== Complete ===")
    print(f"Elapsed Time          : {elapsed:.2f}s")
    print(f"Paired Bootstrap p    : {p_val:.4f} (1000 iters)")
    print(f"benchmark_results.json: {results_path}")
    print(results_path.read_text(encoding="utf-8"))


if __name__ == "__main__":
    main()
