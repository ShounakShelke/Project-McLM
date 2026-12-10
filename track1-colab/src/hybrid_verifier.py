"""Step 2 (Mod B): Hybrid Logit-Entropy + Triple-Consistency + DeBERTa-v3-small Verifier (5-fold CV)."""

from __future__ import annotations

import time
from typing import Dict, List, Optional, Tuple

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from .fact_self_check import SampleFeatures


def extract_deberta_claim_risk(
    features: List[SampleFeatures],
    model_name: str = "microsoft/deberta-v3-small",
    use_hf: bool = False,
) -> np.ndarray:
    """Extract DeBERTa-v3-small contextual claim-knowledge alignment score when HF backend is active."""
    if not use_hf:
        return np.array([f.deberta_nli_risk for f in features], dtype=np.float64)

    try:
        import torch
        from transformers import AutoModel, AutoTokenizer

        device = "cuda" if torch.cuda.is_available() else "cpu"
        print(f"[hybrid_verifier] Extracting contextual features with {model_name} on {device}...")
        tokenizer = AutoTokenizer.from_pretrained(model_name)
        model = AutoModel.from_pretrained(model_name).to(device)
        model.eval()

        # Compute cosine distance between (question + knowledge) and candidate_answer in DeBERTa CLS space
        risks: List[float] = []
        with torch.no_grad():
            for f in features:
                ctx_text = f"{f.question} {f.knowledge}".strip()
                ans_text = f.candidate_answer or f.greedy_generation
                enc_ctx = tokenizer(ctx_text, return_tensors="pt", truncation=True, max_length=256).to(device)
                enc_ans = tokenizer(ans_text, return_tensors="pt", truncation=True, max_length=128).to(device)
                cls_ctx = model(**enc_ctx).last_hidden_state[:, 0, :]
                cls_ans = model(**enc_ans).last_hidden_state[:, 0, :]
                cos = torch.nn.functional.cosine_similarity(cls_ctx, cls_ans).item()
                # Convert similarity [-1, 1] -> risk [0, 1] and blend with NLI risk
                emb_risk = float(np.clip((1.0 - cos) / 2.0, 0.0, 1.0))
                risks.append(0.5 * emb_risk + 0.5 * f.deberta_nli_risk)
        return np.array(risks, dtype=np.float64)
    except Exception as exc:
        print(f"[hybrid_verifier] DeBERTa extraction fallback ({exc}); using NLI risk column.")
        return np.array([f.deberta_nli_risk for f in features], dtype=np.float64)


def build_feature_matrix(features: List[SampleFeatures], deberta_risk: np.ndarray) -> np.ndarray:
    """Assemble 8D hybrid feature matrix combining triple consistency, NLI, logit entropy, margin, and DeBERTa."""
    rows = []
    for i, f in enumerate(features):
        rows.append(
            [
                1.0 - f.triple_cosine_sim,
                1.0 - f.nli_entailment_score,
                f.nli_contradiction_score,
                f.predictive_entropy_mean,
                f.predictive_entropy_max,
                -f.top2_logit_margin_mean,
                -f.top2_logit_margin_min,
                float(deberta_risk[i]),
            ]
        )
    return np.asarray(rows, dtype=np.float64)


def run_cv_hybrid_verifier(
    features: List[SampleFeatures],
    n_folds: int = 5,
    seed: int = 42,
    deberta_model: str = "microsoft/deberta-v3-small",
    use_hf_deberta: bool = False,
) -> Tuple[np.ndarray, float, Dict]:
    """Train & evaluate logistic meta-verifier via Stratified K-Fold cross-validation.

    Returns:
        oof_probs: Out-of-fold hallucination probability predictions (shape [N]).
        verifier_latency_ms: Mean per-sample verifier overhead in milliseconds.
        meta: Fold and coefficient summary dictionary.
    """
    t0 = time.perf_counter()
    labels = np.array([f.label for f in features], dtype=np.int64)
    deberta_risk = extract_deberta_claim_risk(features, model_name=deberta_model, use_hf=use_hf_deberta)
    X = build_feature_matrix(features, deberta_risk)

    class_counts = np.bincount(labels)
    min_class = int(np.min(class_counts)) if len(class_counts) > 1 else 1
    effective_folds = max(2, min(n_folds, min_class))

    skf = StratifiedKFold(n_splits=effective_folds, shuffle=True, random_state=seed)
    oof_probs = np.zeros(len(features), dtype=np.float64)
    coefs: List[np.ndarray] = []

    for train_idx, val_idx in skf.split(X, labels):
        clf = Pipeline(
            [
                ("scaler", StandardScaler()),
                ("logreg", LogisticRegression(C=1.0, max_iter=1000, random_state=seed)),
            ]
        )
        clf.fit(X[train_idx], labels[train_idx])
        oof_probs[val_idx] = clf.predict_proba(X[val_idx])[:, 1]
        coefs.append(clf.named_steps["logreg"].coef_[0])

    total_ms = (time.perf_counter() - t0) * 1000.0
    per_sample_ms = total_ms / max(1, len(features))
    mean_coefs = np.mean(coefs, axis=0).tolist() if coefs else []
    feature_names = [
        "1-triple_cosine_sim",
        "1-nli_entailment",
        "nli_contradiction",
        "predictive_entropy_mean",
        "predictive_entropy_max",
        "neg_top2_margin_mean",
        "neg_top2_margin_min",
        "deberta_nli_risk",
    ]
    meta = {
        "n_folds": effective_folds,
        "feature_weights": {name: round(w, 4) for name, w in zip(feature_names, mean_coefs)},
        "verifier_overhead_ms": round(per_sample_ms, 3),
    }
    return oof_probs, per_sample_ms, meta
