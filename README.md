# velo — Framework-Agnostic HTML5 + CSS3 Admin UI Kit

A clean, modular, zero-build-step Admin UI & Task Workspace starter kit built on the **`velo`** design language using modern native web platform primitives (`@layer`, `oklch()`, `@container`, `<dialog>`, `popover`, and vanilla ES modules).

Works standalone in any browser or local server (Laragon, Vite, PHP, Go, Python), and drops directly into **Laravel Blade**, **Next.js**, **Vue**, or **HTMX** without Tailwind/Bootstrap lock-in.

## Pages Included

| File | Surface | Key Patterns |
|---|---|---|
| [`index.html`](index.html) | **Tasks Board (Kanban)** | Workspace switcher, 4-column Kanban with drag-and-drop, 7 WCAG-calibrated pastel tints, soft pill-percent progress bars, checklists, media preview, `Filters` popover, `+ Create task` modal, Task Detail side drawer, 11-item `⌘K` palette |
| [`overview.html`](overview.html) | **Workspace Overview** | Asymmetric operational bento grid, Pill Bar velocity chart (`This Week` / `Last Week`), inline SVG Donut stage breakdown, upcoming reviews, filterable live activity stream |
| [`calendar.html`](calendar.html) | **Schedule & Calendar** | Monthly May 2026 grid & agenda list switcher, category filter chips, event detail drawer, and `+ New Event` modal |
| [`records.html`](records.html) | **Team & Clients (CRUD)** | 12-row `@container`-responsive enterprise data grid, pagination + page-size selector, column visibility popover, indeterminate select-all, numeric sorting, CSV export, `<dialog>` detail drawer |
| [`settings.html`](settings.html) | **Enterprise Settings Hub** | 9-tab governance settings (`Profile & Unsaved Bar`, `Theme & Density`, `Team & RBAC Matrix`, `Security & Sessions`, `Billing & Invoices`, `API & Webhooks`, `Audit Logs + Diff Drawer`, `Notifications & Danger Zone`, `States & Support`) |
| [`components.html`](components.html) | **UI Kit & Token Catalog** | Self-hosted `Plus Jakarta Sans` & `oklab` swatches, buttons/loading states, pill-percent variants, segmented controls, tooltips, accordions, 3-step wizard stepper, searchable multi-select combobox, file dropzone, timeline/diff, infolist, typed-`DELETE` confirm modal |
| [`auth.html`](auth.html) | **Authentication Studio** | Asymmetric split workspace showcase with Sign In, Show/Hide password toggle, Forgot Password, and 6-digit OTP verification |
| [`errors.html`](errors.html) | **System & Error Pages** | Accessible `404 Not Found`, `403 Forbidden`, `500 Server Error` (with copyable Trace ID), and `503 Maintenance` fallback screens |

## Quick Start

Serve locally over HTTP (recommended so ES modules & navigation behave identically to production):

```powershell
# Using Node
npx serve . -l 4173

# Or Python
python -m http.server 4173
```

Then open `http://localhost:4173/index.html` (or configure Laragon virtual host pointing to `d:\laragon\www\personal\velo`).

## Automated Verification (Outside Judge)

```powershell
node scripts/verify.mjs
```

Runs static HTML/CSS/ARIA linting, computed WCAG 2.2 AA contrast verification across Light & Dark modes, Playwright multi-viewport geometry checks (`1440×900`, `1280×720`, `390×844`), interactive E2E flow tests, and saves screenshots to `.verify-artifacts/`.
