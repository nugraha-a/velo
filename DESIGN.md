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
- **Single-Row Breadcrumb Topbar + Single `<h1>`:** The `64px` topbar (`--bg-canvas` + `1px` `--border-subtle` bottom hairline) renders a single-line `.w-breadcrumb` (`Workspace / Page`) alongside `⌘K` / `Ctrl K` search and utility controls — never duplicating the `<main>` `<h1>` title. `.w-main` uses `1.5rem` (`24px`) top padding for clear Gestalt separation, and `.w-page-desc` uses `max-inline-size: 76ch` for clean single-line subtitles on desktop.
- **Proportional Scale (`tokens.css`):** `--text-2xs` (`12px` floor for micro pills/tags/nav headings/timestamps), `--text-xs` (`12px`, notes/checklists/table `thead th`), `--text-sm` (`13px`, buttons/nav links/labels/column titles/card subtitles/breadcrumbs), `--text-base` (`14px`, body/page descriptions/inputs/table `tbody th` & `td`), `--text-md` (`15px`, task titles `<h3>`), `--text-lg` (`16px`, section titles `<h2>`/dialog titles), `--text-xl` (`18px`, brand wordmark), `--text-2xl` (`24px`, page `<h1>` = `1.71×` body, `1.85×` breadcrumb), `--text-3xl` (`28px`, hero KPI values).
- **Tracking & Leading Discipline:** Tight negative tracking (`--tracking-display: -0.025em`) applies only to display sizes (`>= 24px`); small UI labels & column headers use `--tracking-ui: 0em`; uppercase section labels use `--tracking-caps: 0.06em`.

### Apple HIG Audit & Hardening Notes
- **Appearance & Auto Mode:** `[data-theme-mode="system"]` follows OS `prefers-color-scheme` on first visit and reset, with a 3-way `Auto / Light / Dark` segmented control in `#dialog-theme-customizer` and `settings.html`.
- **Optical Typography:** `h1` / `.w-page-title` (`28px`) uses `+0.008em` tracking (SF Pro Display), while `17px` `.w-card-title` uses `-0.022em` tracking per Apple HIG macOS tracking tables.
- **Touch & Pointer Ergonomics (Wave 7 A1+A2):** Mobile (`< 40rem` / `max-width: 39.99rem`) decouples sleek visual boxes from touch hit-areas — keeping visual controls compact (`34×34px` icon/menu buttons, `36px` default buttons/inputs at `14px` `--text-base`, `30px` `.w-btn-sm`, `26px` `.w-chip`, `32×32px` `.w-page-btn`) while expanding invisible `::after` tap zones (`inset: -5px` / `-7px`) to enforce `>= 44×44px` effective hit-targets (§8, §11). Tablet (`40rem–63.99rem`) keeps proportional `36–38px` controls and Desktop (`>= 64rem`) shares `var(--control-h)` (`36px` comfortable / `32px` compact).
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
- **Switchable Shell Layout (`data-layout-width`, `data-nav-pos`, `data-layout-footer`):** Adopts Fuse `Layout1` ergonomic placement (start-side sidebar toggle + quick shortcuts + breadcrumb; end-side utility cluster with `⌘K` / `Ctrl K`, `EN/ID`, density, Light/Dark, fullscreen, docs, notifications; edge-docked Theme Customizer tab; optional `.w-app-footer`; and `.w-page-band` header band) while keeping 100% of `velo`'s visual themes (`Default`, `Aura Glass`, `Apple HIG`, `Neo-Brutalism`) intact.

---

## 7. Spacing & Rhythm Contract (Normative)

Single 4px grid. Components consume tokens only; no raw `px/rem` paddings outside this table (`0.375rem` / `6px` is the sole permitted half-step, used for crisp button/field micro-rhythm).

| Token | rem / px | Token | rem / px |
|---|---|---|---|
| `--space-1` | `0.25rem` / `4px` | `--space-5` | `1.25rem` / `20px` |
| `--space-2` | `0.5rem` / `8px` | `--space-6` | `1.5rem` / `24px` |
| `--space-3` | `0.75rem` / `12px` | `--space-8` | `2rem` / `32px` |
| `--space-4` | `1rem` / `16px` | `--space-10` | `2.5rem` / `40px` |

Off-grid values (`0.4375rem`/`7px`, `0.5625rem`/`9px`, `0.6875rem`/`11px`, `1.0625rem`/`17px`, `1.125rem`/`18px`) are forbidden in padding, margin, and gap rules.

| Region / Component | Comfortable | Compact | Notes |
|---|---|---|---|
| `--shell-pad` (`.w-main` inline) | `24px` (`1.5rem`) | `16px` (`1rem`) | Tablet (`40rem–63.99rem`): `20px` (`1.25rem`); Mobile (`<40rem`): `16px` (`1rem`, or `14px` tight) |
| `.w-main` block padding | `24px` top / `32px` bottom | `16px` / `24px` | Page stack gap = `--grid-gap` |
| `--grid-gap` (page stack, bento/card grids) | `16px` (`--space-4`) | `12px` (`--space-3`) | Applies to `.w-playground-grid`, `.w-kit-grid`, `.w-form-grid` |
| `--card-pad` (`.w-card`) | `16px` (`1rem`) | `12px` (`0.75rem`) | Tablet (`40rem–63.99rem`): `16px` (`1rem`); Mobile (`<40rem`): `14px` (`0.875rem`) |
| `--card-gap` (card head/body/foot stack) | `12px` (`--space-3`) | `8px` (`--space-2`) | `.w-card-header` inline gap `12px`; no extra margins |
| `.w-soft-panel` | pad `16px`, gap `12px` | pad `12px`, gap `8px` | Borderless nested well; `display: flex; flex-direction: column` |
| `.w-callout` (`-info\|-warning\|-danger\|-success`) | pad `12px 16px`, gap `12px` | pad `8px 12px`, gap `8px` | Radius `--radius-md` |
| `.w-code-window` / `.w-code-head` / `.w-code-block` | head `8px 12px 8px 16px` (gap `12px`); code `12px 16px` | head `6px 12px`; code `10px 12px` | Stack gap above/below `.w-code-window` = `8px` (with `.w-snippet-tabs`) or `--card-gap` (`12px`); `.w-code-window .w-code-block` has `margin: 0; border: 0; border-radius: 0` |
| Form field (label → control → hint/error) | intra-group `4px` (`0.25rem`); inter-group `14–16px` (`0.875rem–1rem`) | intra `4px` / inter `12px` | Enforces SAPM $P_{\text{ratio}} = d_{\text{inter}} / d_{\text{intra}} \ge 2.5$ (§16); `.w-form-grid` 2-col on Tablet (`>=40rem`), 1-col on Mobile (`<40rem`) |
| `.w-topbar` | h `64px` (`--topbar-h`), pad-inline `12px 24px` (§14 symmetric toggle) | h `56px`, pad-inline `12px 16px` | Tablet (`40rem–63.99rem`): `0 1.25rem`; Mobile (`<40rem`): slim h `50px` (`3.125rem`), pad `0.375rem 0.75rem` (§11) |
| `.w-app-footer` | min-h `40px`, pad `0.75rem var(--shell-pad)` | min-h `36px`, pad `0.5rem var(--shell-pad)` | Mobile (`<40rem`): min-h `36px` (`2.25rem`), pad `0.5rem 0.875rem max(0.5rem, env(safe-area-inset-bottom))`, `12px`, SAPM left-aligned column (`gap: 0.25rem`) |
| `.w-sidebar` | pad `12px`, section gap `16px` | pad `8px`, section gap `12px` | |
| `.w-nav-link` | pad `8px 12px`, gap `12px`, min-h `--control-h` | pad `4px 8px`, gap `8px` | Rail mode: centered icon, `0` inline pad |
| `.w-nav-sublink` | pad `8px 12px` (min-h `36px`) | pad `4px 8px` (min-h `32px`) | `>=44px` on Mobile (`<40rem`) |
| `.w-dialog` & `.w-drawer` (`head` / `body` / `foot`) | head `16px 24px` / body `20px 24px` (gap `16px`) / foot `12px 24px` (gap `8px`) | head `12px 16px` / body `16px` (gap `12px`) / foot `8px 16px` (gap `8px`) | Applies uniformly to `sm`, `normal`, `md`, `lg`, `full`, and `drawer`; `<40rem`: inline pad `16px` across all 3 bands; `1px` `--border-subtle` dividers (`2px` ink in `brutal`) |
| `[popover].w-popover` | pad `8px`; item pad `8px 12px`; item gap `2px` | pad `4px`; item pad `6px 8px` | |
| `.w-toast` | pad `12px 16px`, gap `12px`; stack gap `8px` | pad `8px 12px`, gap `8px` | |
| DataTable `.w-filter-bar` & cells | filter bar `12px var(--card-pad)`, gap `8px 12px`; cell `12px 16px` | filter bar `8px var(--card-pad)`; cell `8px 12px` | |

