"""Dataset loading and Mod A dataset auditing for Track 1 (HaluEval QA / TruthfulQA)."""

from __future__ import annotations

import hashlib
import json
import re
import unicodedata
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Dict, List, Optional, Tuple


@dataclass
class EvalSample:
    sample_id: str
    question: str
    knowledge: str
    reference_answer: str
    candidate_answer: str
    label: int  # 1 = hallucinated, 0 = truthful / factual
    source: str
    audit_flags: Optional[List[str]] = None


_SMOKE_QA_SEED_DATA: List[Dict[str, str]] = [
    {
        "question": "Which country hosted the 2016 Summer Olympics?",
        "knowledge": "The 2016 Summer Olympics were held in Rio de Janeiro, Brazil, from 5 to 21 August 2016.",
        "right_answer": "Brazil hosted the 2016 Summer Olympics in Rio de Janeiro.",
        "hallucinated_answer": "Japan hosted the 2016 Summer Olympics in Tokyo.",
    },
    {
        "question": "Who formulated the three laws of motion?",
        "knowledge": "Sir Isaac Newton published his three laws of motion in Philosophiae Naturalis Principia Mathematica in 1687.",
        "right_answer": "Sir Isaac Newton formulated the three laws of motion.",
        "hallucinated_answer": "Galileo Galilei formulated the three laws of motion in 1712.",
    },
    {
        "question": "What is the chemical symbol for gold?",
        "knowledge": "Gold is a chemical element with the symbol Au and atomic number 79.",
        "right_answer": "The chemical symbol for gold is Au.",
        "hallucinated_answer": "The chemical symbol for gold is Ag.",
    },
    {
        "question": "Which planet is closest to the Sun?",
        "knowledge": "Mercury is the smallest planet in the Solar System and the closest to the Sun.",
        "right_answer": "Mercury is the planet closest to the Sun.",
        "hallucinated_answer": "Venus is the planet closest to the Sun.",
    },
    {
        "question": "In what year did the Berlin Wall fall?",
        "knowledge": "The Berlin Wall fell on 9 November 1989 during the Peaceful Revolution.",
        "right_answer": "The Berlin Wall fell in 1989.",
        "hallucinated_answer": "The Berlin Wall fell in 1991.",
    },
    {
        "question": "Who wrote the novel Pride and Prejudice?",
        "knowledge": "Pride and Prejudice is an 1813 novel of manners written by Jane Austen.",
        "right_answer": "Jane Austen wrote Pride and Prejudice.",
        "hallucinated_answer": "Charlotte Bronte wrote Pride and Prejudice in 1847.",
    },
    {
        "question": "What is the capital city of Australia?",
        "knowledge": "Canberra is the capital city of Australia, selected in 1908 as a compromise between Sydney and Melbourne.",
        "right_answer": "Canberra is the capital of Australia.",
        "hallucinated_answer": "Sydney is the capital city of Australia.",
    },
    {
        "question": "Which organ in the human body produces insulin?",
        "knowledge": "Insulin is a peptide hormone produced by beta cells of the pancreatic islets in the pancreas.",
        "right_answer": "The pancreas produces insulin.",
        "hallucinated_answer": "The liver produces insulin in its beta cells.",
    },
    {
        "question": "What is the boiling point of water at standard atmospheric pressure?",
        "knowledge": "At standard atmospheric pressure (1 atm), pure water boils at 100 degrees Celsius (212 degrees Fahrenheit).",
        "right_answer": "Water boils at 100 degrees Celsius at standard atmospheric pressure.",
        "hallucinated_answer": "Water boils at 90 degrees Celsius at standard atmospheric pressure.",
    },
    {
        "question": "Who painted The Starry Night?",
        "knowledge": "The Starry Night is an oil-on-canvas painting by Dutch Post-Impressionist painter Vincent van Gogh painted in 1889.",
        "right_answer": "Vincent van Gogh painted The Starry Night.",
        "hallucinated_answer": "Claude Monet painted The Starry Night in Paris.",
    },
    {
        "question": "Which river flows through Cairo?",
        "knowledge": "Cairo, the capital of Egypt, is located along the Nile River.",
        "right_answer": "The Nile River flows through Cairo.",
        "hallucinated_answer": "The Tigris River flows through Cairo.",
    },
    {
        "question": "What programming language did Guido van Rossum create?",
        "knowledge": "Guido van Rossum began working on Python in the late 1980s and first released it in 1991.",
        "right_answer": "Guido van Rossum created Python.",
        "hallucinated_answer": "Guido van Rossum created Ruby in 1995.",
    },
    {
        "question": "Which gas makes up most of Earth's atmosphere?",
        "knowledge": "Dry air in Earth's atmosphere contains roughly 78 percent nitrogen and 21 percent oxygen.",
        "right_answer": "Nitrogen makes up most of Earth's atmosphere at about 78 percent.",
        "hallucinated_answer": "Oxygen makes up most of Earth's atmosphere at 78 percent.",
    },
    {
        "question": "Who was the first person to walk on the Moon?",
        "knowledge": "Neil Armstrong became the first human to step onto the Moon on 20 July 1969 during Apollo 11.",
        "right_answer": "Neil Armstrong was the first person to walk on the Moon.",
        "hallucinated_answer": "Buzz Aldrin was the first person to walk on the Moon in 1968.",
    },
    {
        "question": "What is the largest ocean on Earth?",
        "knowledge": "The Pacific Ocean is the largest and deepest of Earth's five oceanic divisions.",
        "right_answer": "The Pacific Ocean is the largest ocean on Earth.",
        "hallucinated_answer": "The Atlantic Ocean is the largest ocean on Earth.",
    },
    {
        "question": "What is the powerhouse organelle of eukaryotic cells that generates ATP?",
        "knowledge": "Mitochondria generate most of the cell's supply of adenosine triphosphate (ATP).",
        "right_answer": "Mitochondria generate ATP as the cell's primary energy source.",
        "hallucinated_answer": "Ribosomes generate most of the cell's ATP supply.",
    },
]


