# Track 3: Learning Core DL & Proceeding Evolution to LLMs

## Session 1 — 16th Dec, 08:39 PM
- Defined the complete Track 3 curriculum roadmap bridging foundational Deep Learning (Backprop, AlexNet, Dropout, Adam, BatchNorm, ResNet) to Attention, Transformers, LLMs, and VLMs.
- Curated and indexed 24 sequential landmark papers (`T3-P01` to `T3-P24`) with exact arXiv URLs, target venues, and benchmark metadata in the Tracks & Papers workspace.
- Added 5 foundational literature surveys to the Literature Surveys Hub covering Transformers, Efficient Attention, LLMs, and Multimodal VLMs.
- Standardized the `Dataset & Audit`, `Methodology & Ablations`, and `benchmark_results.json` schema for reproducible Colab experiments.

## Session 2 — 17th Dec, 11:48 PM
- Generated 24 standalone, Google Colab-ready Jupyter Notebooks (`notebooks/track-3/T3-P01_*.ipynb` through `T3-P24_*.ipynb`) implementing each paper's core mechanism from scratch in PyTorch.
- Configured multi-seed ablation loops (`seeds = [42, 123, 2026]`) and automated `benchmark_results.json` exporters inside every notebook for one-click import into the Comparison & Benchmark Dashboard.
- Added automated Markdown summary generators at the end of each notebook to directly populate the `Dataset & Methodology Notes` sections in the web app.
- Prepared the repository for sequential hands-on execution in Google Colab to study, verify, and log empirical results for each paper.