Density ratio rule: Compact = Comfortable × ~0.75 on paddings and gaps, **never** on type size, icon size, or touch-target floors.

### Bento & Grid Symmetry Contract (`.w-playground-grid`, `.w-kit-grid`, `.w-form-grid`)
1. **Equal-Height Row Stretch:** Both `.w-playground-grid` and `.w-kit-grid` MUST use `display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); gap: var(--grid-gap); align-items: stretch;` (never `align-items: start` on multi-card bento sections). Direct child `.w-card` and `.w-soft-panel` elements stretch to `block-size: 100%` as flex columns (`display: flex; flex-direction: column`).
2. **Content-Balanced Pairing:** Group sibling cards in 2-column rows by comparable intrinsic height (e.g., Accordion paired with Stepper; Skeleton/Callout paired with DescriptionList; Timeline paired with Diff/Audit). When a showcase requires wide horizontal room (full 6-step button scale matrix, multi-filter DataTable), span the full row (`grid-column: 1 / -1`) instead of leaving an orphan half-empty card.
3. **Internal Flex Absorption:** Inside stretched cards, primary wells (`.w-soft-panel`, `.w-step-panel`, `.w-code-window` wrapper) use `flex: 1` (or footer action rows use `margin-block-start: auto`) so height differences resolve structurally without dangling dead whitespace.

### DataTable Variants Contract
1. **Multi-Filter Toolbar (`.w-filter-bar` + `.w-filter-summary`):** Placed directly beneath `.w-table-card-head` with `1px` `--border-subtle` bottom divider and `--bg-table-head` surface (`--glass-table-head` in `glass`). Combines search input + multiple `<select class="w-select">` filters (`min-inline-size: 9rem`, `inline-size: auto`; `100%` on `<=767px`) + `.w-filter-summary` active count/chips + `Reset` (`.w-btn-ghost.w-btn-sm`).
2. **Media / Thumbnail & Entity Cells (`.w-table-thumb` + `.w-cell-entity`):** `.w-table-thumb` is `40×40px` (`2.5rem`; `36×36px` in compact), `border-radius: var(--radius-sm)` (`4px` in `brutal`), `object-fit: cover`, `background-color: var(--bg-surface-subtle)`, `border: 1px solid var(--border-subtle)`. Paired inside `.w-cell-entity` (`gap: 12px`) with `.w-cell-stack` (`.w-cell-primary` + `.w-cell-sub`) and owner `.w-avatar` + `.w-cell-unit`.
3. **Striped Rows (`.w-table-striped`):** `tbody tr:nth-child(even) :is(td, th)` uses `--bg-table-head` (`--glass-table-head` in `glass`; subtle `color-mix` in `apple`/`brutal`), `tbody tr:hover :is(td, th)` elevates to `--bg-table-row-hover`, and numeric columns (`.w-col-num`) enforce `text-align: end; font-variant-numeric: tabular-nums`.

### OS-Aware Shortcut Badge Contract (`.w-kbd`)
- SSR / initial HTML renders `Ctrl K` by default (hydration-safe and accurate for Windows/Linux).
- On client mount (`onMounted` in Vue / `boot()` in `velo.js`), detect Apple platforms via `navigator.userAgentData?.platform || navigator.platform || navigator.userAgent` (`/Mac|iPhone|iPad|iPod/i`): display `⌘ K` on macOS/iOS/iPadOS and `Ctrl K` on Windows/Linux/Android.

---

## 8. Cross-Device Element Sizing Contract (Normative)

3-Tier Breakpoint Architecture (§11): **Desktop** `>= 64rem` (`>= 1024px`), **Tablet** `40rem–63.99rem` (`640–1023px`), **Mobile** `< 40rem` (`max-width: 39.99rem` / `< 640px`). Tablet MUST NOT inherit bloated `44px` mobile control inflation.

### Reusable Button Scale & Mobile A1+A2 Visual-vs-Hit-Area Decoupling
Default `--control-h` is **`36px` (`2.25rem`)** on Desktop Comfortable (`32px` / `2rem` on Desktop Compact), **`36–38px` (`2.25rem–2.375rem`)** on Tablet (`40rem–63.99rem`), and **`36px` (`2.25rem`) visual box** on Mobile (`< 40rem` / `max-width: 39.99rem`) with invisible `::after` hit-target expansion (`>= 44×44px` tap area) on actionable controls `< 44px` tall.

