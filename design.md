# Project McLM v3.0 — "Obsidian Ink" Design System (`design.md`)

> **Version:** `v3.0.0`  
> **Theme Identity:** Single-Theme **Obsidian Ink**  
> **Live Portal:** https://shounakshelke.github.io/Project-McLM/  
> **Core Principle:** Zero dual-theme complexity. Zero visual flash. Locked 60–120fps GPU-composited motion. 100% functional parity with v2.1.

---

## 1. Design Philosophy

Project McLM v3.0 replaces the previous 3-way Light / Dark / E-Ink theme switcher with a single, ultra-refined **Obsidian Ink** environment engineered specifically for long academic research sessions:

- **Zero Theme Flash & Zero Cognitive Overhead:** Removing multi-theme branching eliminates CSS divergence, contrast bugs, and maintenance overhead. Every surface, chart, dialog, and badge shares one cohesive perceptual luminance ladder.
- **High-Contrast Ergonomics:** Primary copy uses crisp off-white (`#F4F6FB`) over deep obsidian (`#06070A` / `#0B0D13` / `#12151F`) with Electric Cobalt (`#638CFF`) reserved strictly for focus, active navigation, and interactive affordances.
- **Authentic Paper Isolation:** Academic print previews inside `LM-Studio` and `Library` (`PaginatedPaperPreview`) intentionally remain crisp white A4 sheets framed against the obsidian desk so IEEE, Springer, ACL, and Markdown manuscripts preview identically to print PDFs.
- **Motion Physics as Feedback:** Every micro-interaction runs strictly on GPU-composited properties (`transform`, `opacity`, `clip-path`, `filter`) wrapped in `<MotionConfig reducedMotion="user">`.

---

## 2. Design Tokens Reference

### 2.1 Color & Surface Tokens (`web/src/index.css`)

| Token | Value | Purpose |
| :--- | :--- | :--- |
| `--ink-void` | `#06070A` | Deepest root canvas & backdrop |
| `--ink-base` | `#0B0D13` | Primary recessed surface, inputs, toolbars |
| `--ink-elevated` | `#12151F` | Cards, workspace panels, modals, drawers |
| `--ink-glass` | `rgba(18, 21, 31, 0.58)` | Liquid Glass translucent fill |
| `--ink-glass-hover` | `rgba(28, 33, 48, 0.72)` | Interactive glass hover state |
| `--ink-border-subtle` | `rgba(255, 255, 255, 0.06)` | Hairline structural dividers |
| `--ink-border-specular` | `rgba(255, 255, 255, 0.16)` | Inset top-edge Liquid Glass catchlight |
| `--ink-border-active` | `rgba(124, 156, 255, 0.45)` | Active/hover interactive border |
| `--ink-text-primary` | `#F4F6FB` | Primary headings & readable body copy |
| `--ink-text-secondary` | `#9BA3B5` | Muted descriptions & metadata |
| `--ink-text-tertiary` | `#5D6578` | Micro-labels, shortcut captions |
| `--ink-accent` | `#638CFF` | Electric Cobalt Ink primary accent |
| `--ink-accent-glow` | `rgba(99, 140, 255, 0.28)` | Focus halos, active pills, tracing beams |
| `--ink-success` | `#34D399` | Verified saves, submitted status, emerald pops |
| `--ink-warning` | `#FBBF24` | In-review / dirty / warning indicators |
| `--ink-danger` | `#FB7185` | Destructive confirm / error alerts |

### 2.2 Typography, Radii & Elevation

| Category | Token / Class | Value |
| :--- | :--- | :--- |
| Display / Headings | `font-heading` / `font-display` | `Plus Jakarta Sans`, `Inter`, sans-serif |
| UI Body Copy | `font-sans` | `Inter`, `Plus Jakarta Sans`, sans-serif |
| Metrics / Keys / Code | `font-mono` | `JetBrains Mono`, ui-monospace |
| Radii | `--ink-radius-sm/md/lg/xl` | `0.5rem` / `0.75rem` / `0.875rem` / `1.125rem` |
| Z-Layers | `--ink-z-*` | canvas `0`, sticky `30`, dock `40`, popover `60`, modal `90`, palette `110` |