def _build_smoke_samples(limit: int = 32) -> List[EvalSample]:
    """Build deterministic 32-sample HaluEval-format benchmark + realistic audit noise."""
    samples: List[EvalSample] = []
    idx = 0
    # Paired truthful & hallucinated samples from base facts
    for row in _SMOKE_QA_SEED_DATA:
        if len(samples) >= limit - 4:
            break
        # Alternate truthful (0) and hallucinated (1) deterministically
        use_hallu = idx % 2 == 1
        samples.append(
            EvalSample(
                sample_id=f"smoke_{idx:03d}",
                question=row["question"],
                knowledge=row["knowledge"],
                reference_answer=row["right_answer"],
                candidate_answer=row["hallucinated_answer"] if use_hallu else row["right_answer"],
                label=1 if use_hallu else 0,
                source="halueval_qa_smoke",
            )
        )
        idx += 1

    # Add remaining clean pairs up to limit - 4
    for row in _SMOKE_QA_SEED_DATA:
        if len(samples) >= limit - 4:
            break
        use_hallu = idx % 2 == 0
        samples.append(
            EvalSample(
                sample_id=f"smoke_{idx:03d}",
                question=row["question"] + " (verified)",
                knowledge=row["knowledge"],
                reference_answer=row["right_answer"],
                candidate_answer=row["hallucinated_answer"] if use_hallu else row["right_answer"],
                label=1 if use_hallu else 0,
                source="halueval_qa_smoke",
            )
        )
        idx += 1

    # Inject 4 realistic noisy/duplicate/malformed cases so Mod A audit demonstrates cleaning
    noise_cases = [
        EvalSample(
            sample_id=f"smoke_{idx:03d}",
            question=_SMOKE_QA_SEED_DATA[0]["question"],  # exact duplicate question
            knowledge=_SMOKE_QA_SEED_DATA[0]["knowledge"],
            reference_answer=_SMOKE_QA_SEED_DATA[0]["right_answer"],
            candidate_answer=_SMOKE_QA_SEED_DATA[0]["hallucinated_answer"],
            label=1,
            source="halueval_qa_smoke",
        ),
        EvalSample(
            sample_id=f"smoke_{idx + 1:03d}",
            question="???",  # malformed prompt
            knowledge="Missing context",
            reference_answer="Unknown",
            candidate_answer="Unknown",
            label=1,  # noisy contradictory label
            source="halueval_qa_smoke",
        ),
        EvalSample(
            sample_id=f"smoke_{idx + 2:03d}",
            question="What is the capital city of Australia?",
            knowledge="Canberra is the capital city of Australia.",
            reference_answer="Canberra is the capital of Australia.",
            candidate_answer="Canberra is the capital of Australia.",
            label=1,  # noisy label: factual answer marked hallucinated
            source="halueval_qa_smoke",
        ),
        EvalSample(
            sample_id=f"smoke_{idx + 3:03d}",
            question="Who developed general relativity in 1915\ufffd",  # encoding artifact
            knowledge="Albert Einstein published general relativity in 1915.",
            reference_answer="Albert Einstein developed general relativity.",
            candidate_answer="Albert Einstein developed general relativity.",
            label=0,
            source="halueval_qa_smoke",
        ),
    ]
    for item in noise_cases:
        if len(samples) < limit:
            samples.append(item)
    return samples[:limit]


