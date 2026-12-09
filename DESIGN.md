# DESIGN.md — velo Admin Design System Contract

`velo` is a calm, warm-surface, high-clarity **framework-agnostic HTML5 + CSS3 Admin UI Kit** built on a calm pastel visual language and engineered for real production ergonomics, accessibility, and effortless porting to Laravel Blade, Next.js, Vue, HTMX, or PHP native.

---

## 1. Visual DNA & Anti-AI-Slop Principles

1. **Atmospheric Quiet Chrome:**
   - **Light Mode:** Unified cool pearl-slate chrome (`#f4f5f9`) shared seamlessly across sidebar, topbar, and workspace canvas, separated only by crisp `1px` `--border-subtle` hairlines.
   - **Dark Mode:** Unified deep obsidian-slate chrome (`#0f1118`) shared across sidebar, topbar, and workspace canvas (`#151924` columns, `#1a1f2d` elevated cards/controls) — never pitch-black neon.
   - **Single Elevation Rule:** Columns, toolbars, and structural containers use crisp `1px` hairline borders (`--border-subtle`). Only the active sidebar capsule, popovers, dialogs, and primary dropdowns carry soft offset shadows (`--shadow-float`). Never stack thick borders under heavy shadows.
2. **Restrained High-Contrast Actions:**
   - Primary CTA buttons use solid near-black (`#111216` in Light / `#f4f5f8` in Dark) for unmistakable focal clarity.
   - Brand accent (`#4a23cc` royal indigo-violet) is reserved for the `velo` mark, active nav icon/badge, checked toggles, and `:focus-visible` rings.
3. **Hue-Matched Pastel Cards (WCAG 2.2 AA Calibrated):**
   - Cards use borderless soft pastel fills (`data-tint="blue|lilac|rose|amber|mint|pink|sky"`) with **hue-matched inks** mathematically solved in `oklch()` to preserve `velo`'s pastel harmony **while clearing >= 4.5:1 contrast** (initial uncalibrated rose/mint/pink/sky inks fell between `3.2:1` and `4.2:1` and were darkened cleanly).
   - Tag chips inside cards use translucent white pills (`rgba(255,255,255,0.74)` Light / `rgba(255,255,255,0.10)` Dark) with hue-matched text (`>= 5.0:1`).
4. **No AI Slop:**
   - Zero decorative background blobs/doodles, zero rainbow icon circles, zero gradient text, zero forced 4-column vanity KPI grids, zero emojis in UI controls (uniform `1.5px` stroke inline SVG icons only), and `font-variant-numeric: tabular-nums` on all numbers, dates, and counters.

---

## 2. CSS Cascade & File Architecture

All stylesheets declare a strict cascade order upfront in `assets/css/base.css`:

```css
@layer reset, tokens, base, layout, components, utilities;
```

| File | Responsibility | Porting Strategy |
|---|---|---|
| `assets/css/tokens.css` | Light/Dark `oklch()` & hex tokens, 7 calibrated pastel tints, spacing (`4px/8px` grid), radii, typography, shadows, density variables | Import once at app root; customize brand/accent in `:root` |
| `assets/css/base.css` | Cascade order, targeted element reset (no `*` overrides), typography scale, `:focus-visible`, `scrollbar-color`, `::selection`, `.visually-hidden`, `.skip-link` | Import once at app root |
| `assets/css/shell.css` | App shell grid, collapsible desktop rail + mobile drawer, atmospheric sidebar, floating active nav capsule, topbar `⌘K` search, theme/density controls | Map directly to `layouts/admin.blade.php` or `AdminLayout.tsx` |
| `assets/css/components.css` | Buttons, inputs, toggles, tags, soft pill-percent bars, checklists, pastel cards, Kanban columns, data tables (`@container` responsive), `<dialog>` modals/drawers, `popover` menus, toasts, skeleton/empty/error states | Framework-agnostic class & `data-*` API (`class="w-btn"`, `data-tint="mint"`) |
| `assets/css/pages.css` | Page-specific compositions (Kanban board strip, Overview asymmetric bento, Split-pane settings, Auth card, Component catalog grid) | Copy only the page patterns your app uses |
| `assets/js/velo.js` | Zero-dependency progressive ES module: `<dialog>` helpers, `popover` ARIA sync, `⌘K` command palette, sidebar/mobile drawer, theme & density persistence, interactive task creation/filter/table demo | Keep as vanilla script or replace gradually with Livewire/React/Vue state |

