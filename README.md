# Project McLM (`MachLearningModel-v1.0.1`)

**A Zero-Backend NLP/LLM Research Workspace, Experiment Tracker, & Track 1 Hallucination Auditing Pipeline**  
Made with ♥ by **Shounak Shelke**

---

## Table of Contents
1. [The Core Idea & Design Philosophy](#1-the-core-idea--design-philosophy)
2. [System Architecture](#2-system-architecture)
3. [Repository Structure](#3-repository-structure)
4. [Track 1 ML Pipeline Architecture (`track1-colab/`)](#4-track-1-ml-pipeline-architecture-track1-colab)
5. [End-to-End Demo Walkthrough](#5-end-to-end-demo-walkthrough)
6. [Quick Command Reference (`run.sh`)](#6-quick-command-reference-runsh)

---

## 1. The Core Idea & Design Philosophy

Academic and applied ML research usually breaks across disconnected tools: arXiv PDFs in browser tabs, notes in Notion/Obsidian, experiment logs on local drives, Colab notebooks on Google Drive, and raw metrics trapped in terminal output.

**Project McLM** unifies the entire research lifecycle into one **zero-backend monorepo** designed around three practical constraints:

1. **Static Frontend + Supabase Cloud Persistence (`web/`)**:
   - No custom backend server to host: the Vite React SPA deploys statically and persists all records, images, and audio recordings directly to **Supabase Postgres + Supabase Storage + Supabase Auth** (with **Row-Level Security** enforcing read-only `Guest` access vs. authenticated `Admin` writes), alongside portable **`.json`** and **`.sqlite`** (`sql.js` WebAssembly) exports.
2. **Compute Split (MacBook Air M5 vs. Google Colab T4)**:
   - Local laptop (`<50 GB` free disk) is reserved for UI development, writing code, and `<60s` 32-sample `--dry_run` pipeline checks.
   - Heavy 1B–3B LLM experiments (`Qwen/Qwen2.5-1.5B-Instruct` 4-bit NF4, `DeBERTa-v3-small`, 500-sample multi-seed runs) execute on **Google Colab T4 / Kaggle T4** and persist artifacts to **Google Drive** (`/content/drive/MyDrive/McLM_Research/track1/`).
   - Colab outputs a single **`benchmark_results.json`** bridge file that imports directly into **Project McLM** to render interactive Recharts graphs and statistical significance tables.
3. **Shareable Two-Profile Access Gate**:
   - Designed like a two-user workstation for sharing safely:
     - **Shounak Shelke (Admin)**: Login-gated (`sessionStorage` per session) with full CRUD, media uploads, voice recording, JSON/SQLite backup & restore.
     - **Guest (Read-Only)**: One-click entry with strictly enforced view-only permissions across every track, paper, chart, survey, and journal entry.

---

## 2. System Architecture

### High-Level Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Browser Client (Static SPA — React + TypeScript + Vite)"]
        Gate["Single-Session Profile Gate\n(Shounak Shelke Admin vs. Read-Only Guest)"]
        Gate -->|"Admin (Supabase Auth)"| AppShell["App Shell + Notebook Grid UI\n(General Light / Studio Dark)"]
        Gate -->|"Guest (Read-Only Anon)"| AppShell

        AppShell -->|"Mode Switcher"| Research["Research Mode\nTracks & Papers + Surveys Hub"]
        AppShell -->|"Mode Switcher"| Journal["Journal Mode\nMarkdown + Images + Voice Notes + Dynamic Tags"]
        AppShell -->|"Admin Only"| Backup["Backup Drawer\n.json & .sqlite (sql.js WASM)"]

        Research --> PaperPage["Paper Detail & Benchmark Dashboard\n(Recharts + Seed Mean ± Std + p-value)"]
        Research <--> Supa[("Supabase Postgres + RLS\ntracks | papers | surveys | journal_entries")]
        Journal <--> Supa
        Journal <--> Media[("Supabase Storage\nmclm-media bucket")]
        Backup <--> Supa
        Backup <-->|"sql-wasm-browser.wasm"| SQLite[("SQLite .sqlite File\nTables: research_records, journal_entries")]
    end

    subgraph Colab["All-in-One Colab T4 Notebook (track1-colab/track1_hallucination_resurrection.ipynb)"]
        Audit["Cell 3 (Mod A): Dataset Loader & Audit\nUploaded JSONL or HF 500 -> audited_eval.jsonl"]
        Baseline["Cell 4 (Step 1): FactSelfCheck Baseline\nQwen2.5-1.5B (NF4) + Triples + MiniLM + NLI\n-> error_analysis_baseline.csv"]
        Hybrid["Cell 5 (Mod B): Hybrid Verifier\nLogit Entropy + Top-2 Margin + DeBERTa (5-fold CV)"]
        Stats["Cell 6 (Step 3): Multi-Seed Stats\nSeeds [42, 101, 2026] + 1,000-iter Paired Bootstrap"]

        Audit --> Baseline --> Hybrid --> Stats
        Stats --> Drive[("Colab / Optional Google Drive\nbenchmark_results.json")]
    end

    Drive -->|"Import benchmark_results.json"| PaperPage
```

### Frontend Data & Persistence Layers (`web/src/`)

| Layer | Module | Responsibility |
| :--- | :--- | :--- |
| **Session Gate** | `components/LoginPage.tsx`, `App.tsx` | Single-session auth via `supabase.auth` (`sessionStorage`) and `app_metadata.role = 'admin'`. Enforces read-only guardrails in UI & Postgres RLS when `role === 'guest'`. |
| **Supabase Data Layer** | `storage/supabaseClient.ts`, `storage/db.ts` | Persistent Postgres tables (`tracks`, `papers`, `surveys`, `journal_entries`) + `mclm-media` Storage bucket for screenshots and audio clips. |
| **Backup Engine** | `storage/backup.ts`, `components/BackupDrawer.tsx` | Exports/imports full `.json` snapshots and `.sqlite` databases compiled in-browser via `sql.js` WebAssembly (`research_records` and `journal_entries` tables). |
| **Research Mode** | `components/ResearchView.tsx`, `PaperDetailView.tsx`, `BenchmarkDashboard.tsx` | Full optional-field CRUD for Tracks, Papers, External Redirects (Colab/Drive/GitHub/Overleaf), Markdown notes, Literature Surveys Hub, and Recharts benchmark comparisons. |
| **Journal Mode** | `components/JournalView.tsx` | Isolated study & experiment log supporting Markdown, clipboard image paste (`Cmd+V`/`Ctrl+V`), file upload, `MediaRecorder` voice notes with inline playback, and dynamic user-created tags. |
| **Theme & Layout** | `index.css`, `components/McLMLogo.tsx`, `components/Navbar.tsx` | `Astryx` / `Space Grotesk` headings, `Google Sans` / `Plus Jakarta Sans` body, `JetBrains Mono` metrics, `26px` square-grid notebook background, **General Light** & **Studio Dark** themes. |

### SQLite Backup Schema (`sql.js`)

```sql
CREATE TABLE research_records (
  id TEXT PRIMARY KEY,
  record_type TEXT NOT NULL,   -- 'track' | 'paper' | 'survey'
  track_id TEXT,
  title TEXT,
  status TEXT,
  payload_json TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE journal_entries (
  id TEXT PRIMARY KEY,
  title TEXT,
  timestamp TEXT,
  tags_json TEXT,
  notes TEXT,
  images_json TEXT,
  audio_json TEXT,
  links_json TEXT,
  updated_at TEXT
);
```

---

## 3. Repository Structure

```text
Project McLM/
├── .gitignore
├── README.md                            # Project Idea, Architecture & Demo Guide
├── assets/
│   └── mclm-demo.webm                   # Full walkthrough demo video (theme-adaptive captions)
├── demo.md                              # Focused local walkthrough checklist
├── notebooks/                           # Core DL (12 foundational paper testing notebooks)
│   └── README.md                        # Index mapping DL-01..DL-12 notebooks to GitHub/Colab
├── paper-orchestra-demo/                # Sample PaperOrchestra raw-materials bundle
│   └── raw_materials/
│       └── idea.md                      # Track 1 Paper-1 demo export for LaTeX drafting
├── run.sh                               # Web dev & build runner (web | build)
├── web/                                 # Zero-Backend React + TS + Vite Portal
│   ├── public/
│   │   ├── sql-wasm.wasm                # SQLite WebAssembly runtime
│   │   └── sql-wasm-browser.wasm
│   ├── src/
│   │   ├── components/
│   │   │   ├── BackupDrawer.tsx
│   │   │   ├── BenchmarkDashboard.tsx
│   │   │   ├── ErrorBoundary.tsx
│   │   │   ├── JournalView.tsx
│   │   │   ├── LoginPage.tsx
│   │   │   ├── MarkdownLite.tsx
│   │   │   ├── McLMLogo.tsx
│   │   │   ├── Navbar.tsx
│   │   │   ├── PaperDetailView.tsx
│   │   │   └── ResearchView.tsx
│   │   ├── data/seed.ts                 # Pre-seeded Tracks 1–4, Papers, Surveys
│   │   ├── storage/
│   │   │   ├── backup.ts                # .json and sql.js .sqlite export/import
│   │   │   ├── db.ts                    # Supabase Postgres + Storage CRUD
│   │   │   └── supabaseClient.ts        # Supabase client (sessionStorage auth)
│   │   ├── utils/helpers.ts
│   │   ├── App.tsx
│   │   ├── index.css                    # Notebook square-grid & Light/Dark variables
│   │   └── types.ts
│   ├── vercel.json                      # SPA fallback rewrites for Vercel
│   └── vite.config.ts                   # Supports VITE_BASE_PATH for GitHub Pages
└── track1-colab/                        # All-in-One Colab T4 Experiment Package
    ├── track1_hallucination_resurrection.ipynb  # Self-contained Colab T4 notebook
    ├── track1_dataset.jsonl             # Ready-to-upload HaluEval-format dataset
    └── benchmark_results.json           # Preview JSON schema for McLM import
```

---

## 4. Track 1 ML Pipeline Architecture (`track1-colab/`)

Everything for Track 1 lives in a single self-contained Google Colab notebook ([track1_hallucination_resurrection.ipynb](./track1-colab/track1_hallucination_resurrection.ipynb)):

1. **Optional Google Drive Mount (Cell 1)**:
   - Toggle `USE_GOOGLE_DRIVE = True` to save outputs under `/content/drive/MyDrive/McLM_Research/track1/`, or keep `False` to run cleanly inside `/content/track1_outputs/` without Drive.
2. **Dataset Loader & Mod A Audit (Cell 3)**:
   - Supports either `DATASET_SOURCE = "uploaded"` (upload `track1_dataset.jsonl`) or `"huggingface"` (500-sample deterministic slice of `pminervini/HaluEval` / `truthful_qa`), with `DRY_RUN = True` (32 samples) for `<60s` smoke tests.
   - Flags and removes exact/near-duplicate prompts, malformed prompts (short/encoding/HTML noise), and contradictory labels into `audited_eval.jsonl` + `audit_summary.json`.
3. **Step 1 — Resurrect Baseline (Cell 4)**:
   - Runs `Qwen/Qwen2.5-1.5B-Instruct` (4-bit NF4 on Colab T4) for **1 greedy + 3 stochastic (`temp=0.7`)** generations.
   - Decomposes claims into atomic `(subject, relation, object)` triples and scores consistency using `sentence-transformers/all-MiniLM-L6-v2` cosine similarity + NLI entailment (`cross-encoder/nli-deberta-v3-small`).
   - Exports the top 50 baseline errors to `error_analysis_baseline.csv`.
4. **Step 2 — Controlled Modification Mod B (Cell 5)**:
   - Captures token-level **predictive entropy** ($-\sum p \log p$) and **top-2 logit margin** ($z_{(1)} - z_{(2)}$) during greedy decoding, then combines them with triple-consistency and `microsoft/deberta-v3-small` alignment features via a **5-fold stratified CV** logistic meta-verifier.
5. **Step 3 — Multi-Seed Stats, Plots & Frontend Bridge (Cells 6–7)**:
   - Evaluates across seeds `[42, 101, 2026]`, computes AUROC, F1, Precision, Recall, latency (ms), and a **1,000-iteration paired bootstrap** $p$-value, renders a Colab Matplotlib chart, and exports `benchmark_results.json` (including dataset name, seeds, model, verifier, hardware, and audit counts) for direct import into **Project McLM**:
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
         { "name": "Baseline (FactSelfCheck Triple)", "auroc_mean": 0.0, "auroc_std": 0.0, "f1_mean": 0.0, "f1_std": 0.0, "precision": 0.0, "recall": 0.0, "latency_ms": 0.0 },
         { "name": "Modified (Audited + Logit-Entropy + DeBERTa)", "auroc_mean": 0.0, "auroc_std": 0.0, "f1_mean": 0.0, "f1_std": 0.0, "precision": 0.0, "recall": 0.0, "latency_ms": 0.0, "p_value_vs_baseline": 0.0 }
       ]
     }
     ```

---

## 5. End-to-End Demo Walkthrough

### Step A: Launch the Web Portal Locally
```bash
chmod +x run.sh
./run.sh web
```
Open `http://localhost:5173`.

### Step B: Test Two-Profile Session Auth
1. On the Login screen, first click **Guest** → **Login as Guest** to verify that create/edit/delete/import/record/backup buttons are locked in strict Read-Only mode.
2. Click **Sign Out** in the top-right navbar.
3. Select **Shounak Shelke**, enter your Supabase Admin email & password, and sign in.

### Step C: Explore Research Mode & Pre-Seeded Tracks
1. Switch between **General Light** and **Studio Dark** in the navbar (notice the square-block notebook grid adapts to both themes).
2. In **Research Mode → Tracks & Papers**, inspect Tracks 1–4:
   - **Track 1 — LLM Hallucinations (Active)** → open **Paper-1 (`FactSelfCheck & Lightweight Hallucination Auditing`)**.
   - **Core DL** (Track 3) → 12 foundational papers (`DL-01`–`DL-12`: Backpropagation → AlexNet → Dropout → Adam → BatchNorm → ResNet → Word2Vec → Seq2Seq → Bahdanau Attention → Attention Is All You Need → BERT → GPT-3), each linked directly to its runnable testing notebook in [`notebooks/`](./notebooks/README.md).
   - Click **Edit Redirect URLs** to paste your live Google Colab notebook URL & Google Drive folder URL, then click **Save Changes**.
3. Switch to the **Literature Surveys Hub** sub-tab to search across all tracks, filter by status (`To Read | Reading | Summarized`), and edit Zotero keys or takeaways.

### Step D: Run Track 1 on Google Colab T4 & Bridge to Project McLM
1. Upload `track1-colab/track1_hallucination_resurrection.ipynb` to Google Colab and select **Runtime → Change runtime type → T4 GPU**.
2. Optionally upload `track1-colab/track1_dataset.jsonl` (and set `DATASET_SOURCE = "uploaded"`) or leave `"huggingface"` for the 500-sample HaluEval slice. Toggle `USE_GOOGLE_DRIVE = True` if you want outputs saved to Drive.
3. Run all cells to generate and download `benchmark_results.json` (or test the dashboard right away with `track1-colab/benchmark_results.json`).

Now return to **Paper-1** in Project McLM:
1. Click **Import `benchmark_results.json`** under **Comparison & Benchmark Dashboard**.
2. Select your downloaded `benchmark_results.json` (or `track1-colab/benchmark_results.json`).
3. The Recharts grouped bar chart, Colab run metadata (Dataset, Seeds, Model, Verifier, Hardware, Audit counts), and comparison table populate automatically.

### Step E: Test Journal Mode & Zero-Backend Backups
1. Switch to **Journal Mode** via the top navbar pill switcher.
2. Click **New Log Entry**:
   - Add a title, Markdown notes, and custom tags (tags appear dynamically in the filter bar once added).
   - Press `Cmd+V` / `Ctrl+V` inside the modal to paste a screenshot, or upload an image file.
   - Click **Record Audio** to capture a voice memo via `MediaRecorder` and play it back inline.
3. Click **Backup** in the navbar:
   - Click **Export .json** and **Export .sqlite** (inspectable locally via `sqlite3 ~/Downloads/mclm-backup-*.sqlite ".tables"` showing `research_records` and `journal_entries`).

### Step F: Export to PaperOrchestra for LaTeX Manuscript Drafting
1. Open any paper (e.g. **Track 1 → Paper-1**) and click **Export PaperOrchestra** in the top action bar.
2. Save the downloaded `*-paper-orchestra-materials.md` into a `raw_materials/` folder (or use the pre-built demo at `paper-orchestra-demo/raw_materials/idea.md`).
3. From your local [PaperOrchestra](https://github.com/google-research/paper-orchestra) checkout (Python 3.11 + `.env` with `GEMINI_API_KEY` or `OPENAI_API_KEY` and `SEMANTIC_SCHOLAR_API_KEY`), run:
   ```bash
   python paper_writing_cli.py \
     --raw_materials_dir "/Users/shounak17/Documents/Projects/Project McLM/paper-orchestra-demo/raw_materials" \
     --latex_template_dir templates/cvpr2025 \
     --output_dir ./outputs/track1-paper1 \
     --use_plotting true
   ```
4. Upload the generated LaTeX draft and BibTeX to **Overleaf**, then link it back in **Paper-1 → Edit Redirect URLs**.

---

## 6. Quick Command Reference (`run.sh`)

```bash
./run.sh web       # Install web deps (if needed) and start Vite dev server
./run.sh build     # Run tsc --noEmit and vite production build in web/
```
