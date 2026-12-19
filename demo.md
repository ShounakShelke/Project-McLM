# Project McLM — Local Run & End-to-End Demo Guide

This guide walks through running **Project McLM (`web/`)** and the **Track 1 pipeline (`track1-colab/`)** locally on your MacBook Air M5, then bridging them together.

> **Walkthrough Video:** See [`assets/mclm-demo.webm`](./assets/mclm-demo.webm) for a recorded end-to-end demo of the application.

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

## 2. Run Track 1 on Google Colab T4

1. Upload `track1-colab/track1_hallucination_resurrection.ipynb` to Google Colab (**Runtime → Change runtime type → T4 GPU**).
2. Optionally upload `track1-colab/track1_dataset.jsonl` (with `DATASET_SOURCE = "uploaded"`) or leave `DATASET_SOURCE = "huggingface"` for the 500-sample `HaluEval` QA slice. Toggle `USE_GOOGLE_DRIVE = True` if you want to persist outputs to `/content/drive/MyDrive/McLM_Research/track1/`.
3. Run all cells to generate `audited_eval.jsonl`, `error_analysis_baseline.csv`, and `benchmark_results.json`.

---

## 3. Bridge Track 1 → Project McLM

1. In Project McLM (`http://localhost:5173`), navigate to **Research Mode → Track 1 → Paper-1**.
2. Scroll to **Comparison & Benchmark Dashboard** and click **Import `benchmark_results.json`**.
3. Select your downloaded `benchmark_results.json` (or `track1-colab/benchmark_results.json` for an immediate preview).
4. Verify the Recharts grouped bar chart, Colab run metadata (Dataset, Seeds, Model, Verifier, Hardware, Audit counts), and Baseline vs. Modified metrics table populate automatically.

---

## 4. Draft a Research Paper with PaperOrchestra (Demo)

Project McLM includes a zero-backend **Export PaperOrchestra** button in every paper's detail view, plus a ready-to-use sample bundle in `paper-orchestra-demo/raw_materials/idea.md`.

### Option A — Export directly from the UI
1. Open **Research Mode → Track 1 → Paper-1**.
2. Click **Export PaperOrchestra** in the top action bar.
3. This downloads `paper-1-paper-orchestra-materials.md` with your metadata, **Dataset & Auditing Notes**, **Methodology & Idea Notes**, imported `benchmark_results.json`, and the exact CLI command.
4. Save it into a folder (e.g. `raw_materials/idea.md`) and run `paper_writing_cli.py` from your `paper-orchestra` checkout.

### Option B — Try the included Track 1 demo bundle
From your cloned `paper-orchestra` repository (with Python 3.11 + `.env` API keys configured):
```bash
python paper_writing_cli.py \
  --raw_materials_dir "/Users/shounak17/Documents/Projects/Project McLM/paper-orchestra-demo/raw_materials" \
  --latex_template_dir templates/cvpr2025 \
  --output_dir ./outputs/track1-paper1 \
  --use_plotting true
```
Upload the generated LaTeX manuscript, figures, and BibTeX to **Overleaf**, then paste the Overleaf URL back into **Paper-1 → Edit Redirect URLs** in Project McLM.
