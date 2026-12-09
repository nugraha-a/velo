---
name: component-by-component-review
description: >-
  Runs a component-by-component interactive visual and UX review ("review satu-satu")
  for admin UI kits and web apps. Use when auditing pages, verifying interactive states
  (modals, alerts, wizards, accordions, date inputs, tables, multi-level sidebars),
  or before declaring UI work finished.
---

# Component-by-Component Review Method

Never rely solely on idle full-page screenshots. Review one component and state at a time using real Playwright interactions and cropped element screenshots.

## 1. Build the Review Queue (Review Satu-Satu)
Enumerate every interactive primitive and route/hash state on the target page:
- Overlays & feedback: `<dialog>` modals, drawers, `[popover]` menus, `.w-alert` banners, toasts.
- Navigation & layout: multi-level sidebar trees, breadcrumbs, tabs, segmented controls, toolbars.
- Inputs & complex widgets: `<input type="date">`, `<select>`, checkboxes (`unchecked`, `checked`, `indeterminate`), steppers/wizards, accordions, comboboxes.
- Data views: filtered hash views (`#products`, `#clients`, `#panel-audit`), table sorting, pagination, empty states.

## 2. Exercise Adversarial & Non-Default States (Playwright)
For each queued item:
1. **OS Dark Mode x App Light Mode matrix:** Launch context with `colorScheme: 'dark'` while setting `data-theme="light"` (and vice versa) to catch OS dark-mode leakage on native `<input type="date">`, `<select>`, scrollbars, and checkboxes.
2. **Keyboard `:focus-visible` inside `overflow: hidden`:** Focus triggers (accordion headers, nav toggles, table buttons) and verify focus rings use inset offsets (`outline-offset: -2px`) where needed and never clip or bleed over text.
3. **Grid Height Isolation:** Measure sibling card `boundingBox().height` before and after expanding an accordion, combobox, or upload list (`delta === 0`).
4. **Deep-Link & Filter Sync:** Navigate directly to hash views and verify live badge counts (`All (N)`), breadcrumbs, active tabs, and ancestor sidebar expansion stay synchronized.

## 3. 7-Point Micro-Craft Defect Checklist
- **Alerts:** `.w-alert` flows inline (`display: block`) unless an explicit icon child is present (`.w-alert:has(> svg, > .w-icon)`).
- **Grids:** Dynamic playground/component grids use `align-items: start` so siblings do not stretch.
- **Native `color-scheme`:** `:root` sets `color-scheme: light;` explicitly when dark mode is attribute-driven (`:root[data-theme="dark"] { color-scheme: dark; }`).
- **Custom Table Controls:** Style `.w-table input[type="checkbox"]` (`:checked` + `:indeterminate`) with design tokens; keep desktop table toolbars on one row (`flex-wrap: nowrap`) and right-align `Actions`.
- **Steppers & Wizards:** Show connected step rails, real form/summary content, and bottom-anchored footers (`margin-block-start: auto`).
- **Multi-Level Navigation:** Use direct child chevron selectors (`> .w-nav-chevron`), vertical tree rails, `>= 44px` mobile touch targets, and ancestor auto-expansion.
- **Inline Code Chips:** Style `<code>` inside form labels (e.g., `Type DELETE to confirm`) so confirmation tokens stand out cleanly.

## 4. Element-Cropped Visual Proof & Outside Judge
1. Capture focused `locator.screenshot(...)` for each inspected component state under `.verify-artifacts/`.
2. Visually inspect every screenshot with `read_file`.
3. Fix root causes in CSS/JS tokens (never hardcode raw hex or `!important`).
4. Run the project's full outside judge (`node scripts/verify.mjs`) and confirm exit code `0`.