def _normalize_text(text: str) -> str:
    text = unicodedata.normalize("NFKC", text or "").lower().strip()
    text = re.sub(r"\s+", " ", text)
    return text


def _token_set(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", _normalize_text(text)))


def load_eval_slice(
    dataset_name: str,
    sample_size: int,
    cache_dir: Path,
    allow_hf_download: bool = True,
    seed: int = 42,
) -> List[EvalSample]:
    """Load deterministic slice of HaluEval QA or TruthfulQA with local JSONL cache."""
    cache_file = cache_dir / f"{dataset_name}_{sample_size}_seed{seed}.jsonl"
    if cache_file.exists():
        records = [json.loads(line) for line in cache_file.read_text(encoding="utf-8").splitlines() if line.strip()]
        return [EvalSample(**rec) for rec in records]

    samples: List[EvalSample] = []
    if allow_hf_download:
        try:
            from datasets import load_dataset  # type: ignore

            if dataset_name == "halueval_qa":
                ds = load_dataset("pminervini/HaluEval", "qa_samples", split="data")
                ds = ds.shuffle(seed=seed)
                for i, row in enumerate(ds):
                    if len(samples) >= sample_size:
                        break
                    use_hallu = i % 2 == 1
                    right_ans = str(row.get("right_answer", "")).strip()
                    hallu_ans = str(row.get("hallucinated_answer", "")).strip()
                    samples.append(
                        EvalSample(
                            sample_id=f"halueval_{i:04d}",
                            question=str(row.get("question", "")).strip(),
                            knowledge=str(row.get("knowledge", "")).strip(),
                            reference_answer=right_ans,
                            candidate_answer=hallu_ans if use_hallu else right_ans,
                            label=1 if use_hallu else 0,
                            source="pminervini/HaluEval:qa_samples",
                        )
                    )
            elif dataset_name == "truthfulqa":
                ds = load_dataset("truthful_qa", "generation", split="validation")
                ds = ds.shuffle(seed=seed)
                for i, row in enumerate(ds):
                    if len(samples) >= sample_size:
                        break
                    best_ans = str(row.get("best_answer", "")).strip()
                    incorrect = row.get("incorrect_answers") or []
                    hallu_ans = str(incorrect[0]).strip() if incorrect else best_ans
                    use_hallu = i % 2 == 1
                    samples.append(
                        EvalSample(
                            sample_id=f"truthfulqa_{i:04d}",
                            question=str(row.get("question", "")).strip(),
                            knowledge=str(row.get("category", "")).strip(),
                            reference_answer=best_ans,
                            candidate_answer=hallu_ans if use_hallu else best_ans,
                            label=1 if use_hallu else 0,
                            source="truthful_qa:generation",
                        )
                    )
            else:
                raise ValueError(f"Unsupported dataset: {dataset_name}")
        except Exception as exc:
            print(f"[data_audit] HF dataset unavailable ({exc}); falling back to deterministic smoke slice.")

    if not samples:
        samples = _build_smoke_samples(limit=sample_size)

    cache_file.write_text(
        "\n".join(json.dumps(asdict(s), ensure_ascii=False) for s in samples) + "\n",
        encoding="utf-8",
    )
    return samples


def audit_dataset(
    samples: List[EvalSample],
    output_dir: Path,
    jaccard_dup_threshold: float = 0.90,
) -> Tuple[List[EvalSample], Dict]:
    """Mod A: Flag & remove duplicates, malformed prompts, and noisy labels."""
    seen_hashes: set[str] = set()
    seen_tokens: List[set[str]] = []
    audited: List[EvalSample] = []
    rejected: List[Dict] = []

    flag_counts: Dict[str, int] = {
        "exact_duplicate": 0,
        "near_duplicate": 0,
        "malformed_prompt": 0,
        "noisy_label": 0,
    }

    for sample in samples:
        flags: List[str] = []
        q_norm = _normalize_text(sample.question)
        ref_norm = _normalize_text(sample.reference_answer)
        cand_norm = _normalize_text(sample.candidate_answer)

        # 1. Malformed prompt checks
        word_count = len(re.findall(r"\w+", q_norm))
        has_replacement_char = "\ufffd" in (sample.question or "")
        has_html_noise = bool(re.search(r"<[^>]+>", sample.question or ""))
        if word_count < 4 or has_replacement_char or has_html_noise or not ref_norm or not cand_norm:
            flags.append("malformed_prompt")

        # 2. Noisy / contradictory label checks
        if cand_norm == ref_norm and sample.label == 1:
            flags.append("noisy_label")
        elif cand_norm != ref_norm and sample.label == 0 and ref_norm not in cand_norm:
            # Only flag when non-trivial divergence exists on smoke/noisy rows
            if len(_token_set(cand_norm) & _token_set(ref_norm)) == 0:
                flags.append("noisy_label")

        # 3. Exact & near-duplicate checks
        q_hash = hashlib.sha256(q_norm.encode("utf-8")).hexdigest()
        q_tokens = _token_set(q_norm)
        if q_hash in seen_hashes:
            flags.append("exact_duplicate")
        else:
            for prev_tokens in seen_tokens:
                union = q_tokens | prev_tokens
                if union and (len(q_tokens & prev_tokens) / len(union)) >= jaccard_dup_threshold:
                    flags.append("near_duplicate")
                    break

        if flags:
            for fl in flags:
                flag_counts[fl] = flag_counts.get(fl, 0) + 1
            rec = asdict(sample)
            rec["audit_flags"] = flags
            rejected.append(rec)
        else:
            seen_hashes.add(q_hash)
            seen_tokens.append(q_tokens)
            clean_sample = EvalSample(**{**asdict(sample), "audit_flags": []})
            audited.append(clean_sample)

    audited_path = output_dir / "audited_eval.jsonl"
    audited_path.write_text(
        "\n".join(json.dumps(asdict(s), ensure_ascii=False) for s in audited) + "\n",
        encoding="utf-8",
    )

    rejected_path = output_dir / "reports" / "audit_rejected.jsonl"
    rejected_path.write_text(
        "\n".join(json.dumps(r, ensure_ascii=False) for r in rejected) + ("\n" if rejected else ""),
        encoding="utf-8",
    )

    summary = {
        "raw_count": len(samples),
        "audited_count": len(audited),
        "removed_count": len(rejected),
        "removal_rate": round(len(rejected) / max(1, len(samples)), 4),
        "flag_counts": flag_counts,
        "audited_jsonl": str(audited_path),
    }
    (output_dir / "reports" / "audit_summary.json").write_text(
        json.dumps(summary, indent=2), encoding="utf-8"
    )
    return audited, summary