### 2.3 Global Spring Physics (`web/src/components/ui/MotionPrimitives.tsx`)

| Token | Configuration | Usage |
| :--- | :--- | :--- |
| `SPRING_SNAPPY` | `{ type: "spring", stiffness: 500, damping: 30, mass: 0.8 }` | Pills, menus, buttons, command palette |
| `SPRING_FLUID` | `{ type: "spring", stiffness: 280, damping: 26, mass: 1 }` | Search expand, tracing beam, panel shifts |
| `SPRING_SQUASH` | `{ type: "spring", stiffness: 600, damping: 18, mass: 0.6 }` | Toggle squash, success checkmark pops |

---

## 3. The 24-Reference UI Catalog

| # | Reference / Inspiration | Pattern in Project McLM v3.0 | Exact File / Path |
| :- | :--- | :--- | :--- |
| 1 | `upscayl.org` | Hero App-Frame macOS bezel showcase with ambient cobalt glow | `web/src/components/ui/ObsidianPrimitives.tsx` (`HeroAppFrame`), `LoginPage.tsx`, `OverleafStudioView.tsx` |
| 2 | `awesmos.com` | Editorial Rhythm & Asymmetric Bento Grid KPI ribbon | `web/src/components/ui/ObsidianPrimitives.tsx` (`BentoCard`), `ResearchView.tsx` |
| 3 | `orbui.dev` | Ambient Reactive GPU-accelerated drifting radial orbs | `web/src/components/ui/MotionPrimitives.tsx` (`AmbientInkOrbs`), `App.tsx`, `LoginPage.tsx` |
| 4 | `boardui.com` | Structured workspace panels with hairline headers & badges | `ResearchView.tsx`, `PaperDetailView.tsx`, `BenchmarkDashboard.tsx`, `LibraryView.tsx` |
| 5 | `spell.sh` | Keyboard-first `<kbd>` keycaps & `⌘K` Command Palette | `web/src/components/ui/CommandPalette.tsx`, `.ink-kbd` in `index.css` |
| 6 | `ui.aceternity.com` | Pointer-tracking spotlight card fill & glowing tracing beam | `VelocityTiltCard`, `TracingBeamSteps` (`ObsidianPrimitives.tsx`) |
| 7 | `hover.dev` | Tactile directional sheen & icon/text hover nudges | `.ink-hover-slide` in `index.css`, `Navbar.tsx`, `ResearchView.tsx` |
| 8 | `cult-ui.com` | Floating Dynamic Dock with subtle SVG noise & hover magnify | `FloatingDockItem`, `.ink-noise` (`ObsidianPrimitives.tsx`, `Navbar.tsx`) |
| 9 | `smoothui.dev` | Shared-element layout transitions across modes & tabs | `App.tsx` (`AnimatePresence`), `TapPillGlide`, `Navbar.tsx` |
| 10 | `magicui.design` | Shimmer CTAs & traveling conic Border Beam | `.ink-shimmer`, `.ink-border-beam-ring` (`index.css`, `MagneticButton`, `HeroAppFrame`) |
| 11 | `horizonx.so` | Razor-sharp `1px` hairlines & pulsing live status dot | `LiveStatusDot` (`ObsidianPrimitives.tsx`), `Navbar.tsx` |
| 12 | `beui.dev` | Full ARIA roles, visible `:focus-visible` cobalt rings, `Esc` handlers | `ToggleSquash`, `ActionDialogs.tsx`, `CommandPalette.tsx`, `index.css` |
| 13 | `reactbits.dev` | Kinetic staggered blur-in typography & animated counters | `KineticText`, `AnimatedCounter` (`ObsidianPrimitives.tsx`) |
| 14 | `coss.com/ui` | Minimalist 4px/8px spacing scale & rounded-xl/2xl anatomy | `tailwind.config.js`, `index.css` |
| 15 | **Toggle Squash** | `role="switch"` thumb stretches (`scaleX: 1.25, scaleY: 0.85`) & rebounds | `ToggleSquash`, `ToggleSquashButton` (`MotionPrimitives.tsx`) |
| 16 | **Hold to Confirm** | `800ms` progress fill + SVG ring; early release cancels cleanly | `HoldToConfirmButton` (`MotionPrimitives.tsx`), `ActionDialogs.tsx` |
| 17 | **Magnetic Button** | Dual-layer cursor pull with inner parallax & snappy snapback | `MagneticButton` (`MotionPrimitives.tsx`) |
| 18 | **Tap Pill Glide** | Glowing cobalt pill gliding between tabs via `layoutId` | `TapPillGlide` (`ObsidianPrimitives.tsx`), `Navbar.tsx`, `ResearchView.tsx` |
| 19 | **Skeleton Handoff** | Zero-CLS shimmering skeletons crossfading cleanly (`0.985 → 1.0`) | `WorkspaceSkeletonGrid` (`MotionPrimitives.tsx`), `App.tsx` |
| 20 | **Button of Progress** | `Idle → Processing → Success` emerald checkmark morph | `ProgressActionButton` (`MotionPrimitives.tsx`), `Navbar.tsx` |
| 21 | **Origin Aware Menu** | Dynamic `transform-origin` computed from trigger bounding box | `OriginAwarePopover` (`MotionPrimitives.tsx`), `ActionDialogs.tsx` |
| 22 | **Search Expand** | Compact glass pill expanding horizontally on click or `/` (`Esc` collapses) | `ExpandableSearchInput` (`MotionPrimitives.tsx`), `ResearchView.tsx`, `LibraryView.tsx` |
| 23 | **Velocity Tilt** | Pointer-velocity 3D perspective tilt + specular glare damping to `0deg` | `VelocityTiltCard` (`MotionPrimitives.tsx`), `ResearchView.tsx`, `LibraryView.tsx` |
| 24 | **Liquid Glass** | `backdrop-filter: blur(20px) saturate(160%)` + `1px` top specular highlight | `.mclm-liquid-glass`, `LiquidGlassPanel` (`index.css`, `ObsidianPrimitives.tsx`) |

