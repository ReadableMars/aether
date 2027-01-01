---
trigger: always_on
description: PhonkBeat Marker CEP 11 extension safety, backup, ES3, and After Effects effect guardrails
---

# PhonkBeat Marker — Workspace Guardrails

1. **Versioned Backups:**
   - Always run `node scripts/backup_version.js "pre_<task>"` before making major edits.
   - Always run `node scripts/backup_version.js "post_<task>"` after verification passes.

2. **Strict ES3 ExtendScript (`jsx/host.jsx`):**
   - `jsx/host.jsx` MUST remain strict ES3 (`var`-only; zero `let`, `const`, arrow functions, template literals, destructuring, spread, default params, or ES6+ methods).
   - Escape Windows paths JSON-safely (supporting UTF-8 / Turkish paths such as `Masaüstü`).
   - Wrap every undoable AE mutation in balanced `app.beginUndoGroup(...)` / `app.endUndoGroup()` inside `try { ... } finally { ... }`.
   - Snapshot direct `Layer` object references in arrays before adding, duplicating, pre-composing, or removing layers to prevent index-shift bugs.

3. **After Effects Stability & Effect Bans:**
   - **Hard ban on `ADBE VR Digital Glitch`** — never apply or reference it (causes AE GPU/render instability); use crash-safe native effects (e.g., `ADBE Mosaic`) instead.
   - **Force Sapphire `Wrap X = 3` and `Wrap Y = 3` (`Reflect`)** everywhere any Sapphire effect (e.g., `S_Shake`, `S_BlurMoCurves`, etc.) is applied, preventing black borders or tiled edge seams.
   - Do not modify `CSXS/manifest.xml` or `js/CSInterface.js` unless explicitly instructed.
