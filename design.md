# Project McLM v3.1 — Design System (`design.md`)

> **Version:** `v3.1.0`  
> **Themes:** 3-Mode Adaptive System (**General Light**, **Studio Dark**, **Dark E-Ink Paper**)  
> **Live Portal:** https://shounakshelke.github.io/Project-McLM/  
> **Core Principle:** Clean 3-theme contrast, 24 UI patterns, 60–120fps GPU-composited motion, mobile/wrapper-friendly semantic hooks, and 100% functional parity.

---

## 1. Design Philosophy

Project McLM v3.1 delivers a refined, spacious research workspace while preserving all three classic viewing modes:

- **General Light (`:root`):** Crisp `#F6F7FA` / `#FFFFFF` paper canvas with classic crimson accent (`#B7202E`).
- **Studio Dark (`html.dark`):** Deep `#06070A` / `#0B0D13` / `#12151F` canvas with cobalt accent (`#638CFF`).
- **Dark E-Ink Paper (`html.eink`):** Matte charcoal `#141413` / `#1C1C1A` with warm parchment ink (`#D9D4C8` / `#EBE6DC`) and subtle paper grain.
- **Authentic Print Isolation:** Academic A4 previews inside `Library` and `Library` (`PaginatedPaperPreview`) always remain crisp white sheets so IEEE, Springer, ACL, and Markdown manuscripts preview identically to PDF exports.
- **Focused Research Canvas:** Workspace KPI stats (`Active Tracks`, `Tracked Papers`, `Survey Collection`, `Benchmark Runs`, `Library`, `Drafts`, `Theme`) live inside **4B-Instruct** drawer (`BackupDrawer.tsx`), keeping the Research view uncluttered.
- **Mobile & Scraper Readiness:** Root and section nodes expose `data-mclm-*` attributes, OpenGraph/mobile meta tags in `index.html`, safe-area padding, and read-only `window.__MCLM_META__` metadata without altering existing code paths.

---

## 2. Design Tokens Reference (`web/src/index.css`)

| Token | Light (`:root`) | Dark (`html.dark`) | E-Ink (`html.eink`) |
| :--- | :--- | :--- | :--- |
| `--ink-void` | `#F6F7FA` | `#06070A` | `#141413` |
| `--ink-base` | `#EEF0F5` | `#0B0D13` | `#1A1A18` |
| `--ink-elevated` | `#FFFFFF` | `#12151F` | `#21201E` |
| `--ink-popover-bg` | `rgba(255,255,255,0.98)` | `#0B0D13` | `#1C1C1A` |
| `--ink-text-primary` | `#111827` | `#F4F6FB` | `#EBE6DC` |
| `--ink-text-secondary` | `#4B5563` | `#9BA3B5` | `#ACA79B` |
| `--ink-accent` | `#B7202E` | `#638CFF` | `#D9D4C8` |
| `--ink-accent-contrast` | `#FFFFFF` | `#06070A` | `#141413` |
| `--ink-success` | `#047857` | `#34D399` | `#8FB39B` |
| `--ink-warning` | `#B45309` | `#FBBF24` | `#C7926A` |
| `--ink-danger` | `#DC2626` | `#FB7185` | `#D98276` |

### Spring Physics (`web/src/components/ui/MotionPrimitives.tsx`)

| Token | Configuration | Usage |
| :--- | :--- | :--- |
| `SPRING_SNAPPY` | `{ type: "spring", stiffness: 500, damping: 30, mass: 0.8 }` | Pills, menus, buttons, command palette |
| `SPRING_FLUID` | `{ type: "spring", stiffness: 280, damping: 26, mass: 1 }` | Search expand, tracing beam, drawers |
| `SPRING_SQUASH` | `{ type: "spring", stiffness: 600, damping: 18, mass: 0.6 }` | Toggle squash, success checkmark pops |

---

## 3. The 24-Reference UI Catalog