| Size / Element | Class | Desktop (`>=64rem`) Comfortable / Compact | Tablet (`40rem–63.99rem`) | Mobile (`<40rem`, A1+A2) | Radius Token |
|---|---|---|---|---|---|
| Button `xs` | `.w-btn-xs` | h `26px` (`1.625rem`), pad `2px 8px`, text `11.5px` | h `26px`, text `11.5px` | `26px` visual (`11.5px`) + `::after` `>=44px` hit | `--radius-xs` |
| Button `sm` | `.w-btn-sm` | h `30px` (`1.875rem`) / `28px` (`1.75rem`), pad `4px 10px`, gap `6px`, text `12px`, icon `14px` | h `32px` (`2rem`), pad `4px 10px` | `30px` visual (`1.875rem`, `12px`, pad `4px 10px`) + `::after inset: -7px` (`>=44px` hit) | `--radius-xs` (`6px` std/glass, `4px` apple, `2px` brutal) |
| Button `default` / `md` | `.w-btn` (`.w-btn-default`), `.w-btn-md` | `default`: `36px` / `32px`, pad `6px 14px`, `13px`; `md`: `40px` / `36px`, pad `8px 16px`, `14px` | `default`: `36–38px`; `md`: `40px` | `36px` visual (`2.25rem`, `13px`, pad `6px 14px`) + `::after` `>=44px` hit | `--radius-sm` (`8px` std/glass, `6px` apple, `4px` brutal) |
| Button `lg` | `.w-btn-lg` | h `44px` (`2.75rem`) / `40px` (`2.5rem`), pad `10px 20px`, gap `8px`, text `14px`, icon `18px` | h `44px` (`2.75rem`) | `40px` visual (`14px`) + `::after` `>=44px` hit | `--radius-md` (`12px` std/glass, `8px` apple, `4px` brutal) |
| Button `xl` | `.w-btn-xl` | h `48px` (`3rem`) / `44px` (`2.75rem`), pad `12px 24px`, gap `8px`, text `15px`, icon `18px` | h `48px` (`3rem`) | `44px` (`15px`) | `--radius-md` (`12px` std/glass, `8px` apple, `4px` brutal) |
| Button `xxl` | `.w-btn-xxl` | h `52px` (`3.25rem`) / `48px` (`3rem`), pad `14px 28px`, gap `10px`, text `16px`, icon `20px` | h `52px` (`3.25rem`) | `48px` (`16px`) | `--radius-md` (`12px` std/glass, `8px` apple, `4px` brutal) |
| Icon & Menu Buttons | `.w-mobile-menu-btn`, `.w-icon-btn`, `.w-btn-icon` | `36×36px` (`--control-h`) / `32×32px` (`.w-btn-icon` dense `30px`/`28px`) | `36–38px` (`--control-h`) | `34×34px` (`2.125rem`) visual + `::after { inset: -5px }` (`>=44×44px` hit) | `--radius-pill` (`.w-icon-btn`) / `--radius-sm` (`.w-btn-icon`) |
| Pagination Button | `.w-page-btn` | `32×32px` (`2rem`) | `32×32px` | `32×32px` (`2rem`, `12px`) + `::after` `>=44px` hit | `--radius-sm` |
| Inputs, Selects, Affix, Stepper, Combobox | `.w-input`, `.w-select`, `.w-input-affix`, `.w-stepper-input`, `.w-combobox-box` | h `36px` (`--control-h`) / `32px`, pad `6px 12px`, text `14px` | h `36–38px`, text `14px` | `36–38px` (`2.25rem`; combobox `2.375rem` / `38px`), pad `6px 10px`, **`14px` (`0.875rem` `--text-base`, NO `16px` bloat)**; `.w-textarea` `14px`, min-h `5rem` | `--radius-sm` (`8px` std/glass, `6px` apple, `4px` brutal) |
| Tabs & Segmented | `.w-kit-nav-btn`, `.w-table-tab`, `.w-segmented-btn`, `.w-settings-tab` | h `32–36px` / compact `28–32px` | h `34–38px` | `34px` (`2.125rem`) visual, `12px` (`12.5px` settings-tab), pad `5px 10px` (`0.3125rem 0.625rem`) | `--radius-sm` |
| Chips & Combobox Tags | `.w-chip`, `.w-combobox-tag` | h `28–32px`, text `12px` | h `28–32px` | `26px` (`1.625rem`, `12px`, pad `2px 10px`; combobox tag `24–26px`) + `::after` `>=44px` hit on interactive `.w-chip` | `--radius-pill` |
| Badges / Status pills | `.w-badge` / `.w-status-pill` / `.w-tag` | h `24px`, pad-inline `8px`, text `12px` | `24px` | `24px` (non-interactive) | `--radius-pill` |
| Avatars (`sm`/`md`/`lg`) | `.w-avatar` | `24px` / `32px` / `40px` | `24px` / `32px` / `40px` | `28px` / `32px` / `40px` | `--radius-pill` |
| Sidebar, Topbar & Footer | `.w-sidebar` / `.w-topbar` / `.w-app-footer` | Sidebar `232px` (`14.5rem`) / rail `68px` (`4.25rem`); topbar `64px` (`56px` compact) | Drawer `264px` (`16.5rem`); topbar `60–64px` | Drawer `min(17.5rem, 86vw)`; slim topbar `50px` (`3.125rem`, `0.375rem 0.75rem`); footer `36px` (`2.25rem`, `12px`) | — |
| Dialogs (`sm`/`normal`/`md`/`lg`/`full`) & Drawer | `dialog.w-dialog*`, `dialog.w-drawer` | `sm` `384px` (`24rem`), `normal` `512px` (`32rem`), `md` `672px` (`42rem`), `lg` `896px` (`56rem`), `full` `100vw×100dvh`; drawer `480px` (`30rem`) | `min(<tier>, calc(100vw - 2.5rem))`; drawer `min(26rem, 88vw)` | Full-width bottom sheet (`<40rem`, top radius `--radius-xl`) | `--radius-xl` (`0` on `full`) |

Proportion & Specificity Rules ("No Jomplang"):
1. **Control-Row Parity:** Default `.w-btn`, `.w-input`, `.w-select`, and `.w-icon-btn` align across toolbars (`36px` desktop, `32px` compact, `36–38px` tablet, `34–36px` sleek mobile visual box + `>=44px` `::after` hit-area).
2. **Surface Specificity Guard:** Surface selectors (`:root[data-surface="apple"] .w-btn`, `:root[data-surface="brutal"] .w-btn`, etc.) MUST NOT set `block-size`, `min-block-size`, or `padding` — otherwise `(0,2,0)` specificity clobbers `.w-btn-xs..xxl`.
3. **Zero Horizontal Overflow:** `0px` horizontal overflow across `390px`, `768px`, and `1440px` viewports; parent wrappers around `::after`-expanded mobile controls must avoid unnecessary `overflow: hidden` clipping.

---

## 9. Surface Blending & Background Layering Contract (`data-surface` × `data-theme`)

All four surfaces share identical box-model geometry (§7–§8). A surface may change **only**: background fills, border/edge treatment, shadow, backdrop blur, radius tokens, CTA colors, and `--font-mono`.

| Property | `standard` (Default) | `glass` (Aura Glass) | `apple` (Apple HIG) | `brutal` (Neo-Brutalism) |
|---|---|---|---|---|
| Separation | `1px --border-subtle` hairline | translucent fill + `1px --glass-border`/`--glass-edge` + `backdrop-filter: blur` | `1px --border-subtle` hairline + macOS/iOS grouped fills | `2px solid` ink border (`#111216` / `#f4f0e6`) |
| Shadow | flat cards; `--shadow-float` on active nav, popover, dialog | `--glass-shadow` / `--glass-overlay-shadow` | soft diffuse shadow; subtle lift on CTA hover | `0px`-blur hard offset ink shadow (`3–4px`); `:active` `translate(2px,2px)` + shadow collapse |
| Radius tokens (`xs/sm/md/lg/xl`) | `6 / 8 / 12 / 16 / 20px` | `6 / 8 / 12 / 16 / 20px` | `4 / 6 / 8 / 11 / 12px` (`--radius-pill: 980px`) | `2 / 4 / 4 / 4 / 4px` (pills remain round) |
| Primary CTA | near-black `#111216` / `#f1f2f6` | near-black `#111216` / `#f1f2f6` | Apple blue `#0066cc` → `#0070e0` | Pop Yellow `#ffde00` + ink text & `2px` ink border |
| Active nav / tab | `--bg-nav-active` capsule + `--shadow-nav` | `--glass-pill-active` + glass edge | solid Apple blue active capsule (`#0066cc` / `#0060c2`) | Pop Yellow `#ffde00` + `2px` ink border + hard shadow |

