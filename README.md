# Project McLM v3.1

**Research Workspace & Supabase-Synced Library (Markdown, DOCX, PDF)** by **Shounak Shelke**.

> **Version:** `v3.1.0`  
> **Themes:** 3-Mode Adaptive System (**General Light**, **Studio Dark**, **Dark E-Ink Paper**)  
> **Live Portal:** https://shounakshelke.github.io/Project-McLM/

---

## Key Features (v3.1)

1. **Research Workspace (Default Tab)**
   - Collapsible **Research Tracks**, paper tracker, NLP search, bulk select/edit/delete, benchmark dashboards, and survey collection.
2. **Library (Pure Supabase Folders & Documents)**
   - **Folders-first Home:** Displays only folders at the root; click into any folder to view nested subfolders and documents.
   - **Three-dot (`⋮`) action menus** on folders and documents: **Show Preview** modal, **Open in Editor / Reader**, **Download as…** (`.md`, `.docx`, `.pdf`), **Move to Folder**, **Select**, and **Hold to Delete** (`800ms` confirmation ring).
   - **Bulk Selection:** Tick-box selection with bulk **Move** and **Hold to Delete Selected**.
   - **Compact A4 Document Studios:**
     - **Markdown (`.md`)** split/edit/preview studio with A4 window, zoom + trackpad pinch (`Ctrl/Cmd + Scroll`), and PDF conversion.
     - **DOCX (`.docx`)** WYSIWYG rich-text editor inside an A4 page window with zoom + trackpad pinch, `.docx` export, and PDF conversion.
     - **PDF (`.pdf`)** Adobe-style reader with collapsible left rail (Pages, Outline, Info), right tools panel, search, print, download, and zoom + trackpad pinch.
3. **4B-Instruct Drawer (Settings, Command & Backup Vault)**
   - Renamed from *The Skrewer* to **4B-Instruct**.
   - Hosts the **Command Search (`⌘K`)** bar (searches papers, surveys, AND full Library document titles, filenames, extensions, summaries, and content).
   - Includes workspace KPI stats, release notes, JSON/SQLite backup & restore, and repository links.
4. **Pure Supabase Backend & RBAC**
   - Schema: [`web/supabase/migrations/001_library_schema.sql`](web/supabase/migrations/001_library_schema.sql)
   - Tables: `public.folders` (nested subfolders), `public.documents` (`md`, `docx`, `pdf`), and storage bucket `library-files`.
   - Zero `localStorage` caching for Library documents — start clean and create everything fresh in Supabase.
   - **Guest (`anon`)**: Read-only access where `is_public = true`.
   - **Admin (`authenticated`)**: Full CRUD via Supabase Auth & RLS.

---

## Development

```bash
cd web
cp .env.example .env   # add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```

### Verification

```bash
cd web
npm run typecheck
npm run build
npx playwright test tests/library.spec.ts
```

## Design System

See [`design.md`](design.md) for the complete Project McLM v3.1 3-theme design token reference and UI pattern catalog.