---

## 3. Calibrated Pastel Tint Contract (`data-tint`)

| Tint | Light Surface | Light Ink (Heading) | Light Muted Ink | Light Accent (Progress/Checks) | Dark Surface | Dark Ink |
|---|---|---|---|---|---|---|
| `blue` | `#d6e2fb` | `#0b4593` (`7.05:1`) | `#305da0` (`5.04:1`) | `#2d7ae6` (`3.20:1`) | `#16202e` | `#98b7e6` (`8.01:1`) |
| `lilac` | `#dcd7fc` | `#423494` (`7.05:1`) | `#564fa1` (`5.01:1`) | `#7364e7` (`3.22:1`) | `#1d1d2e` | `#afb0e4` (`8.01:1`) |
| `rose` | `#fbd8d8` | `#881e2e` (`7.01:1`) | `#994047` (`5.01:1`) | `#d84758` (`3.21:1`) | `#2d1919` | `#e3a4a5` (`8.00:1`) |
| `amber` | `#fae6d0` | `#734005` (`7.02:1`) | `#90530e` (`5.04:1`) | `#be6d05` (`3.22:1`) | `#2a1c0f` | `#d9ac84` (`8.01:1`) |
| `mint` | `#d1f4e5` | `#035a3c` (`7.02:1`) | `#12724f` (`5.02:1`) | `#029666` (`3.20:1`) | `#10241b` | `#87c3a5` (`8.04:1`) |
| `pink` | `#fce2f5` | `#7b2d73` (`7.03:1`) | `#8d4a85` (`5.02:1`) | `#c457b8` (`3.21:1`) | `#281a26` | `#d4a6cd` (`8.01:1`) |
| `sky` | `#d2eff8` | `#0a5464` (`7.08:1`) | `#0f6c7f` (`5.02:1`) | `#078ea7` (`3.21:1`) | `#0b2329` | `#7ac0d2` (`8.00:1`) |

---

## 4. Declarative Component API & Porting Guide

### Class & Attribute Prefix (`w-*`)
Every component uses the `w-` prefix (`w-card`, `w-btn`, `w-tag`, `w-table`, `w-dialog`, `w-drawer`, `w-popover`) so classes never collide with Bootstrap, Tailwind utilities, or third-party CMS styles.

### Quick Porting Patterns
- **Laravel Blade:** Split `shell.css` header + sidebar into `resources/views/layouts/velo.blade.php` (`@yield('content')`, `@stack('dialogs')`). Turn `.w-task-card`, `.w-btn`, and `.w-badge` into anonymous Blade components (`<x-velo.task-card tint="blue" />`) accepting `data-tint="{{ $tint }}"`.
- **Next.js / React:** Import `tokens.css`, `base.css`, `shell.css`, `components.css` in `app/layout.tsx` before local module styles. Wrap `<dialog>` and `[popover]` refs with `showModal()` or native `command`/`commandfor` attributes.
- **HTMX / Alpine / Livewire:** Because visual state binds directly to `data-theme`, `data-density`, `data-tint`, `aria-current="page"`, `[open]`, and `:popover-open`, server-rendered HTML swaps style instantly with zero re-initialization overhead.

---

## 5. Motion, Soft Surfaces & Table Sorting Contracts

