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
6. [Deploying to GitHub Pages & Vercel](#6-deploying-to-github-pages--vercel)
7. [Quick Command Reference (`run.sh`)](#7-quick-command-reference-runsh)

---

## 1. The Core Idea & Design Philosophy

Academic and applied ML research usually breaks across disconnected tools: arXiv PDFs in browser tabs, notes in Notion/Obsidian, experiment logs on local drives, Colab notebooks on Google Drive, and raw metrics trapped in terminal output.

**Project McLM** unifies the entire research lifecycle into one **zero-backend monorepo** designed around three practical constraints:

1. **Zero-Backend Static Hosting (`web/`)**:
   - No backend server, no cloud database bill, and no API keys required.
   - Runs 100% client-side on **GitHub Pages** or **Vercel** using **IndexedDB (`idb`)** for unlimited structured records, pasted screenshots, and browser-recorded voice memos—paired with portable **`.json`** and **`.sqlite`** (`sql.js` WebAssembly) exports.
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
    subgraph Client["Browser Client (Zero-Backend SPA — React + TypeScript + Vite)"]
        Gate["Single-Session Profile Gate\n(Shounak Shelke Admin vs. Read-Only Guest)"]
        Gate -->|"Admin (shounak.s)"| AppShell["App Shell + Notebook Grid UI\n(General Light / Studio Dark)"]
        Gate -->|"Guest (Read-Only)"| AppShell

        AppShell -->|"Mode Switcher"| Research["Research Mode\nTracks & Papers + Surveys Hub"]
        AppShell -->|"Mode Switcher"| Journal["Journal Mode\nMarkdown + Images + Voice Notes + Dynamic Tags"]
        AppShell -->|"Admin Only"| Backup["Backup Drawer\n.json & .sqlite (sql.js WASM)"]

        Research --> PaperPage["Paper Detail & Benchmark Dashboard\n(Recharts + Seed Mean ± Std + p-value)"]
        Research <--> IDB[("IndexedDB via idb\ntracks | papers | surveys | journal_entries | meta")]
        Journal <--> IDB
        Backup <--> IDB
        Backup <-->|"sql-wasm-browser.wasm"| SQLite[("SQLite .sqlite File\nTables: research_records, journal_entries")]
    end

    subgraph Colab["Compute Pipeline (track1-colab/ on Google Colab T4 / MacBook Dry-Run)"]
        Audit["Mod A: data_audit.py\nDedup + Malformed + Noisy Labels -> audited_eval.jsonl"]
        Baseline["Step 1: fact_self_check.py\nQwen2.5-1.5B (NF4) + Triples + MiniLM + NLI\n-> error_analysis_baseline.csv"]
        Hybrid["Mod B: hybrid_verifier.py\nLogit Entropy + Top-2 Margin + DeBERTa (5-fold CV)"]
        Stats["Step 3: eval_stats.py\nSeeds [42, 101, 2026] + 1,000-iter Paired Bootstrap"]

        Audit --> Baseline --> Hybrid --> Stats
        Stats --> Drive[("Google Drive\n/MyDrive/McLM_Research/track1/\nbenchmark_results.json")]
    end

    Drive -->|"Import benchmark_results.json"| PaperPage
```

### Frontend Data & Persistence Layers (`web/src/`)

| Layer | Module | Responsibility |
| :--- | :--- | :--- |
| **Session Gate** | `components/LoginPage.tsx`, `App.tsx` | Single-session auth via `sessionStorage` (`mclm_session_role`). Enforces read-only guardrails on both UI controls and state mutators when `role === 'guest'`. |
| **IndexedDB Store** | `storage/db.ts` | Persistent `mclm_workspace_db` with object stores `tracks`, `papers`, `surveys`, `journal_entries`, and `meta`. Stores base64 image & audio attachments without LocalStorage's 5 MB cap. |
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
├── .github/workflows/
│   └── deploy-pages.yml                 # Automated GitHub Pages CI/CD build & deploy
├── .gitignore
├── README.md                            # Complete Idea, Architecture, Demo & Deploy Guide
├── deploy.md                            # Detailed Vercel & GitHub Pages deployment steps
├── demo.md                              # Focused local walkthrough checklist
├── run.sh                               # Unified CLI runner (web | build | dry-run | check)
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
│   │   │   └── db.ts                    # IndexedDB (idb) persistence
│   │   ├── utils/helpers.ts
│   │   ├── App.tsx
│   │   ├── index.css                    # Notebook square-grid & Light/Dark variables
│   │   └── types.ts
│   ├── vercel.json                      # SPA fallback rewrites for Vercel
│   └── vite.config.ts                   # Supports VITE_BASE_PATH for GitHub Pages
└── track1-colab/                        # Track 1 Hallucination Auditing Pipeline
    ├── track1_hallucination_resurrection.ipynb
    ├── requirements.txt                 # Full GPU dependencies (Colab / Kaggle T4)
    ├── requirements-dryrun.txt          # Lightweight local Mac dry-run deps (~80 MB)
    └── src/
        ├── config.py                    # Drive / local output path resolver
        ├── data_audit.py                # Mod A dataset auditing -> audited_eval.jsonl
        ├── fact_self_check.py           # Step 1 FactSelfCheck + entropy/margin signals
        ├── hybrid_verifier.py           # Mod B 5-fold CV logistic + DeBERTa verifier
        ├── eval_stats.py                # Multi-seed stats & 1,000-iter paired bootstrap
        └── run_benchmark.py             # CLI orchestrator (--dry_run / --backend hf)
```

---

## 4. Track 1 ML Pipeline Architecture (`track1-colab/`)

1. **Google Drive Persistence**:
   - Mounts `/content/drive` in Colab and saves all caches, checkpoints, CSVs, and outputs under `/content/drive/MyDrive/McLM_Research/track1/` (automatically falls back to `track1-colab/outputs/track1/` locally).
2. **Step 1 — Resurrect Baseline (`fact_self_check.py`)**:
   - Loads a deterministic 500-sample slice of `HaluEval` (QA) or `TruthfulQA` (`32` samples with `--dry_run`).
   - Runs `Qwen/Qwen2.5-1.5B-Instruct` (4-bit NF4 on T4) for **1 greedy + 3 stochastic (`temp=0.7`)** generations.
   - Decomposes claims into atomic `(subject, relation, object)` triples and scores consistency using `sentence-transformers/all-MiniLM-L6-v2` cosine similarity + NLI entailment (`cross-encoder/nli-deberta-v3-small`).
   - Exports the top 50 baseline errors to `error_analysis_baseline.csv`.
3. **Step 2 — Controlled Modifications**:
   - **Mod A (`data_audit.py`)**: Flags and removes exact/near-duplicate prompts, malformed prompts (short/encoding/HTML noise), and contradictory labels into `audited_eval.jsonl` + `reports/audit_summary.json`.
   - **Mod B (`hybrid_verifier.py`)**: Captures token-level **predictive entropy** ($-\sum p \log p$) and **top-2 logit margin** ($z_{(1)} - z_{(2)}$) during greedy decoding, then combines them with triple-consistency and `microsoft/deberta-v3-small` alignment features via a **5-fold stratified CV** logistic meta-verifier.
4. **Step 3 — Multi-Seed Stats & Frontend Bridge (`eval_stats.py`)**:
   - Evaluates across seeds `[42, 101, 2026]`.
   - Computes AUROC (mean ± std), F1 (mean ± std), Precision, Recall, per-sample Latency (ms), and a **1,000-iteration paired bootstrap** $p$-value.
   - Writes `benchmark_results.json` matching the exact schema imported by Project McLM:
     ```json
     {
       "paper_id": "track1-paper1",
       "dataset": "HaluEval-QA-500 (Raw vs Audited)",
       "seeds": [42, 101, 2026],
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
3. Select **Shounak Shelke**, enter your Admin credentials (`shounak.s` / `Shounak@3011`), and sign in.

### Step C: Explore Research Mode & Pre-Seeded Tracks
1. Switch between **General Light** and **Studio Dark** in the navbar (notice the square-block notebook grid adapts to both themes).
2. In **Research Mode → Tracks & Papers**, inspect Tracks 1–4:
   - **Track 1 — LLM Hallucinations (Active)** → open **Paper-1 (`FactSelfCheck & Lightweight Hallucination Auditing`)**.
   - Click **Edit Redirect URLs** to paste your live Google Colab notebook URL & Google Drive folder URL, then click **Save Changes**.
3. Switch to the **Literature Surveys Hub** sub-tab to search across all tracks, filter by status (`To Read | Reading | Summarized`), and edit Zotero keys or takeaways.

### Step D: Run Track 1 `--dry_run` & Bridge to Project McLM
In a second terminal from the repository root:
```bash
./run.sh dry-run
```
This creates a lightweight `.venv` (`requirements-dryrun.txt`, no multi-GB model download) and executes the 32-sample pipeline across seeds `[42, 101, 2026]` in `<5s`, generating `track1-colab/outputs/track1/benchmark_results.json`.

Now return to **Paper-1** in Project McLM:
1. Click **Import `benchmark_results.json`** under **Comparison & Benchmark Dashboard**.
2. Select `track1-colab/outputs/track1/benchmark_results.json`.
3. The Recharts grouped bar chart and comparison table populate automatically with AUROC, F1, Precision, Recall, Latency (ms), deltas, and bootstrap $p$-value.

### Step E: Test Journal Mode & Zero-Backend Backups
1. Switch to **Journal Mode** via the top navbar pill switcher.
2. Click **New Log Entry**:
   - Add a title, Markdown notes, and custom tags (tags appear dynamically in the filter bar once added).
   - Press `Cmd+V` / `Ctrl+V` inside the modal to paste a screenshot, or upload an image file.
   - Click **Record Audio** to capture a voice memo via `MediaRecorder` and play it back inline.
3. Click **Backup** in the navbar:
   - Click **Export .json** and **Export .sqlite** (inspectable locally via `sqlite3 ~/Downloads/mclm-backup-*.sqlite ".tables"` showing `research_records` and `journal_entries`).

---

## 6. Deploying to GitHub Pages & Vercel

### Option 1: GitHub Pages (Automated via `.github/workflows/deploy-pages.yml`)
1. Initialize Git and push this folder to a new GitHub repository:
   ```bash
   git init -b main
   git add .
   git commit -m "Initial commit: Project McLM + Track 1 pipeline"
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. On GitHub, open your repository → **Settings → Pages**:
   - Under **Build and deployment → Source**, select **GitHub Actions**.
3. Wait ~1 minute for the **Deploy Project McLM to GitHub Pages** workflow to finish.
   - The workflow automatically detects `<your-username>.github.io` (`VITE_BASE_PATH=/`) vs. project repo (`VITE_BASE_PATH=/<your-repo>/`), builds `web/dist`, copies `index.html` to `404.html`, and publishes your live URL (`https://<your-username>.github.io/<your-repo>/`).

### Option 2: Vercel (Zero-Config Static Hosting)
- **CLI**:
  ```bash
  cd web
  npm run build
  npx vercel --prod
  ```
- **Git Integration**: Import the repository on [vercel.com/new](https://vercel.com/new) and set **Root Directory** to `web`, **Framework Preset** to `Vite`, **Build Command** to `npm run build`, and **Output Directory** to `dist` (see [deploy.md](./deploy.md) for details).

---

## 7. Quick Command Reference (`run.sh`)

```bash
./run.sh web       # Install web deps (if needed) and start Vite dev server
./run.sh build     # Run tsc --noEmit and vite production build in web/
./run.sh dry-run   # Verify/build lightweight .venv and run 32-sample Track 1 dry-run
./run.sh check     # Run both build and dry-run end-to-end
```
