# Project McLM — Local Run & End-to-End Demo Guide

This guide walks through running **Project McLM (`web/`)** and the **Track 1 pipeline (`track1-colab/`)** locally on your MacBook Air M5, then bridging them together.

---

## 1. Start Project McLM (`web/`)

From the repository root (`Project McLM/`):
```bash
chmod +x run.sh
./run.sh web
```
Open the local URL printed by Vite (typically `http://localhost:5173`).

### What to Test in the UI
1. **Dual Theme Toggle** (top-right):
   - Switch between **KJSCE Light** (Power Red `#B7202E` / Vitality Red `#ED1C24`) and **Studio Dark** (`#0B0F17` / Electric Cyan `#38BDF8` / Violet `#A78BFA`).
2. **Research Mode → Tracks & Papers**:
   - Inspect the 4 pre-seeded tracks (**Track 1 — LLM Hallucinations** active, plus Tracks 2–4).
   - Open **Paper-1 (`FactSelfCheck & Lightweight Hallucination Auditing`)**.
   - Click **Edit Redirect URLs** to paste your Google Colab notebook URL & Google Drive folder URL, then click **Save Changes**.
   - Try adding a custom link or editing Methodology Markdown notes (fields are completely optional—even blank edits save cleanly).
3. **Research Mode → Literature Surveys Hub**:
   - Switch to the `Literature Surveys Hub` sub-tab.
   - Search by keyword, filter by track or status (`To Read | Reading | Summarized`), edit Zotero keys or takeaways, or add a new survey.
4. **Journal Mode** (top navbar pill switcher):
   - Switch to **Journal Mode** (strictly isolated from Research Mode).
   - Click **New Log Entry**, type Markdown notes, select tags (`#campusx`, `#pytorch`, `#paper-notes`, `#idea`, `#debug`), paste a screenshot (`Cmd+V`) or upload an image, and test **Record Audio** (`MediaRecorder` API) with inline playback.
   - Refresh the browser tab (`Cmd+R`) to confirm all notes, images, and audio clips persist in **IndexedDB**.
5. **Backup Drawer** (top-right `Backup` button):
   - Click **Export .json** and **Export .sqlite**.
   - Optionally inspect the `.sqlite` file locally with:
     ```bash
     sqlite3 ~/Downloads/mclm-backup-*.sqlite ".tables"
     ```
     You will see both `research_records` and `journal_entries`.

---

## 2. Run Track 1 `--dry_run` Locally (MacBook Air M5)

To validate the entire Track 1 pipeline in `<60s` without downloading multi-GB weights on your Mac:
```bash
./run.sh dry-run
```
This creates a tiny `.venv` (`requirements-dryrun.txt`: `numpy`, `scikit-learn`, `scipy`, `pandas` only) and runs:
```bash
python -m src.run_benchmark --dry_run --dataset halueval_qa
```

### Generated Artifacts (`track1-colab/outputs/track1/`)
- `audited_eval.jsonl` — cleaned evaluation slice after Mod A (duplicate/malformed/noisy label removal)
- `reports/audit_summary.json` — counts of removed items by category
- `error_analysis_baseline.csv` — worst baseline errors for qualitative inspection
- `checkpoints/raw_features_seed*.jsonl` — per-seed intermediate features
- `benchmark_results.json` — multi-seed `[42, 101, 2026]` summary with AUROC, F1, Precision, Recall, Latency (ms), and 1,000-iteration paired bootstrap $p$-value

---

## 3. Bridge Track 1 → Project McLM

1. In Project McLM (`http://localhost:5173`), navigate to **Research Mode → Track 1 → Paper-1**.
2. Scroll to **Comparison & Benchmark Dashboard** and click **Import `benchmark_results.json`**.
3. Select `track1-colab/outputs/track1/benchmark_results.json` (or the Colab file downloaded from `/content/drive/MyDrive/McLM_Research/track1/benchmark_results.json`).
4. Verify the Recharts grouped bar chart and Baseline vs. Modified metrics table populate automatically with Mean ± Std, deltas, and bootstrap $p$-value.
