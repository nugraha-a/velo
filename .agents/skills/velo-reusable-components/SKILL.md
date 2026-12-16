---
name: velo-reusable-components
description: >-
  Designs and maintains reusable framework-agnostic .w-* UI primitives, progressive
  vanilla ES module interactions in assets/js/velo.js, components.html live demos,
  and 21-page shell parity via scripts/sync-shell.mjs. Use when adding or updating
  HTML components, interactive widgets, or shared shell chrome in velo.
---

# Velo Reusable Components & Shell Parity

Every UI element in `velo` must be a reusable `.w-*` component — never a one-off page hack or inline `style=""` pattern.

## 1. Reusable Component Architecture

- **CSS Primitive:** Define reusable `.w-*` classes in `assets/css/components.css` (core controls, forms, dialogs, popovers, tables, tabs, unsaved bar), `assets/css/modules.css` (charts, dataviz, enterprise flows), `assets/css/shell.css` (sidebar, rail flyout, topbar, footer), or `assets/css/pages.css` (page headers, auth, settings layout).
- **Progressive JS (`assets/js/velo.js`):**
  - Bind behavior via semantic `data-*` attributes and delegated `document` listeners so markup works identically over `file://`, static HTTP, or dynamic frameworks (Laravel Blade, Vue, React, HTMX).
  - Never add runtime dependencies (no jQuery, Bootstrap, SweetAlert, or external CDNs).
  - Provide keyboard parity alongside pointer interactions (`ArrowLeft`/`ArrowRight` for `[data-velo-tabs]` & `[data-spark-scrub]`, `Escape` + focus return for `<dialog>` & `.w-rail-flyout`).
- **Live Catalog (`components.html`):**
  - Document and demonstrate every new `.w-*` primitive or variant in `components.html`.
  - Tag every top-level section in `components.html` with `class="w-card w-kit-section"` and `data-kit-cat="overview|forms|data|patterns"` so category filter tabs (`All Sections`, `Actions & Forms`, `Data & Charts`, `App Patterns`) and `#sec-*` hash links stay synchronized via `applyKitFilter()` / `syncKitFromHash()`.

## 2. Zero-Dead-Button & Accessibility Contract

- Every `<button>` outside `<code>`/`<pre>` must have an explicit `type` (`button`/`submit`) and a wired action attribute (`data-*`, `popovertarget`, or `type="submit"`).
- Register any new interactive `data-*` button attributes in `wiredButtonAttrRe` inside `scripts/verify.mjs`.
- Form inputs require explicit `<label for="...">`; `.w-field-error` elements require `role="alert"`.
- Use inline SVGs with `aria-hidden="true"` for icons — zero emoji in UI.

## 3. Canonical 21-Page Shell Sync

- `index.html` holds the canonical `<aside class="w-sidebar">`, `<header class="w-topbar">`, `<footer class="w-app-footer">`, `#velo-cmdk`, and `#dialog-theme-customizer`.
- Never manually edit shell chrome across 21 pages. Update `index.html`, then run:
  ```sh
  node scripts/sync-shell.mjs
  ```
- Keep controls unified: when the mobile topbar exposes the Theme Settings trigger (`[data-dialog-open="dialog-theme-customizer"]`), do not duplicate language, density, or theme-toggle bars inside the mobile drawer.
