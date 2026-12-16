---
name: velo-css-and-surfaces
description: >-
  Authors and debugs framework-agnostic Velo CSS across @layer rules, 4 surfaces
  (default, glass, apple, brutal), Light/Dark modes, top-layer <dialog>/[popover]
  transitions, collapsed desktop rail, and mobile touch targets. Use when editing
  assets/css/*.css or fixing visual, contrast, or layout bugs in velo.
---

# Velo CSS & 4-Surface Craft

Read `DESIGN.md` before editing any stylesheet. All stylesheets live under `assets/css/` (`tokens.css`, `base.css`, `shell.css`, `components.css`, `pages.css`, `modules.css`).

## 1. Layer, Token & Bundler Discipline

- Place every CSS rule inside an explicit `@layer` (`reset`, `tokens`, `base`, `layout`, `components`, `utilities`).
- Use custom properties from `tokens.css` (never hardcode raw hex colors or `!important` inside component styles).
- Always write `-webkit-backdrop-filter` **before** `backdrop-filter` so downstream build tools (such as LightningCSS / Vite) do not strip standard `backdrop-filter` and break Aura Glass translucency.
- Never use `outline: none`; use `outline: 2px solid transparent` when hiding default outlines so Windows `forced-colors: active` focus rings remain intact.

## 2. Specificity Guards Across Interactive States & 4 Surfaces

- Guard surface overrides so active/selected/outline variants never lose contrast:
  - `.w-btn-primary:not(.w-btn-outline)`
  - `.w-btn-secondary:not(.w-btn-outline):not([aria-pressed="true"]):not([aria-selected="true"])`
  - `.w-chip:hover:not(:disabled):not([aria-disabled="true"]):not([aria-pressed="true"]):not([aria-selected="true"])`
  - `.w-kit-nav-btn:hover:not([aria-pressed="true"]):not([aria-selected="true"])`
  - `.w-page-btn:hover:not(:disabled):not([aria-current="page"])`
- Explicitly define `:is([aria-pressed="true"], [aria-selected="true"]):hover` with `background-color: var(--cta-bg); color: var(--cta-fg);` so hovering a just-clicked chip or toggle never renders dark text on a dark pill.
- Keep enabled controls visually distinct from `disabled`, `readonly`, `[aria-invalid="true"]`, and `[data-valid="true"]` across all 4 surfaces (`default`, `glass`, `apple`, `brutal`) × `light`/`dark`.

## 3. Top-Layer `<dialog>` & `[popover]` Transitions

- Declare `flex-direction: column` unconditionally on `dialog.w-dialog`, `dialog.w-drawer`, `dialog.w-cmdk`, and `[popover].w-popover` — never gate `flex-direction` inside `[open]` or `:popover-open`. When `transition-behavior: allow-discrete` closes a modal, `[open]` is removed at `0ms`; gating `flex-direction: column` on `[open]` causes children to snap into a squeezed row during exit.
- Never apply `transform: scale(...)` to `.w-app` when a modal opens; transforming `.w-app` breaks `position: fixed` descendants (`.w-rail-flyout`, `.w-unsaved-bar`, `.w-toast-region`) by creating a new containing block.
- Wrap instant preference changes (`applyTheme`, `applySurface`, `applyDensity`, `applyLayoutWidth`) in `w-theme-switching` (`double requestAnimationFrame`) so switching themes or surfaces does not trigger chaotic layout transitions.

## 4. Responsive Shell, Multi-Select, Chat & Touch Targets

- Scope desktop collapsed-rail rules (`.w-app[data-sidebar-collapsed="true"]`) strictly inside `@media (min-width: 64rem)` so resizing down never corrupts the mobile drawer.
- Hide native scrollbars in collapsed rail (`.w-app[data-sidebar-collapsed="true"] .w-nav-scroll` with `scrollbar-width: none` and `::-webkit-scrollbar { display: none; }`) and center `.w-brand-mark`, `.w-ws-btn`, nav icons, and `.w-profile-card` on the same vertical axis.
- Keep `.w-btn-xs` through `.w-btn-xxl` outside pointer-only media queries. Expand `< 44×44px` mobile hit areas with `::before` — never `::after`, which is reserved for `[data-tooltip]::after`.
- Give `.w-select[multiple]` `display: flex; flex-direction: column; align-items: stretch; justify-content: flex-start; gap: 0.25rem;` so consecutive selected `<option>` items stay full-width with clean vertical separation.
- Keep `.w-chat-bubble[data-dir="note"]` `align-self: stretch; max-inline-size: 100%;` rather than floating centered.
