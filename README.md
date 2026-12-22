# Project McLM (`v2.0`)

**A Zero-Backend Research Workspace, Academic Writing Studio (`LM-Studio`), Document Library, & Experiment Journal**  
Made with ♥ by **Shounak Shelke**

---

## Table of Contents
1. [Overview & Core Philosophy](#1-overview--core-philosophy)
2. [Key Features](#2-key-features)
3. [System Architecture](#3-system-architecture)
4. [Database Schema (Supabase Postgres & SQLite Backup)](#4-database-schema-supabase-postgres--sqlite-backup)
5. [Repository Structure](#5-repository-structure)
6. [Tech Stack](#6-tech-stack)
7. [Quick Start & Deployment](#7-quick-start--deployment)

---

## 1. Overview & Core Philosophy

**Project McLM** unifies academic research tracking, structured literature synthesis, LaTeX/Markdown manuscript authoring, document archiving, and daily experiment journaling into a single **static React SPA** powered by **Supabase** — with **no custom backend server** and **no external paid LLM APIs**.

- **100% Static Deployment:** Builds to static assets (`web/dist`) for GitHub Pages (`https://shounakshelke.github.io/Project-McLM/`) or Vercel.
- **Role-Based Access Control (RBAC):**
  - **Admin (`shounak`):** Authenticated via Supabase Auth (`app_metadata.role = 'admin'`) with full Create, Read, Update, Delete (CRUD) permissions, inline editing, backups, and cloud sync.
  - **Guest (`guest`):** One-click read-only access to browse tracks, papers, surveys, benchmarks, `LM-Studio` previews, `Library` documents, and downloads without any write capabilities.
- **Unified Topbar Sync:** A single topbar **Sync** action refreshes workspace data from Supabase (with hourly auto-sync during active Admin sessions).
- **Theme System:** Seamless **General Light** (`#F8F9FA` / `#B7202E`) and **Studio Dark** (`#0B0F17` / `#38BDF8`) modes over a `26px` architectural grid background, using `Space Grotesk`, `Plus Jakarta Sans`, and `JetBrains Mono`.

---

## 2. Key Features

### Research Workspace (`Research`)
- **Horizontal Scrollable Tracks Row:** `RESEARCH TRACKS` displays as a smooth, wrap-around scrollable horizontal strip with left/right navigation arrows and Admin `◀` / `▶` rearrange controls (persisted by `sort_order`).
- **Dynamic Papers Grid:** Clicking any track filters the responsive papers grid below; `Show All` restores all items.
- **Paper Detail & Benchmark Dashboard:** Stores links, notes, structured metadata, and interactive Recharts benchmark comparisons imported from JSON (`benchmark_results.json`).
- **Literature Surveys Hub:** Manages survey references, statuses (`To Read`, `Reading`, `Summarized`), Zotero keys, and notes.
- **`LIT-Writer`:** Clean 3-step client-side draft builder (select source papers → choose **IEEE / Springer Nature / ACL** format → create & launch directly into `LM-Studio`). Supports `.md`, `.tex`, `.bib`, `.csv`, `.pdf`, and `.docx` exports.

### Academic Writing Environment (`LM-Studio`)
- **3-Pane Split Layout:** Collapsible **File Tree + Auto-Parsed Outline** (left), **Code Editor** with decoupled local state and debounced auto-save/preview (center), and **Live A4 Preview** with KaTeX math, zoom controls, and lint warnings (right).
- **Authentic Academic Templates:**
  - **IEEE Conference (2-Column):** Centered title/author block, bold-italic `Abstract—` and `Index Terms—`, Roman numeral centered section headings (`I.`, `A.`).
  - **Springer Nature (1-Column):** Centered serif title, superscript affiliations/email, centered `Abstract`, `Keywords:`, numbered `1 / 1.1 / 1.1.1` headings, and `booktabs` tables.
  - **ACL / Standard (2-Column):** Classic conference article layout.
- **Full Draft & File CRUD (Admin):** Create, edit metadata (title, authors, affiliation, email, keywords, template), delete drafts, add/remove project files, insert citations (`\cite{}`), and snapshot directly to the **Library**.
- **Client-Side Exports:** Instant browser-side downloads for **`.pdf`** (`jsPDF`), **`.docx`** (`docx`), and **`.tex`**.

### Document Vault (`Library`)
- **Multi-Format Viewer:** Switch between **`Source / Edit`**, **`PDF Preview`**, and **`DOCX Preview`**.
- **Live Inline Editing (Admin):** Edit any Markdown or LaTeX document directly by typing in the viewer (via **Edit** button or double-click) with **Save** / **Cancel** and live-updating PDF/DOCX previews.
- **Import & Export:** Import local `.md`/`.tex` files and export any document as `.md`, `.tex`, `.pdf`, or `.docx`.

### Experiment Log (`Journal`)
- Chronological study & experiment logs with Markdown support, structured fields (`Problem`, `Solution`, `Future Note`), step-identifying hashtags (e.g., `#step-01-baseline`), clipboard image paste/uploads, and `MediaRecorder` voice memos stored in Supabase Storage.

### Backup & Portability (`BackupDrawer`)
- Admin-only export/import of the workspace as **`.json`** snapshots or in-browser compiled **`.sqlite`** databases via `sql.js` WebAssembly.

---

## 3. System Architecture

```mermaid
flowchart TB
    subgraph Client["Static SPA (React 19 + TypeScript + Vite 6)"]
        Auth["Session Gate\n(Admin Auth vs. Read-Only Guest)"]
        Nav["Navbar\nResearch | LM-Studio | Library | Journal | Single Sync | Theme"]
        Auth --> Nav

        Nav --> Res["Research\nHorizontal Tracks + Papers Grid + Surveys + LIT-Writer"]
        Nav --> Studio["LM-Studio\n3-Pane Editor + IEEE/Springer/ACL Live Preview"]
        Nav --> Lib["Library\nInline Edit + Source / PDF / DOCX Preview"]
        Nav --> Jrn["Journal\nLogs + Step Hashtags + Images + Audio"]
        Nav --> Bkp["Backup Drawer\n.json & .sqlite (sql.js WASM)"]

        Studio --> Exp["Client-Side Exporters\nKaTeX · jsPDF · docx · file-saver"]
        Lib --> Exp
        Res -->|"Create & Open"| Studio
    end

    subgraph Cloud["Supabase (Postgres + RLS + Storage + Auth)"]
        DB[("Postgres Tables\ntracks · papers · surveys\njournal_entries\nliterature_drafts · library_documents")]
        Bucket[("Storage Bucket\nmclm-media (images/audio)")]
    end

    Client <-->|"RLS: Public SELECT / Admin WRITE"| DB
    Jrn <--> Bucket
    Studio -.->|"localStorage fallback if v2 tables not migrated"| Local[("Browser localStorage")]
    Lib -.->|"localStorage fallback"| Local
```

---

## 4. Database Schema (Supabase Postgres & SQLite Backup)

### Primary Tables (`Supabase Postgres` with Row-Level Security)

| Table | Purpose | RLS Policy |
| :--- | :--- | :--- |
| `public.tracks` | Research tracks (`id`, `name`, `description`, `is_active`, `sort_order`, `created_at`) | Public `SELECT` · Admin write |
| `public.papers` | Paper records (`id`, `track_id`, `code`, `title`, `status`, `target_venue`, URLs, `dataset_notes`, `methodology_notes`, `links` jsonb, `benchmark` jsonb, `updated_at`) | Public `SELECT` · Admin write |
| `public.surveys` | Literature survey entries (`id`, `track_id`, `title`, `url`, `status`, `zotero_key`, `takeaways`, `updated_at`) | Public `SELECT` · Admin write |
| `public.journal_entries` | Experiment logs (`id`, `title`, `timestamp`, `notes`, `problem`, `solution`, `future_note`, `tags` jsonb, `images` jsonb, `audio_notes` jsonb, `links` jsonb, `updated_at`) | Public `SELECT` · Admin write |
| `public.literature_drafts` *(v2.0)* | `LM-Studio` & `LIT-Writer` multi-file projects (`id`, `track_id`, `title`, `subtitle`, `author`, `target_venue`, `paper_ids` jsonb, `survey_ids` jsonb, `markdown_content`, `latex_content`, `bibtex_content`, `files` jsonb, `layout_mode`, `status`, `tags` jsonb, `created_at`, `updated_at`) | Public `SELECT` · Admin write |
| `public.library_documents` *(v2.0)* | `Library` documents (`id`, `track_id`, `filename`, `title`, `category`, `format`, `content`, `tags` jsonb, `summary`, `created_at`, `updated_at`) | Public `SELECT` · Admin write |

To provision the v2.0 tables (`literature_drafts` and `library_documents`) with RLS policies, run [`web/supabase_migration_v2.sql`](web/supabase_migration_v2.sql) in your Supabase SQL Editor. Until migrated, the frontend seamlessly falls back to browser `localStorage` for those two tables.

### Local SQLite Backup Schema (`sql.js` WebAssembly)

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

## 5. Repository Structure

```text
Project McLM/
├── .github/workflows/          # GitHub Pages CI/CD build & deploy
├── notebooks/                  # Jupyter / Colab notebooks & README
├── web/
│   ├── supabase_migration_v2.sql   # v2.0 DDL + RLS migration
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── App.tsx                 # Session gate, routing, unified sync
│       ├── types.ts                # Core TypeScript domain types
│       ├── index.css               # Theme tokens, grid bg, IEEE/Springer CSS
│       ├── components/
│       │   ├── Navbar.tsx          # 4-mode nav, single Sync, theme, RBAC badge
│       │   ├── LoginPage.tsx       # Admin / Guest login gate
│       │   ├── ResearchView.tsx    # Horizontal tracks row, papers grid, surveys
│       │   ├── PaperDetailView.tsx # Paper editor & details
│       │   ├── BenchmarkDashboard.tsx # Recharts visualizations & stats
│       │   ├── LitSurveyPipeline.tsx  # LIT-Writer 3-step builder
│       │   ├── OverleafStudioView.tsx # LM-Studio 3-pane editor & live preview
│       │   ├── LibraryView.tsx     # Document vault with inline edit & previews
│       │   ├── JournalView.tsx     # Daily logs, media, audio, hashtags
│       │   └── BackupDrawer.tsx    # .json & .sqlite export/restore
│       ├── storage/
│       │   ├── supabaseClient.ts   # Supabase client & storage bucket config
│       │   ├── db.ts               # Postgres CRUD + localStorage fallback
│       │   └── backup.ts           # JSON & sql.js SQLite engine
│       └── utils/
│           ├── litSurveyEngine.ts  # Deterministic draft & BibTeX/CSV builder
│           ├── latexRenderer.ts    # Client-side LaTeX/MD + KaTeX compiler
│           └── documentExporters.ts # PDF, DOCX, MD, TEX, BIB, CSV, HTML export
└── README.md
```

---

## 6. Tech Stack

- **Frontend:** React 19, TypeScript 5.7, Vite 6, Tailwind CSS 3.4, Lucide React, Recharts
- **Rendering & Exports:** KaTeX, `jsPDF`, `docx`, `file-saver`, `sql.js` (WebAssembly SQLite)
- **Backend-as-a-Service:** Supabase (Postgres + Row-Level Security + Auth + Storage)
- **Hosting:** GitHub Pages (static SPA via GitHub Actions)

---

## 7. Quick Start & Deployment

```bash
# Install dependencies & run dev server
cd web
npm install
npm run dev

# Typecheck & production build
npm run typecheck && npm run build
```

Push to `main` to trigger automatic build and deployment via GitHub Actions to `https://shounakshelke.github.io/Project-McLM/`.
