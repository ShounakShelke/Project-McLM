"""Path, Google Drive mapping, and runtime configuration for Track 1."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import List, Optional


COLAB_DRIVE_ROOT = Path("/content/drive/MyDrive/McLM_Research/track1")
DEFAULT_LOCAL_ROOT = Path(__file__).resolve().parent.parent / "outputs" / "track1"


def resolve_output_root(custom_dir: Optional[str] = None) -> Path:
    """Resolve artifact directory: explicit arg > Colab Drive > local outputs."""
    if custom_dir:
        root = Path(custom_dir).expanduser().resolve()
    elif Path("/content/drive/MyDrive").exists():
        root = COLAB_DRIVE_ROOT
    else:
        root = DEFAULT_LOCAL_ROOT
    root.mkdir(parents=True, exist_ok=True)
    for sub in ("cache", "checkpoints", "reports"):
        (root / sub).mkdir(parents=True, exist_ok=True)
    return root


@dataclass
class PipelineConfig:
    paper_id: str = "track1-paper1"
    dataset_name: str = "halueval_qa"  # "halueval_qa" or "truthfulqa"
    sample_size: int = 500
    dry_run: bool = False
    dry_run_size: int = 32
    seeds: List[int] = field(default_factory=lambda: [42, 101, 2026])
    generator_model: str = "Qwen/Qwen2.5-1.5B-Instruct"
    embed_model: str = "sentence-transformers/all-MiniLM-L6-v2"
    nli_model: str = "cross-encoder/nli-deberta-v3-small"
    deberta_model: str = "microsoft/deberta-v3-small"
    num_stochastic_samples: int = 3
    stochastic_temp: float = 0.7
    max_new_tokens: int = 96
    n_folds: int = 5
    bootstrap_iters: int = 1000
    backend: str = "auto"  # "auto" | "hf" | "smoke"
    output_dir: Optional[str] = None

    @property
    def effective_size(self) -> int:
        return self.dry_run_size if self.dry_run else self.sample_size

    @property
    def root_path(self) -> Path:
        return resolve_output_root(self.output_dir)


def get_device_summary() -> dict:
    """Return torch device capabilities without crashing if torch is absent."""
    try:
        import torch

        has_cuda = torch.cuda.is_available()
        has_mps = hasattr(torch.backends, "mps") and torch.backends.mps.is_available()
        device = "cuda" if has_cuda else ("mps" if has_mps else "cpu")
        return {
            "device": device,
            "cuda": has_cuda,
            "mps": has_mps,
            "gpu_name": torch.cuda.get_device_name(0) if has_cuda else None,
            "hf_home": os.environ.get("HF_HOME", str(Path.home() / ".cache/huggingface")),
        }
    except ImportError:
        return {"device": "cpu", "cuda": False, "mps": False, "gpu_name": None}