- **Easing & Drawer Timing:** `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` for standard UI transitions; `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)` with `--dur-drawer: 260ms` for drawers and sheets.
- **Top-Layer `@starting-style` Policy:** Non-`⌘K` `<dialog>` (`dialog.w-dialog`, `dialog.w-drawer`), `[popover].w-popover`, and `.w-toast` animate entry/exit via `@starting-style` and `transition-behavior: allow-discrete` (with `data-closing` / `data-leaving` fallbacks in `velo.js`). `#velo-cmdk` is intentionally excluded so `⌘K` opens instantaneously.
- **Borderless Nested Surfaces (`.w-soft-panel`):** Never nest a bordered `.w-card` inside another `.w-card`. Use `.w-soft-panel` for grouped fieldsets, skeleton previews, or inline playgrounds inside a parent card.
- **Enterprise Primitives & Pages:** Includes tooltips (`[data-tooltip]`), segmented controls (`.w-segmented`), loading spinners (`[aria-busy="true"]`), accordions (`.w-accordion`), pagination (`.w-pagination`), multi-step wizards (`.w-stepper`), searchable multi-select comboboxes (`.w-combobox`), dropzones (`.w-dropzone`), timeline & audit diffs (`.w-timeline`, `.w-diff-grid`), infolists (`.w-dl`), sticky unsaved-changes bar (`.w-unsaved-bar`), Kanban drag-and-drop, Workspace Switcher (`#ws-switcher-popover`), 9-tab Enterprise Settings (`settings.html`), Calendar & Schedule (`calendar.html`), and System Error templates (`errors.html`).
- **Menu Lists (`.w-menu-list` / `.w-menu-item`):** Used inside `[popover]` action menus (e.g., `#card-options-popover`, `#popover-playground-demo`) with `.w-menu-item-danger` for destructive actions.
- **Table Sorting (`th[aria-sort]`):** Sortable headers toggle `aria-sort="ascending"` / `aria-sort="descending"` on the parent `<th>`; CSS renders the active sort direction chevron automatically.

---

## 6. Typography Scale & Topbar/Header Contract

- **Self-Hosted Offline Font Stack:** `assets/fonts/plus-jakarta-sans-latin.woff2` + `plus-jakarta-sans-latin-ext.woff2` (`400–700` variable OFL 1.1) are bundled locally via `@font-face` inside `@layer tokens` (`tokens.css`). Both `--font-display` and `--font-sans` lead with `'Plus Jakarta Sans'` (zero external CDN, zero `Inter`). `font-optical-sizing: auto` is enabled on `html`.
- **Single-Row Breadcrumb Topbar + Single `<h1>`:** The `64px` topbar (`--bg-canvas` + `1px` `--border-subtle` bottom hairline) renders a single-line `.w-breadcrumb` (`Workspace / Page`) alongside `⌘K` search and utility controls — never duplicating the `<main>` `<h1>` title. `.w-main` uses `1.5rem` (`24px`) top padding for clear Gestalt separation, and `.w-page-desc` uses `max-inline-size: 76ch` for clean single-line subtitles on desktop.
- **Proportional Scale (`tokens.css`):** `--text-2xs` (`12px` floor for micro pills/tags/nav headings/timestamps), `--text-xs` (`12px`, notes/checklists/table `thead th`), `--text-sm` (`13px`, buttons/nav links/labels/column titles/card subtitles/breadcrumbs), `--text-base` (`14px`, body/page descriptions/inputs/table `tbody th` & `td`), `--text-md` (`15px`, task titles `<h3>`), `--text-lg` (`16px`, section titles `<h2>`/dialog titles), `--text-xl` (`18px`, brand wordmark), `--text-2xl` (`24px`, page `<h1>` = `1.71×` body, `1.85×` breadcrumb), `--text-3xl` (`28px`, hero KPI values).
- **Tracking & Leading Discipline:** Tight negative tracking (`--tracking-display: -0.025em`) applies only to display sizes (`>= 24px`); small UI labels & column headers use `--tracking-ui: 0em`; uppercase section labels use `--tracking-caps: 0.06em`.