---

## 4. Usage Examples & Accessibility Notes

### Toggle Squash (`role="switch"`)
```tsx
<ToggleSquash
  checked={tracksVisible}
  onChange={(next) => setTracksVisible(next)}
  label="Tracks Row"
/>
```
- Exposes `role="switch"` and `aria-checked={checked}`.
- Under `prefers-reduced-motion: reduce`, thumb skips squash scaling and performs a crisp snap.

### Hold to Confirm (`800ms`)
```tsx
<HoldToConfirmButton
  holdMs={800}
  label="Hold to Delete"
  onConfirm={handleDelete}
  className="rounded-xl border border-ink-danger/50 bg-ink-danger/15 px-4 py-2 text-xs font-bold text-ink-danger"
/>
```
- Supports both pointer press-and-hold and keyboard (`Space` / `Enter` hold).
- Releasing before `800ms` cancels immediately and resets progress to `0%`.

### Search Expand (`/` to open, `Esc` to collapse)
```tsx
<ExpandableSearchInput
  value={query}
  onChange={setQuery}
  placeholder="Filter papers..."
  ariaLabel="Search papers"
/>
```

### Command Palette (`⌘K` / `Ctrl+K`)
- Pressing `Cmd+K` or `Ctrl+K` anywhere opens the keyboard-first palette.
- Navigate with `ArrowUp` / `ArrowDown`, trigger with `Enter`, dismiss with `Escape`.

---

## 5. Contributor Guidelines

1. **Single Theme Only:** Never introduce `html.dark`, `html.eink`, or `dark:` utility variants. Always use Obsidian Ink tokens (`bg-ink-elevated`, `text-ink-primary`, `text-ink-accent`, `border-ink-border`, `.mclm-liquid-glass`).
2. **GPU Animation Budget:** Only animate `transform`, `opacity`, `clip-path`, and `filter`. Avoid animating `width`/`height` on dense grids; prefer `scaleX`/`scaleY` or `layoutId`.
3. **Zero Regression:** Keep Supabase RLS, base-path resolution (`%BASE_URL%`, `VITE_BASE_PATH`), and A4 paper print styles intact.
4. **Testing Gate:** Run `npm run typecheck`, `npm run build`, and Playwright E2E suite before pushing to `main`.