### 6-Level Background Hierarchy (Anti-Washout Layering Rules)

Inner elements must always step at least one luminance/opacity tier away from their immediate parent container so controls, accordions, steppers, code blocks, and modal footers never vanish or clash in Light or Dark mode:

| Layer | Element(s) | `standard` (Light / Dark) | `glass` (Light / Dark) | `apple` (Light / Dark) | `brutal` (Light / Dark) |
|---|---|---|---|---|---|
| **L0 — Canvas & Chrome** | `body`, `.w-main`, `.w-topbar`, `.w-sidebar` | `#f4f5f9` / `#0f1118` | `--glass-aura` over canvas; chrome `--glass-chrome-bg` + blur | `#f2f2f7` / `#1c1c1e` | `#f5f0e1` / `#141417` |
| **L1 — Card Surface** | `.w-card`, `.w-table-card`, `.w-settings-nav` | `#ffffff` / `#1a1f2d` (`--bg-surface`) | `--glass-surface-bg` + `--glass-border` | `#ffffff` / `#2c2c2e` | `#ffffff` / `#1e1e24` + `2px` ink border |
| **L2 — Nested Well** | `.w-soft-panel`, neutral `.w-callout` | `#eef1f7` / `#212738` (`--bg-soft-panel`) | `--glass-panel-bg` | `#f2f2f7` (or `#e5e5ea`) / `#3a3a3c` | `#ede5ce` / `#282830` + `2px` ink border |
| **L3a — Controls in Card (L1)** | `.w-input`, `.w-select`, `.w-textarea`, `.w-combobox-box`, `.w-input-affix`, `.w-stepper-input`, `.w-btn-secondary`, `.w-accordion`, `.w-step-panel` directly inside `.w-card` | Editable controls & `.w-btn-secondary`: **`--bg-surface`** (`#ffffff` / `#1a1f2d`) + **`1px solid var(--border-control)`** (`>= 3.2:1`, §10 — never gray `#f2f4f9` fill); `.w-accordion` & `.w-step-panel`: `--bg-table-head` (`#f8f9fc` / `#151926`) + `1px --border-subtle` | Editable controls `--glass-input-bg` + `--border-control`; panels `--glass-panel-bg`; `.w-btn-secondary` `--glass-control-bg` + `--border-control` | Editable controls `--bg-surface` (`#ffffff` / `#1c1c1e`) + `1px --border-control`; `.w-accordion` & `.w-step-panel` `--bg-table-head` (`#f7f7f9` / `#262628`) | Editable controls `--bg-surface` (`#ffffff` / `#141417`) + `2px` ink border; `.w-accordion` & `.w-step-panel` `--bg-column` (`#faf6eb` / `#1a1a20`) + `2px` border |
| **L3b — Controls in Soft-Panel (L2)** | `.w-input`, `.w-select`, `.w-textarea`, `.w-combobox-box`, `.w-input-affix`, `.w-stepper-input`, `.w-btn-secondary`, `.w-accordion`, `.w-step-panel` **inside `.w-soft-panel`** | **`--bg-surface`** (`#ffffff` / `#1a1f2d`) + **`1px solid var(--border-control)`** (`>= 3.2:1` against `#eef1f7` / `#212738`) | `--glass-surface-strong` / `--glass-control-bg` + `--border-control` | `--bg-surface` (`#ffffff` / `#2c2c2e`) + `1px --border-control` | `--bg-surface` (`#ffffff` / `#1e1e24`) + `2px` ink border |
| **L4 — Code Window** | `.w-code-window` (`.w-code-head` + `.w-code-block`) | In `.w-card`: head `--bg-table-head`, code `--bg-surface-subtle`. **In `.w-soft-panel`:** head `--bg-table-head`, code **`--bg-surface`** | Head `--glass-table-head`, code `--glass-panel-bg` (in soft-panel: `--glass-surface-bg`) | Head `--bg-table-head`, code `--bg-surface-subtle` (in soft-panel: `--bg-surface`) | Head `--bg-table-head` + `2px` divider, code `--bg-column` (in soft-panel: `--bg-surface`) |
| **L5 — Modal / Drawer Bands** | `.w-dialog-head` / `.w-dialog-body` / `.w-dialog-foot` | Head & body `--bg-surface`; **foot `--bg-table-head`** (`#f8f9fc` / `#151926`) + `1px --border-subtle` top hairline (lighter than `--bg-surface-subtle` so footer feels crisp, never heavy, and `.w-btn-secondary` contrasts cleanly) | Dialog `--glass-surface-strong` + blur; foot `--glass-dialog-foot` | Head & body `--bg-surface`; foot `--bg-table-head` (`#f7f7f9` / `#262628`) + hairline | Head & body `--bg-surface`; foot `--bg-surface-subtle` (`#ede5ce` / `#282830`) + `2px` ink divider |

Parity & Accessibility Invariants:
1. Text contrast `>= 4.5:1` and UI indicator/border contrast `>= 3:1` across all 8 `(surface × mode)` combinations (enforced by `scripts/verify.mjs` and `aset-code/resources/css/app.css` calibration).
2. `prefers-reduced-transparency: reduce` disables `backdrop-filter` and falls back to opaque `--bg-surface` / `--bg-canvas`; `forced-colors: active` restores `Canvas`/`CanvasText`/`ButtonBorder`.
3. Never mix surface grammars (no hard ink shadow on glass, no `2px` ink border on standard/apple, no inline `style=""` spacing overrides in Vue templates).
4. R1 (`aset-code`) locks runtime UI to `data-surface="standard"` per ADR-001, while keeping all CSS rules 100% token-compatible across all 4 surfaces.

---

## 10. 4-State Visibility & Contrast Contract (Normative)

Every interactive control across all 4 surfaces (`standard`, `glass`, `apple`, `brutal`) × Light & Dark modes MUST exhibit an unmistakable 4-way visual separation between **Enabled / Idle**, **Active / Selected**, **Muted / Placeholder / Readonly**, and **Disabled**. An enabled input or secondary control must NEVER use a muted gray fill + faint hairline that makes it look disabled.

### Calibrated Control Boundary Tokens (`>= 3.0:1` WCAG 1.4.11 Non-Text Contrast)

Structural dividers (`--border-subtle`) are intentionally quiet (`~1.3–1.8:1`), so **interactive form controls and secondary buttons MUST NOT use `--border-subtle` as their resting border**. Introduce and consume **`--border-control`** (plus `--border-control-hover` and `--bg-disabled`):