### Apple HIG Audit & Hardening Notes
- **Appearance & Auto Mode:** `[data-theme-mode="system"]` follows OS `prefers-color-scheme` on first visit and reset, with a 3-way `Auto / Light / Dark` segmented control in `#dialog-theme-customizer` and `settings.html`.
- **Optical Typography:** `h1` / `.w-page-title` (`28px`) uses `+0.008em` tracking (SF Pro Display), while `17px` `.w-card-title` uses `-0.022em` tracking per Apple HIG macOS tracking tables.
- **Touch & Pointer Ergonomics:** Tablet (`<=63.99rem`) and `pointer: coarse` viewports enforce `>=44px` (`2.75rem`) hit targets and `16px` (`--text-lg`) input font-size to prevent iOS Safari auto-zoom, while desktop macOS toolbar icon buttons align at `32px` (`2rem`).
- **Accessibility & Liquid Glass:** `prefers-reduced-transparency: reduce` disables backdrop blur across surfaces and `dialog::backdrop`; `prefers-contrast: more` boosts foreground and accent contrast; `dialog.w-cmdk::backdrop` avoids double-stacked blur; toasts pause auto-dismiss on keyboard `focusin`.
- **Sidebar Hierarchy Trade-off:** The 3-level `#nav-team-sub` → `#nav-roles-sub` tree is intentionally preserved as a UI Kit capability showcase (tested by `scripts/verify.mjs`), while macOS HIG recommends `<=2` levels for production apps.
- **OpenDesign Apple Alignment (`design-systems/apple`):** `:root[data-surface="apple"]` adopts `--ease-out: cubic-bezier(0.28, 0, 0.22, 1)`, `'SF Mono'` `--font-mono`, `--radius-pill: 980px`, and lift-on-hover / darken-on-press WCAG-calibrated CTA blue (`#0066cc` → `#0070e0`/`#0071e3` → `#0055b3`/`#0052a8`), verified by computed Light/Dark WCAG 2.2 AA checks in `scripts/verify.mjs`.
- **HIG Doctor & Apple Runtime Hardening:** Audited via `npx hig-doctor . --fail-on moderate` (`hig-doctor.config.json` + `.hig-baseline.json`), zero `outline: none` / `!important` / undeclared CSS vars, semantic `<header>`/`<footer>`/`<hr>` landmarks, WCAG-calibrated Apple `--status-*` tokens, full `modules.css` & `.w-app-footer` Apple parity, `env(safe-area-inset-*)`, `@media (forced-colors: active)`, and 23-page Apple Light/Dark contrast + mobile `>= 44px` touch target verification in `scripts/verify.mjs`.

### OpenDesign Craft Alignment
- **Pre-Mounted Live Region & Inline Alerts:** `#velo-toast-region[aria-live="polite"]` is mounted at `boot()` before any toast fires, and every `.w-field-error` carries `role="alert"`.
- **Progressive No-JS Forms & Blur-Then-Recover Validation:** Live `<form>` elements omit static `novalidate` (set `form.noValidate = true` in JS), pair `:user-invalid` with `[aria-invalid="true"]` in `components.css`, and validate on `blur` (never on first keystroke) before clearing immediately on valid `input`.
- **RTL/Bidi Readiness:** Email inputs and OTP groups declare `dir="ltr"`, rendered mixed-script values use `<bdi dir="ltr">`, and CSS uses zero physical `margin-left`/`padding-left`/`border-left`/`text-align: left` properties.
- **Tactile Press & Scroll Containment:** `:active` press feedback uses `0s` transition duration for instant response, while `[popover].w-popover` and `.w-nav-scroll` enforce `overscroll-behavior: contain`.
- **Automated Craft Gates (`scripts/verify.mjs`):** Enforces zero Tailwind-indigo hexes outside `tokens.css`, zero `transition: all`, zero `100vh`, zero external placeholder CDNs, zero filler copy, `role="alert"` on `.w-field-error`, and `dir="ltr"` on `type="email"` inputs.
- **Neo-Brutalism (`data-surface="brutal"`):** Warm cream `#f5f0e1` / matte charcoal `#141417` canvas, `2px solid` ink borders, `0px`-blur hard offset shadows, mechanical `translate(2px, 2px)` press physics, and WCAG 2.2 AA-calibrated Pop Yellow `#ffde00` CTAs.
- **Enterprise Module Primitives (`assets/css/modules.css`) & Bilingual i18n (`assets/js/velo-i18n.js`):** 100% token-driven business primitives (currency/stepper/rating/strength inputs, KPI sparklines, balance bar, tree-table, zero-JS SVG charts, approval chain, omnichannel chat, POS cart, digital sign) plus extensible `EN`/`ID` localization (`registerLocale()`). Shell parity across all 7 pages is synced via `node scripts/sync-shell.mjs`.
- **Switchable Shell Layout (`data-layout-width`, `data-nav-pos`, `data-layout-footer`):** Adopts Fuse `Layout1` ergonomic placement (start-side sidebar toggle + quick shortcuts + breadcrumb; end-side utility cluster with `⌘K`, `EN/ID`, density, Light/Dark, fullscreen, docs, notifications; edge-docked Theme Customizer tab; optional `.w-app-footer`; and `.w-page-band` header band) while keeping 100% of `velo`'s visual themes (`Default`, `Aura Glass`, `Apple HIG`, `Neo-Brutalism`) intact.
