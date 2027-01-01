# Project McLM v3.1 — Design System (`design.md`)

> **Version:** `v3.1.0`  
> **Themes:** 3-Mode Adaptive System (**Carbon Dark** default, **Paper Light**, **Dark E-Ink Paper**)  
> **Core Principle:** High-contrast crimson/white/black visual hierarchy (`design.md` v4.0.0) harmonized with Dark E-Ink Paper, Supabase-synced Document Suite (`.md`, `.docx`, `.pdf`), categorized Home Folder Gallery, floating Storage Tree Popup, and GPU-composited 60fps motion.

---

## 1. Color Palette & 3-Theme Tokens (`web/src/index.css`)

| Token | Carbon Dark (`html.dark`, default) | Paper Light (`:root` / `html.light`) | Dark E-Ink (`html.eink`) |
| :--- | :--- | :--- | :--- |
| `--ink-void` | `#000000` | `#FFFFFF` | `#141413` |
| `--ink-base` | `#0A0B0E` | `#F6F6F8` | `#1A1A18` |
| `--ink-elevated` | `#121318` | `#FFFFFF` | `#21201E` |
| `--ink-popover-bg` | `rgba(12, 13, 16, 0.94)` | `rgba(255, 255, 255, 0.96)` | `#1C1C1A` |
| `--ink-border-subtle` | `rgba(255, 255, 255, 0.10)` | `rgba(0, 0, 0, 0.10)` | `rgba(235, 230, 220, 0.12)` |
| `--ink-text-primary` | `#FFFFFF` | `#000000` | `#EBE6DC` |
| `--ink-text-secondary` | `#A1A6B0` | `#4A4F59` | `#ACA79B` |
| `--ink-accent` | `#E80020` | `#E80020` | `#D9D4C8` |
| `--ink-accent-deep` | `#7A0010` | `#7A0010` | `#5B574F` |
| `--ink-accent-bright` | `#FF3B48` | `#FF3B48` | `#EBE6DC` |
| `--ink-accent-secondary` | `#FFF200` | `#FFF200` | `#C7926A` |
| `--ink-accent-contrast` | `#FFFFFF` | `#FFFFFF` | `#141413` |
| `--ink-success` | `#22C55E` | `#047857` | `#8FB39B` |
| `--ink-warning` | `#FFF200` | `#B45309` | `#C7926A` |
| `--ink-danger` | `#FF3B48` | `#DC2626` | `#D98276` |

## 2. Typography

- **Display / Headings:** `Space Grotesk` (500–700)
- **Body:** `Inter` (400–700)
- **Mono / Badges / Telemetry:** `JetBrains Mono` (400–700)

## 3. Core Modules (v3.1)

1. **Home Gallery (`/`):** Categorized folder & nested subfolder Bento gallery with live rolling counters, `ExpandableSearch`, `TapPillGlide` category pills, breadcrumbs, and Owner CRUD (`HoldToConfirmButton` deletes).
2. **Library Studio (`/library` & `/library/:docId`):**
   - **Markdown (`.md`) Reader & Editor** with debounced auto-save and one-click Convert to PDF (download or save to Library folder).
   - **DOCX (`.docx`) Google Docs-style WYSIWYG Editor** with formatting toolbar, tables, page breaks, `.docx` export, and one-click Convert to PDF.
   - **Adobe-Style PDF Reader (`.pdf`)** with left collapsible rail (Thumbnails, Outline, Info), center high-DPI `pdfjs-dist` canvas, top toolbar (Page Nav, Select/Pan, Zoom, Find, Print, Download), and right collapsible tools panel.
3. **Storage Tree Popup (`⌘B` / `Ctrl+B`):** Floating Liquid Glass collapsible Folder → Subfolder → File explorer with `MD` / `DOCX` / `PDF` badges and instant filter.
4. **Supabase Backend & RBAC (`web/supabase/migrations/001_library_schema.sql`):**
   - `folders` and `documents` tables + `library-files` storage bucket.
   - Guest (`anon`) read-only (`is_public = true`).
   - Owner (`authenticated`) full CRUD.