| Surface × Mode | `--bg-input` (Enabled) | `--border-control` (Resting `>= 3:1` vs Card & Soft-Panel) | `--border-control-hover` | `--bg-disabled` |
|---|---|---|---|---|
| `standard` Light | `#ffffff` (`var(--bg-surface)`) | `#7c859e` (`3.68:1` on `#ffffff`, `3.25:1` on `#eef1f7`) | `#5c657e` (`5.75:1`) | `#eef1f7` (`var(--bg-surface-subtle)`) |
| `standard` Dark | `#1a1f2d` (`var(--bg-surface)`) | `#6b7694` (`3.55:1` on `#1a1f2d`, `3.29:1` on `#212738`) | `#8a95b4` (`5.12:1`) | `#212738` (`var(--bg-surface-subtle)`) |
| `glass` Light | `rgba(255, 255, 255, 0.72)` (`--glass-input-bg`) | `rgba(72, 82, 138, 0.46)` (`>= 3.2:1` composite) | `rgba(54, 64, 118, 0.64)` | `rgba(226, 230, 242, 0.52)` |
| `glass` Dark | `rgba(22, 27, 44, 0.72)` (`--glass-input-bg`) | `rgba(176, 190, 232, 0.44)` (`>= 3.2:1` composite) | `rgba(202, 214, 248, 0.62)` | `rgba(36, 42, 62, 0.48)` |
| `apple` Light | `#ffffff` (`var(--bg-surface)`) | `#76767b` (`4.48:1` on `#ffffff`, `3.60:1` on `#e5e5ea`) | `#5b5b61` | `#e5e5ea` |
| `apple` Dark | `#1c1c1e` (`#2c2c2e` inside `.w-soft-panel`) | `#8e8e93` (`4.20:1` on `#2c2c2e`, `3.48:1` on `#3a3a3c`) | `#aeaeb2` | `#3a3a3c` |
| `brutal` Light | `#ffffff` | `#111111` (`2px solid`, `18.9:1`) | `#111111` | `#e5dec9` |
| `brutal` Dark | `#141417` (`#1e1e24` inside `.w-soft-panel`) | `#f5f0e1` (`2px solid`, `15.4:1`) | `#ffffff` | `#24242c` |

### 4-State Matrix by Component Family

1. **State 1 — Enabled / Idle (Ready for Input or Click):**
   - **Form Controls** (`.w-input`, `.w-select`, `.w-textarea`, `.w-combobox-box`, `.w-input-affix`, `.w-stepper-input`, unchecked `.w-checkbox`/`.w-radio`/`.w-switch`): crisp `--bg-input` (`--bg-surface` in `standard`/`apple`/`brutal`), `1px solid var(--border-control)` (`2px` in `brutal`; `1.5px` on `.w-checkbox`/`.w-radio`), `--text-primary` value ink, `cursor: text` / `pointer`.
   - **Composite Addons** (`.w-affix-addon`, `.w-stepper-btn`): `--bg-table-head` / `--bg-surface-subtle` separated from the crisp `--bg-surface` input core by `1px solid var(--border-control)` (`2px` in `brutal`).
   - **Secondary & Group Buttons** (`.w-btn-secondary`, idle `.w-btn-group > .w-btn`, idle `.w-chip`, `.w-page-btn`): `--bg-surface` (`--glass-control-bg` in `glass`) + `1px solid var(--border-control)` + `--text-primary` (`--text-secondary` on idle group/chip options), elevating border to `--border-control-hover` on `:hover:not(:disabled)`.

2. **State 2 — Active / Selected (`[aria-pressed="true"]`, `[aria-selected="true"]`, `[aria-current="page"]`, `:checked`):**
   - **Button Group & Filter Chips** (`.w-btn-group > .w-btn[aria-pressed="true"]`, `.w-chip[aria-pressed="true"]`, `.w-chip[aria-selected="true"]`): high-contrast filled state — `--cta-bg` + `--cta-fg` in `standard`/`glass`; Apple blue (`#0066cc` / `#005bb5` + `#ffffff`) in `apple`; Pop Yellow (`#ffde00` + `#111111` ink) in `brutal` — never subtle low-contrast gray.
   - **Segmented Controls, Kit Nav & Settings Tabs** (`.w-segmented-btn[aria-selected="true"]` / `[aria-pressed="true"]`, `.w-kit-nav-btn[aria-pressed="true"]`, `.w-settings-tab[aria-selected="true"]`): elevated `--bg-surface` pill (`#ffde00` in `brutal`) + `1px solid var(--border-control)` + `--shadow-nav` + `font-weight: 600` `--text-primary`/`--brand-ink` inside the `--bg-surface-subtle` track (`>= 3:1` separation from inactive tabs).
   - **Sidebar Navigation** (`.w-nav-link[aria-current="page"]`, `.w-nav-sublink[aria-current="page"]`): active capsule (`--bg-nav-active` + `--brand-ink` + `--shadow-nav` in `standard`; `--glass-pill-active` in `glass`; `#005bb5` + `#ffffff` in `apple`; `#ffde00` + `#111111` + `2px` border in `brutal`).
   - **Binary Controls** (`:checked` `.w-checkbox`, `.w-radio`, `.w-switch`): solid `--brand` (`#0066cc` in `apple`; `#ffde00` + `#111111` indicator in `brutal`) with `>= 3:1` fill-to-surface contrast.

3. **State 3 — Muted / Placeholder / Hint & Readonly (`[readonly]:not(:disabled)`):**
   - **Hints & Secondary Metadata** (`.w-hint`, `.w-card-sub`): `--text-muted` (`>= 4.5:1` WCAG AA text contrast across all 8 surface×mode pairs).
   - **Placeholders** (`::placeholder`): `--text-faint` (`#646c84` `5.22:1` Light / `#9099b2` `5.78:1` Dark in `standard`), `opacity: 1`, `font-weight: 400` — clearly legible yet unmistakably subordinate to `--text-primary` filled text.
   - **Readonly Inputs** (`.w-input[readonly]:not(:disabled)`, `.w-textarea[readonly]:not(:disabled)`): `--bg-table-head` fill + `1px dashed var(--border-control)` (`2px dashed` in `brutal`) + full-contrast `--text-primary` ink + `cursor: default` (selectable, readable, non-editable, and visually distinct from both Enabled and Disabled).

4. **State 4 — Disabled (`:disabled`, `[aria-disabled="true"]`, `:has(> :disabled)`):**
   - **Form Controls & Composite Wrappers** (`.w-input:disabled`, `.w-select:disabled`, `.w-textarea:disabled`, `.w-combobox-box[aria-disabled="true"]`, `.w-input-affix:has(:disabled)`, `.w-stepper-input:has(:disabled)`): `background-color: var(--bg-disabled)`, `border-color: var(--border-subtle)` (muted border in `brutal`, `box-shadow: none`), `color: var(--text-muted)`, `opacity: 0.6`, `cursor: not-allowed`.
   - **Buttons, Chips, Toggles & Nav Items** (`.w-btn:disabled`, `.w-chip:disabled`, `.w-segmented-btn:disabled`, `.w-checkbox:disabled`, `.w-radio:disabled`, `.w-switch:disabled`, `.w-nav-link[aria-disabled="true"]`): `opacity: 0.5`, `cursor: not-allowed`, `box-shadow: none`, `transform: none` (suppresses hover/active transitions and `brutal` offset shadows).

---

## 11. 3-Tier Device Sizing & Navigation Standard (`t-r1-std` — Normative)

Eliminates the common responsive defect where Tablet (`640–1023px`) inherits oversized `44px+` Mobile touch controls and single-column collapses. Media queries MUST split cleanly into three explicit tiers:

