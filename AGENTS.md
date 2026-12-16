# AGENTS.md — velo Admin UI Kit

> Operational contract for **Antigravity · Claude Code · Codex** in `d:\laragon\www\personal\velo`.
> Global **Primary AI Directive — Depth-First Ambition, Agentic Craft & Critical Rigor Protocol (MIRAEP v2.2)** (including zero unilateral design authority, weakness-first anti-sycophancy, `[High/Medium/Low confidence]`, `null` ≠ `0`, verification disclosure, and prompt-vs-structural boundary) is loaded once from global config (`ambitious-depth-protocol` / `~/.claude/CLAUDE.md`); do not duplicate it here.

## 1. Project Identity & Outcome

| Field | Value |
|---|---|
| **Project** | `velo` — Framework-Agnostic HTML5 + CSS3 Admin UI Kit |
| **Stack** | Zero-build-step **HTML5 + CSS3 (`@layer`, `oklch()`, `@container`, `<dialog>`, `popover`)** + lightweight vanilla ES module (`assets/js/velo.js`) |
| **Visual Language** | `velo` Calm Pastel Workspace Design System |
| **Design Contract** | [`DESIGN.md`](DESIGN.md) *(read before editing any UI/CSS/HTML)* |
| **Outside Judge** | `node scripts/verify.mjs` |

## 2. Hard Rules (Always Active)

1. **Framework-Agnostic Purity:** No React/Next.js/Tailwind build pipeline, no jQuery/Bootstrap/SweetAlert, no external CDN fonts/CSS/JS required for core rendering (kit must run cleanly offline and drop straight into Laravel Blade, PHP, Next.js, Vue, or HTMX).
2. **Cascade & Token Discipline:** Every rule in `assets/css/*.css` belongs inside an explicit `@layer` (`reset`, `tokens`, `base`, `layout`, `components`, `utilities`). Use CSS custom properties from `tokens.css` — never hardcode raw colors or `!important` inside component styles.
3. **Calibrated Contrast & Craft Floor:** Preserve `velo` pastel card grammar (`data-tint="blue|lilac|rose|amber|mint|pink|sky"`) using the WCAG AA-calibrated pairs in `DESIGN.md` (`>= 4.5:1` text, `>= 3:1` UI indicators).
4. **Native Top-Layer & Accessibility:** Use `<dialog>` (`.showModal()` or `command="show-modal"`) for modals/drawers, `popover` for dropdowns/filters, real `<button>`/`<a>` elements, explicit `<label for>`, `>= 44×44px` mobile touch targets, and inline SVG icons only (zero emoji in UI).
5. **Anti-AI-Slop Rule:** Zero decorative background blobs, zero glowing neon borders, zero forced 4-card identical KPI hero grids, and zero fake data claims.
6. **Context Hygiene:** Keep this file under `15 KB`. Put detailed design token tables and porting recipes in `DESIGN.md`.

## 3. Outside Judge (Verification Before Done)

Run `node scripts/verify.mjs` after any CSS, HTML, or JS change:
- Static HTML/CSS/ARIA & layer discipline checks (`0` broken links/IDs, `AGENTS.md < 15 KB`).
- Computed WCAG 2.2 AA contrast audit in Light & Dark modes across all components and 7 pastel tints.
- Headless Chromium multi-viewport geometry (`1440×900`, `1280×720`, `390×844` — `0px` horizontal overflow, `>= 44×44px` mobile touch targets, `0` console errors).
- End-to-end interactive flow verification (`⌘K` palette, sidebar collapse & mobile drawer, `popover` filters, `<dialog>` create task & detail drawer, table sorting/selection, theme & density switches, `Esc` focus return).
- Screenshot generation in `.verify-artifacts/` for side-by-side visual inspection.

## 4. Workspace Skills & Rules

- **Skills (`.agents/skills/`):**
  - [`velo-css-and-surfaces`](.agents/skills/velo-css-and-surfaces/SKILL.md) — `@layer`, 4-surface × Light/Dark guards, top-layer transitions, collapsed rail, and touch targets.
  - [`velo-reusable-components`](.agents/skills/velo-reusable-components/SKILL.md) — reusable `.w-*` primitives, progressive `velo.js` hooks, `components.html` catalog, and `sync-shell.mjs` 21-page parity.
  - [`velo-ui-verification`](.agents/skills/velo-ui-verification/SKILL.md) — expanding & running `node scripts/verify.mjs` + visual inspection.
  - [`component-by-component-review`](.agents/skills/component-by-component-review/SKILL.md) — interactive component-by-component visual & state audit ("review satu-satu").
- **Rules (`.agents/rules/`):** [`human-first-ui-and-copy.md`](.agents/rules/human-first-ui-and-copy.md) and [`proportional-confirmation-and-git.md`](.agents/rules/proportional-confirmation-and-git.md).
