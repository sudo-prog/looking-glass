# Looking Glass — Project Conventions

Looking Glass is a Vite + React 18 PWA for visual memory (bookmarks, clips and
ideas on an infinite canvas). Plain JavaScript/JSX, Zustand, zod and
framer-motion. Keep these rules when adding or editing code.

## Style

- 120-character maximum line length.
- 2-space indentation.
- Single quotes and semicolons.
- `PascalCase` for components, `camelCase` for functions and variables.
- Use existing CSS variables from `src/styles/tokens.css`. No hardcoded hex
  colours in components, no gradients, and no shadows outside the glass system.
- Keep all new theme values in the token file, never inline in components.

## Mobile UI

- Interactive targets must be at least 44x44px.
- Respect safe-area insets.
- No horizontal overflow at 390x844.

## Behaviour and safety

- Never use `alert()`, `confirm()` or `prompt()`.
- Use `react-hot-toast` for user feedback.
- Validate untrusted input with `zod` (see `src/lib/sceneSchema.js`).
- Guard storage access with try/catch; localStorage access itself can throw.
- Never log or commit secrets. Provider keys stay server-side only.

## Architecture map

- `src/components` — top-level app shell and canvas components.
- `src/ui` — panels, modals and workspace UI (e.g. `ScenesWorkspace.jsx`).
- `src/lib` — pure, framework-free logic (scenes, analytics, schema helpers).
- `src/store` — Zustand stores and state slices.
- `src/history` — version history, snapshots and 30s autosave.
- `src/data` — seed/demo data and static fixtures.

Prefer pure helpers in `src/lib` with unit tests under a nearby `__tests__`
directory. Wire UI through props and keep the existing selection behaviour.