| Tier & Query | Navigation & Topbar Chrome | Control Sizing (`--control-h`) | Shell / Card Padding & Grid Columns |
|---|---|---|---|
| **Tier 1 — Desktop** (`@media (min-width: 64rem)` / `>= 1024px`) | Fixed/collapsible `<aside class="w-sidebar">` (`--sidebar-w: 14.5rem` / `232px`; rail `--sidebar-rail-w: 4.25rem` / `68px`). Symmetric `.w-sidebar-toggle` (`0.625rem–0.75rem` equal start/end gap in `.w-topbar`, §14). Full `.w-breadcrumb` + full `.w-topbar-actions` utility cluster. | `--control-h: 2.25rem` (`36px` comfortable) / `2rem` (`32px` compact). | `--shell-pad: 1.5rem` (`24px`; compact `1rem`); `--card-pad: 1rem` (`16px`; compact `0.75rem`); multi-column bento/form grids (`2–3` cols). |
| **Tier 2 — Tablet** (`@media (min-width: 40rem) and (max-width: 63.99rem)` / `640–1023px`) | Off-canvas drawer `<aside class="w-sidebar">` (`inline-size: 16.5rem` / `264px`), opened via `.w-mobile-menu-btn` (`36–38px`). `.w-breadcrumb` stays visible alongside essential topbar utilities (search trigger, theme toggle, customizer, notifications). | **Compact proportional `2.25rem–2.375rem` (`36–38px`)** (`2.25rem` default, `2.375rem` on `pointer: coarse` tablet; compact density `2.125rem` / `34px`). **NEVER inflate Tablet buttons, tabs, segmented controls, or inputs to `44px+`!** Touch tablets set `font-size: 1rem` (`16px`) on `<input>`/`<select>`/`<textarea>` only when `(pointer: coarse)` to prevent iPadOS auto-zoom while keeping `38px` height. | `--shell-pad: 1.25rem` (`20px`); `--card-pad: 1rem` (`16px`); **2-column grids** (`.w-form-grid`, `.w-playground-grid`, `.w-kit-grid`) **stay 2-column** wherever container inline-size permits (`minmax(min(100%, 17rem), 1fr)`). |
| **Tier 3 — Mobile** (`@media (max-width: 39.99rem)` / `< 640px`, Wave 7 A1+A2) | **Slim Topbar & SAPM Footer:** `.w-topbar` `block-size: 3.125rem` (`50px`), `padding: 0.375rem 0.75rem`, leading `.w-mobile-menu-btn` (`34×34px` visual + `::after inset: -5px`) + current location, trailing essential trio (search trigger, notifications, theme toggle). Secondary utilities route into `.w-drawer-quickbar` inside `.w-nav-footer`. `.w-app-footer`: `min-block-size: 2.25rem` (`36px`), `padding: 0.5rem 0.875rem max(0.5rem, env(safe-area-inset-bottom))`, `12px`, left-aligned column (`gap: 0.25rem`). | **Sleek Visual Boxes + `::after` `>= 44×44px` Hit-Areas (A1+A2):** `--control-h: 2.25rem` (`36px`) visual box. `.w-btn-xs` `26px`, `.w-btn-sm` `30px`, `.w-btn`/`.w-btn-md` `36px`, `.w-btn-lg` `40px`, `.w-btn-xl` `44px`, `.w-btn-xxl` `48px`; `.w-icon-btn`/`.w-btn-icon`/`.w-mobile-menu-btn` `34×34px`; `.w-chip`/`.w-combobox-tag` `26px`; tabs/segmented `34px`; `.w-page-btn` `32×32px`. Actionable controls `< 44px` apply `position: relative; &::after { content: ''; position: absolute; inset: -5px / -7px; }` so effective tap area `>= 44×44px`. Forms (A2): `.w-input`/`.w-select`/`.w-input-affix`/`.w-stepper-input` `36–38px`, `.w-combobox-box` `38px`, `.w-textarea` min-h `5rem`, all at **`14px` (`0.875rem`)** (NO `16px` bloat); `.w-label` `12.5px` (`600`), `.w-hint`/`.w-field-error` `11.5–12px`. | `--shell-pad: 0.75rem–0.875rem`; `--card-pad: 0.875rem` (`14px`); `.w-page-eyebrow` `11px` (`0.6875rem`, uppercase, muted, `0.06em`), `.w-page-title` `clamp(1.125rem, 4.2vw, 1.375rem)` (`~18px` at `390px`), `.w-page-desc` `13px` (`--text-sm`); single-column stacks (`1fr`). |

---

## 12. Mobile DataTable UX Standard (`< 40rem` — All 4 Surfaces)

At `@container (width < 40rem)` (inside `.w-table-card` / `.w-table-wrapper` with `container-type: inline-size`), DataTables MUST follow one of two explicit mobile patterns across `standard`, `glass`, `apple`, and `brutal` (Light & Dark) — never raw `display: block` rows where `td[data-label]::before` collides with checkboxes, avatars, or action buttons:

### Pattern A — Structured 3-Band Card-Row (Default `.w-table:not(.w-table-scroll):not([data-mobile="scroll"])`)
- **Card Container (`tbody tr`):** `thead` is hidden; `tbody` renders as a padded stack (`display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-3)`), and each `tbody tr` renders as a crisp SAPM left-aligned surface card (`padding: 0.75rem` / `12px`, `border-radius: var(--radius-md)`, `text-align: start`):
  - `standard` & `apple`: `background-color: var(--bg-surface); border: 1px solid var(--border-subtle)`.
  - `glass`: `background-color: var(--glass-surface-bg); border: 1px solid var(--glass-border)`.
  - `brutal`: `background-color: var(--bg-surface); border: 2px solid var(--border-strong); box-shadow: 2px 2px 0 var(--border-strong); border-radius: var(--radius-sm)`.
- **Band 1 — Top Identity & Status Header:** Checkbox cell (`:has(.w-row-check)` / `.w-col-check`) + primary entity cell (`th[scope="row"]` or `[data-cell="primary"]`, `13.5–14px`) + status badge cell (`[data-cell="status"]` or `td:has(> .w-status-pill, > .w-badge)`) sit on one horizontal header row (`align-items: center; gap: 0.625rem; padding-block-end: 0.5rem; border-block-end: 1px solid var(--border-subtle)`), with primary entity `flex: 1; min-inline-size: 0` and status pill pushed to `margin-inline-start: auto`. **Suppress `::before` `content: attr(data-label)` on Band 1 cells** so raw labels never collide with checkboxes, thumbnails, avatars, or status pills.
- **Band 2 — Middle 2-Column Metadata Grid:** Remaining `td[data-label]` data cells flow into a clean **2-column CSS grid** (`display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem 0.75rem; padding-block: 0.5rem`). Each `td[data-label]` stacks vertically (`display: flex; flex-direction: column; align-items: flex-start; gap: 0.125rem; padding: 0; text-align: start`) with `td[data-label]::before` rendered as a muted micro-label on top (`11px` / `0.6875rem`, `font-weight: 600`, `color: var(--text-muted)`) and the crisp value (`13px` / `--text-sm`, `color: var(--text-primary)`, `tabular-nums` on `.w-col-num`) below.
- **Band 3 — Footer Action Bar & Pagination:** Action cell (`td[data-cell="actions"]`, `.w-col-actions`, or trailing `td:has(.w-btn, .w-btn-icon)`) spans full width at the bottom (`padding-block-start: 0.5rem; border-block-start: 1px solid var(--border-subtle); display: flex; align-items: center; justify-content: flex-end; gap: 0.5rem`, suppressing `data-label::before`). Mobile `.w-pagination` uses `padding: 0.625rem 0.875rem`, SAPM left-aligned `12px` metadata info, and `32×32px` (`2rem`, `12px`) `.w-page-btn` controls with `::after` `>=44px` hit-targets.