| # | Reference / Inspiration | Pattern in Project McLM v3.1 | Exact File / Path |
| :- | :--- | :--- | :--- |
| 1 | `upscayl.org` | Hero App-Frame macOS bezel showcase with ambient glow | `web/src/components/ui/ObsidianPrimitives.tsx` (`HeroAppFrame`), `LoginPage.tsx` |
| 2 | `awesmos.com` | Editorial Rhythm & Mini Bento capability strip | `web/src/components/ui/ObsidianPrimitives.tsx` (`BentoCard`), `LoginPage.tsx` |
| 3 | `orbui.dev` | Ambient Reactive GPU-accelerated drifting radial orbs | `web/src/components/ui/MotionPrimitives.tsx` (`AmbientInkOrbs`), `App.tsx`, `LoginPage.tsx` |
| 4 | `boardui.com` | Structured workspace panels & 4B-Instruct stats snapshot | `BackupDrawer.tsx`, `ResearchView.tsx`, `PaperDetailView.tsx`, `LibraryView.tsx` |
| 5 | `spell.sh` | Keyboard-first `<kbd>` keycaps & `⌘K` Command Palette | `web/src/components/ui/CommandPalette.tsx`, `.ink-kbd` in `index.css` |
| 6 | `ui.aceternity.com` | Pointer-tracking spotlight fill & glowing tracing beam | `VelocityTiltCard`, `TracingBeamSteps` |
| 7 | `hover.dev` | Tactile directional sheen & hover nudges | `.ink-hover-slide`, `Navbar.tsx` |
| 8 | `cult-ui.com` | Floating Dynamic Dock with noise texture & magnify | `FloatingDockItem`, `Navbar.tsx` |
| 9 | `smoothui.dev` | Shared-element layout transitions across modes & tabs | `App.tsx` (`AnimatePresence`), `TapPillGlide` |
| 10 | `magicui.design` | Shimmer CTAs & traveling conic Border Beam | `.ink-shimmer`, `.ink-border-beam-ring` |
| 11 | `horizonx.so` | Larger command topbar, `1px` hairlines & live status dot | `LiveStatusDot`, `Navbar.tsx` |
| 12 | `beui.dev` | Full ARIA roles, `:focus-visible` rings, `Esc` handlers | `ToggleSquash`, `ActionDialogs.tsx`, `CommandPalette.tsx` |
| 13 | `reactbits.dev` | Kinetic staggered blur-in typography & animated counters | `KineticText`, `AnimatedCounter` |
| 14 | `coss.com/ui` | Disciplined spacing scale & rounded-xl/2xl anatomy | `tailwind.config.js`, `index.css` |
| 15 | **Toggle Squash** | `role="switch"` thumb stretches (`scaleX: 1.25, scaleY: 0.85`) | `ToggleSquash`, `ToggleSquashButton` |
| 16 | **Hold to Confirm** | `800ms` progress fill + SVG ring; early release cancels | `HoldToConfirmButton`, `ActionDialogs.tsx` |
| 17 | **Magnetic Button** | Dual-layer cursor pull with inner parallax | `MagneticButton` |
| 18 | **Tap Pill Glide** | Glowing pill gliding between tabs via `layoutId` | `TapPillGlide`, `Navbar.tsx`, `ResearchView.tsx` |
| 19 | **Skeleton Handoff** | Zero-CLS shimmering placeholders with crossfade | `WorkspaceSkeletonGrid`, `App.tsx` |
| 20 | **Button of Progress** | `Idle → Processing → Success` checkmark morph | `ProgressActionButton`, `Navbar.tsx` |
| 21 | **Origin Aware Menu** | Dynamic `transform-origin` computed from trigger | `OriginAwarePopover`, `ActionDialogs.tsx`, `Navbar.tsx` |
| 22 | **Search Expand** | Compact glass pill expanding on click or `/` (`Esc` collapses) | `ExpandableSearchInput` |
| 23 | **Velocity Tilt** | Pointer-velocity 3D tilt + glare damping to `0deg` | `VelocityTiltCard` |
| 24 | **Liquid Glass** | Theme-adaptive frosted glass + inset top catchlight | `.mclm-liquid-glass`, `LiquidGlassPanel` |

---

## 4. Mobile & Scraper Compatibility

Non-destructive hooks for mobile webviews, PWAs, and lightweight scrapers:
- **DOM Attributes:** `data-mclm-app="Project McLM"`, `data-mclm-version="3.1"`, `data-mclm-theme`, `data-mclm-mode`, `data-mclm-role`, `data-mclm-section`, `data-mclm-subtab`.
- **Window Metadata:** Read-only `window.__MCLM_META__` exposing `{ app, version, theme, mode, role, counts }`.
- **Head Meta Tags:** `application-name`, `format-detection`, `og:title`, `og:description`, `og:type`, `apple-mobile-web-app-*`.
- **Safe-Area Layout:** Bottom dock & `<main>` respect `env(safe-area-inset-bottom)` with zero horizontal overflow across `390px`–`1440px+`.

---

## 5. Contributor Guidelines

1. **Always support all 3 themes:** Use semantic tokens (`bg-ink-elevated`, `bg-ink-base`, `text-ink-primary`, `text-ink-secondary`, `text-ink-accent`, `text-ink-accent-contrast`, `border-ink-border`, `var(--ink-popover-bg)`). Never hardcode dark-only backgrounds or text.
2. **GPU Animation Budget:** Animate `transform`, `opacity`, `clip-path`, and `filter` under `<MotionConfig reducedMotion="user">`.
3. **Testing Gate:** Run `npm run typecheck`, `npm run build`, and `npx playwright test` before pushing to `main`.
