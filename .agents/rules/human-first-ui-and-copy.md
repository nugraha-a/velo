# Human-First UI Copy & Reusable Primitives (`velo`)

> Applies to all end-user application pages, modals, drawers, tables, notifications, and forms in `velo`.

## 1. Human Language on Screen, Clean Contracts Underneath

1. **Keep End-User Screens Free of Machine Jargon:**
   - Do **not** show internal spec/ticket IDs (`FR-*`, `TC-*`, `P-*`), raw database column names (`expected_version`, `session_version`, `created_by_id`), raw encoding terms (`Unicode scalar`, `UTF-16`, `HTTP 403`), or raw enum codes (`ADMIN_OPS`, `PENDING_REVIEW`) in operational page headings, tabs, buttons, badges, or helper text.
   - *(Note: Technical class/token documentation inside `components.html` code snippets and catalog descriptions may show `.w-*` class names and CSS tokens where intentionally teaching developers.)*
   - Present human-readable dates/times, clear status labels, and plain-language validation messages (`role="alert"` on `.w-field-error` + `.w-error-focus-ring` summary).

2. **Contextual Workflows Over Fragmented Tabs:**
   - Connect related actions smoothly using contextual `<dialog class="w-dialog">` / `<dialog class="w-drawer">` and `[popover].w-popover` flows instead of forcing users to hunt across separate tabs or re-select the same record repeatedly.
   - Avoid walls of static policy text inside dedicated tabs; summarize concise disclosures inside `.w-accordion` (collapsed by default) or `.w-soft-panel` / `.w-policy-flag` near the relevant action.

3. **Mandatory Reusable `.w-*` Primitives:**
   - Always reuse or create shared `.w-*` classes (`assets/css/components.css`, `modules.css`, `shell.css`, `pages.css`) and progressive `data-*` hooks (`assets/js/velo.js`) rather than duplicating widget markup or one-off inline styles.
   - Use inline SVGs (`aria-hidden="true"`) for icons; keep zero emoji in UI.

4. **Strict Accessibility & Validation Integrity:**
   - Human-friendly copy must never weaken validation, trigger false-success feedback, or hide accessible error focus rings and inline messages.