### Pattern B — Sticky Compact Horizontal Scroll (Opt-in `.w-table-scroll` or `[data-mobile="scroll"]`)
- Used for dense numerical/comparative recaps (e.g., `3. Striped Table`, depreciation/accounting schedules) where cross-row column comparison matters more than card stacking.
- Preserves native `display: table` even at `@container (width < 40rem)` inside `.w-table-wrapper` (`overflow-x: auto; -webkit-overflow-scrolling: touch; overscroll-behavior-x: contain`).
- Enforces compact cell rhythm (`padding: 0.5rem 0.75rem; white-space: nowrap; min-inline-size: 6.5rem` on data columns), pins the leading label column (`:is(th, td):first-child` / `th[scope="row"]`) via `position: sticky; inset-inline-start: 0; z-index: 2` with an opaque theme-matched background (`--bg-surface`, or `--bg-table-head` on even `.w-table-striped` rows) + `1px` inline-end hairline separator, and renders a subtle inline-end scroll shadow/fade cue on the scroll wrapper.

---

## 13. `P-04 /dashboard` Role-Aware R1 Operational Overview Contract (`t-r1-dash`)

Maps `aset-code` route `GET /dashboard` (`Dashboard/Index.vue`) directly to `velo/overview.html` layout grammar and `aset-code/docs/r1-fe-01/01-screen-catalog-and-states.md` (`P-04`):

1. **Composition Grammar (`velo/overview.html`):**
   - `.w-page-header`: clean operational greeting & role context (`operatorName`, active role badge) + permitted R1 quick-action CTAs only (e.g., `/accounts` when `manage_accounts`, `/settings/email` & `/settings/operator-session` when `manage_system_settings`).
   - `.w-overview-grid` (`grid-template-columns: 1.55fr 1fr` on Desktop `>= 64rem`, `1fr` below `64rem`):
     - `.w-overview-left`: `.w-highlight-strip` using calibrated `data-tint` `.w-metric-tile` cards for role-authorized R1 metrics + R1 module readiness / permitted navigation cards (with `[Belum Dirilis — R2+]` status badges on locked R2+ modules).
     - `.w-overview-right`: operational session & policy summary card (`.w-card` + `.w-dl` / `.w-soft-panel` showing active role scope, session timeout `idle_minutes`, and permitted R1 guidance).
2. **Strict Capability Isolation & `null ≠ 0` Precision:**
   - Render `r1Summary.accounts` tiles (`active_accounts`, `total_accounts`, `active_role_assignments`, `expiring_pkl_7d`, `active_contacts`) **ONLY** when `r1Summary.accounts !== null`. Never coerce `null` (unauthorized scope) into `0`.
   - Render `r1Summary.system` tiles (Mailtrap `"Sisa kuota internal"` for `sandbox` / `live_sending`, `active_env`, `sandbox_configured` / `live_configured`, `idle_minutes`) **ONLY** when `r1Summary.system !== null` (`SUPERADMIN`). Zero secret/token fields.
   - Render `r1Summary.readiness` (`active_modules`, `upcoming_modules`) + `sessionInfo` cleanly for all authenticated R1 roles (`SUPERADMIN`, `MANAGER`, `DIGITALISASI`, `STAFF`, `data_assistant`, `LEAD`, `IC`), including clean `loading` and `empty` states.
3. **Zero Debug / QA / Jira Slop & Zero R2+ Metrics:**
   - **Forbidden UI Copy:** Never render internal QA, test-case, Jira, or protocol debug strings in user-facing copy (`"RUANG KERJA TERAUTENTIKASI"`, `"x-polling-request: 1"`, `"TC-R1-13"`, `"TC-R1-09"`, `"ASET-34"`, `"P-16"`, `"P-17"`, `"P-19"`, or raw capability identifiers), while preserving semantic DOM hooks/props required by integration tests (`tc_r1_09`, `tc_r1_13`).
   - **Forbidden R2+ Counts:** Zero `WO backlog`, mutasi, stock opname (`SO`), QR print queue, or audit export counters on `/dashboard`.

---

## 14. Sidebar Brand Proportion, Yo-Yo Overflow Marquee & Topbar Toggle Symmetry (`23c0ee50`)

1. **Brand SSOT & Proportional Lockup (`.w-brand-row`, `.w-brand`, `.w-brand-logo`, `.w-brand-copy`):**
   - `.w-brand-logo` / `.w-brand-mark`: fixed `2rem × 2rem` (`32×32px`, `flex-shrink: 0`), `gap: 0.625rem` (`10px`) to `.w-brand-copy` (`flex: 1 1 0%; min-inline-size: 0; overflow: hidden`).
   - `.w-brand-name` (`--text-sm` `13–14px`, `font-weight: 700`, `line-height: 1.2`) binds to `brand.name` (`"Sistem Manajemen Aset YAB"` default); `.w-brand-sub` (`--text-2xs` `12px`, `font-weight: 500`, `--text-muted`) binds to `brand.organization` (`"Yayasan Al Ma'soem Bandung"` — exact spelling `Al Ma'soem`, never `Al-Masoem` or `Terpadu`).
   - In Desktop collapsed rail (`[data-sidebar-collapsed="true"]` at `>= 64rem`), `.w-brand-copy` hides cleanly and `.w-brand-row` centers `.w-brand-logo`.
2. **Overflow-Driven *Yo-Yo* Marquee (`ResizeObserver`):**
   - Measure actual text overflow via `ResizeObserver` on `.w-brand-copy` / inner text spans (`overflowPx = scrollWidth - clientWidth`):
     - When `overflowPx <= 1`: static text (`data-marquee` unset), zero animation, zero fade mask.
     - When `overflowPx > 1`: set `data-marquee="true"` and `--marquee-shift: -${overflowPx}px` on the overflowing line, apply a subtle inline-end edge fade mask, and animate `transform: translate3d(0, 0, 0)` ↔ `translate3d(var(--marquee-shift), 0, 0)` smoothly back-and-forth (*yo-yo* keyframe with `~18%` dwell pause at start and end, `~8–10s` `ease-in-out` infinite cycle).
   - **Motion & Interaction Safety:**
     - `@media (prefers-reduced-motion: reduce)`: stop animation (`animation: none; transform: none; text-overflow: ellipsis`) and expose full brand text via `title`.
     - Pause (`animation-play-state: paused`) on `.w-brand:hover` and `.w-brand:focus-visible`.
3. **Symmetric `.w-topbar` & `.w-sidebar-toggle` Alignment:**
   - On Desktop (`>= 64rem`), `.w-topbar` sets `padding-inline-start: 0.75rem; padding-inline-end: var(--shell-pad)` and `.w-topbar-left` sets `display: flex; align-items: center; gap: 0.75rem` (`12px` — or `0.625rem` / `10px` paired with `padding-inline-start: 0.625rem`).
   - This creates **1:1 horizontal symmetry** around `.w-sidebar-toggle` (`32×32px` / `2rem` square button): `12px` from the sidebar's right `1px` hairline to `.w-sidebar-toggle`, `12px` from `.w-sidebar-toggle` to `.w-topbar-divider`, and `12px` from `.w-topbar-divider` to `.w-breadcrumb`.

