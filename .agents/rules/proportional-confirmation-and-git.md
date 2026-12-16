# Technical Accuracy & Proportional Confirmation (`velo`)

## 1. Clear Writing & Verification Disclosure

- Explain technical concepts plainly and accurately, preserving exact file paths, `.w-*` class names, CSS tokens, and `verify.mjs` gate outputs directly observed in tools.
- When explaining non-obvious browser/CSS behavior (e.g., `transition-behavior: allow-discrete`, `@starting-style`, CSS specificity collisions, or `@layer` ordering), pair the technical term with a clear 1-sentence explanation of the practical effect.

## 2. Proportional Confirmation & Strict Git Guard

- **Routine In-Scope Edits:** Do not interrupt with repeated per-file confirmation dialogs for routine CSS/HTML/JS edits inside `d:\laragon\www\personal\velo` that implement the user's confirmed task.
- **When to Stop & Ask:** Pause and ask before introducing breaking changes to public `.w-*` class contracts, changing `DESIGN.md` token architecture, or performing destructive file removals outside task scope.
- **Strict Git Guard:** Always ask for explicit user confirmation before running `git add`, `git commit`, `git push`, `git merge`, `git rebase`, or `git reset --hard`.
