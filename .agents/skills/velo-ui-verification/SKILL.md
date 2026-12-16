---
name: velo-ui-verification
description: >-
  Runs Velo's automated Outside Judge (scripts/verify.mjs), expands Playwright E2E
  and contrast assertions for new UI components, and inspects .verify-artifacts/
  screenshots before signing off changes in velo.
---

# Velo UI Verification & Outside Judge

Never self-grade CSS, HTML, or JS changes from memory or static code reading alone. Always run the executable Outside Judge and visually inspect rendered screenshots.

## 1. Wire New Features Into `scripts/verify.mjs`

Whenever adding a new interactive `.w-*` primitive or fixing a UI bug:
1. Add any new button attributes to `wiredButtonAttrRe` so the static Zero-Dead-Button gate validates them across all 23 HTML pages.
2. Add targeted Playwright assertions covering the behavior and geometry (e.g., option vertical gap & width, tab/hash filtering, `allow-discrete` dialog `flex-direction`, active hover contrast `>= 4.5:1`, collapsed rail centering & `.w-rail-flyout`, ascending button size heights, keyboard arrow navigation).

## 2. Run the Full Verification Suite

```sh
node scripts/verify.mjs
```

Confirm exit code `0` (`ALL VERIFICATION GATES PASSED`) covering:
- Static HTML/CSS/ARIA audit, 21-page shell parity, and `AGENTS.md < 15 KB`
- Multi-viewport geometry (`1440×900`, `1280×720`, `390×844` — `0px` overflow, `>= 44×44px` mobile touch targets, `0` console errors)
- Computed WCAG 2.2 AA contrast audit across `default`, `apple`, and `brutal` in Light & Dark modes
- Apple HIG & Aura Glass runtime audits
- Interactive E2E suite & `file://` protocol gate

## 3. Visual & Component-by-Component Inspection

- Inspect updated screenshots in `.verify-artifacts/` with `read_file` (e.g. `components-1440.png`, `components-playground.png`, `index-1440-light.png`, `apple-hig-audit/components-light.png`) to catch alignment, spacing, wrapping, or bleed-through issues.
- For full component-by-component interactive state audits ("review satu-satu"), also load `.agents/skills/component-by-component-review/SKILL.md`.