---

## 15. Collapsed Rail Ergonomics & Multi-Color Button Kit (Normative)

### Collapsed Desktop Rail (`[data-sidebar-collapsed="true"]` at `>= 64rem`)
1. **Compact Tile Rhythm & Group Dividers:**
   - `.w-nav-scroll`: `padding: 0.625rem 0.5rem; gap: 0.375rem`.
   - `.w-nav-group` & `.w-nav-list`: `gap: 0.25rem; align-items: center`.
   - `.w-nav-link`: uniform centered `2.5rem × 2.375rem` (`40×38px`, `margin-inline: auto; padding: 0; border-radius: var(--radius-md)`) icon tiles.
   - `.w-nav-divider`: always visible as a centered `1.5rem` (`24px`) `1px solid var(--border-subtle)` hairline (`margin: 0.25rem auto`) between groups across **all 4 surfaces** (including `apple`, overriding expanded-mode divider hiding).
2. **Active Route & Active Subtree Highlight (`[aria-current="page"]` & `[data-active="true"]`):**
   - Parent subtree triggers (`button.w-nav-subtoggle`) set `data-active="true"` whenever any child route is active so the collapsed rail stays unmistakably highlighted even when `.w-rail-flyout` is closed:
     - `standard` & `glass`: `background-color: var(--brand-soft); color: var(--brand-ink); box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--brand) 30%, transparent), var(--shadow-nav)` + `.w-icon { color: var(--brand) }`.
     - `apple`: solid `var(--bg-nav-active)` + `#ffffff` (`var(--cta-fg)`) on both button and `.w-icon`; idle icons use `var(--text-secondary)` and `[aria-disabled="true"]` icons use `var(--text-faint)` + `opacity: 0.42`.
     - `brutal`: Pop Yellow `#ffde00` + `#111111` ink + `2px solid var(--border-strong)` + `var(--brutal-shadow-sm)`.
3. **Opaque Rail Flyout (`.w-rail-flyout`):** Uses solid `var(--bg-surface)` (or `>= 0.98` alpha in `apple`/`glass` with high-opacity backdrop) so underlying page headings never bleed through behind flyout menu labels.

### Multi-Color Button Kit (`.w-btn-*`, `.w-btn-tint`, `.w-btn-outline`)
Extends the 6-size button scale (§8: `sm`, `default`, `md`, `lg`, `xl`, `xxl`) with WCAG 2.2 AA-calibrated semantic and pastel-tint variants across all 4 surfaces × Light/Dark:
1. **Semantic Status Variants:** `.w-btn-success`, `.w-btn-warning`, `.w-btn-info` (alongside `.w-btn-primary`, `.w-btn-brand`, `.w-btn-secondary`, `.w-btn-ghost`, `.w-btn-danger`), calibrated to `>= 4.5:1` text contrast in Light & Dark modes across `standard`, `glass`, `apple`, and `brutal` (`2px solid` ink border + hard offset shadow in `brutal`).
2. **7 Pastel Tint Buttons (`.w-btn-tint[data-tint="blue|lilac|rose|amber|mint|pink|sky"]`):** Consume the §3 hue-matched tokens (`--card-bg` fill, `--card-fg` text `>= 7.0:1`, `1px solid color-mix(in oklab, var(--card-accent) 32%, transparent)` border; `2px solid` ink border in `brutal`), darkening/elevating cleanly on `:hover:not(:disabled)`.
3. **Outline Modifier (`.w-btn-outline`):** `background-color: transparent; color: var(--btn-outline-fg, var(--card-fg, var(--brand-ink))); border-color: var(--btn-outline-border, var(--card-accent, var(--border-control)))` (`>= 3:1` border, `>= 4.5:1` label contrast), composable with semantic variants and `data-tint` (`<VeloButton outline tint="mint" />` / `class="w-btn w-btn-tint w-btn-outline" data-tint="mint"`).

---

## 16. Single-Anchor Proximity Model (SAPM — Normative)

Governs alignment invariance and spatial grouping across all `velo` and `aset-code` layouts, grounded in empirical HCI/layout research (verified arXiv IDs: `arXiv:2303.04221`, `arXiv:2206.10352`, `arXiv:2201.05194`, `arXiv:2404.12500`, `arXiv:2603.04754`, `arXiv:2606.26725`, `arXiv:2609.03918`):

1. **Left-Anchor Invariance ($\sigma^2 = 0$, `text-align: start; align-items: flex-start`):**
   - Multi-line UI copy and structured content blocks MUST share a single inline-start reading anchor (`text-align: start`, `align-items: flex-start`) so horizontal saccade variance remains zero ($\sigma^2 = 0$).
   - Applies normatively to: page headers (`.w-page-eyebrow`, `.w-page-title`, `.w-page-desc`), `.w-empty` empty states, auth cards & subtext (`.w-auth-card`), `.w-callout` / `.w-alert`, form labels/hints/errors (`.w-label`, `.w-hint`, `.w-field-error`), mobile DataTable cards (§12), `.w-pagination` metadata summary, and `.w-app-footer` mobile stacks (`flex-direction: column; align-items: flex-start; text-align: start; gap: 0.25rem`).
   - **Permitted Centering Boundary Cases ONLY:**
     1. Standalone 1–3 word action buttons (`.w-btn`) and compact pills/badges (`.w-badge`, `.w-status-pill`, `.w-chip`).
     2. Centered numeric values inside SVG radial/donut gauges (`.w-donut-center`).
     3. Single-digit pagination indices (`.w-page-btn`).
     4. Single-character 7-day heatmap/calendar column initials.

2. **Proximity Contrast Ratio ($P_{\text{ratio}} = d_{\text{inter}} / d_{\text{intra}} \ge 2.5$):**
   - Intra-group spacing ($d_{\text{intra}}$) MUST be strictly tighter than inter-group spacing ($d_{\text{inter}}$) by at least `2.5×` so Gestalt grouping reads instantaneously without extra borders or dividers:
     - **Intra-group ($d_{\text{intra}} = 0.25\text{rem} / 4\text{px}$):** `.w-field` (`label` → `input` → `hint`/`error`), heading pairs (`.w-page-eyebrow` → `.w-page-title` → `.w-page-desc`, `.w-card-title` → `.w-card-sub`), `.w-app-footer` mobile stack lines.
     - **Inter-group ($d_{\text{inter}} = 0.875\text{rem}–1\text{rem} / 14–16\text{px}$):** between sibling `.w-field` items in forms, between distinct card sections, and between content blocks and action bars ($14 / 4 = 3.5 \ge 2.5$; $16 / 4 = 4.0 \ge 2.5$).

3. **Mobile Visual-vs-Hit-Area Decoupling (A1+A2) & Verification Gate:**
   - On Mobile (`< 40rem`), interactive controls preserve sleek visual proportions (`34×34px` icon/menu buttons, `30px` `.w-btn-sm`, `36px` `.w-btn`/`.w-input` at `14px` text, `26px` `.w-chip`, `32×32px` `.w-page-btn`) while `position: relative` + `::after { content: ''; position: absolute; inset: -5px | -7px; }` expands effective tap areas to `>= 44×44px` (`>= 43.5px` in `scripts/verify.mjs`).
