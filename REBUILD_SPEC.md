# REBUILD_SPEC.md — Shared Orchestrator Contract for All Teams

**Status:** canonical. Every team agent MUST read this file before editing anything.
**Owner:** orchestrator only. **Teams MUST NOT edit this file.**
**Repo root:** `/home/thinkpad/Data/20_Projects/20.05_LOOKING_GLASS/looking-glass`

---

## 0. Hard rules (violating these = task failure)

1. **Disjoint file ownership is absolute.** You may ONLY create or modify files in your
   OWNED FILES list. Another team owns everything else. Touching a file you do not own
   will be reverted at merge time and wastes your work.
2. **`package.json`, `vite.config.js`, `index.html`, and `src/components/App.jsx` are
   ORCHESTRATOR-OWNED.** Do not edit them. If you need a new npm dependency or script,
   write it into your report as a one-line request instead of editing.
3. **No new CSS files that are not in your owned list.** Global styles are owned by Team D.
   Import your styles from inside your own components.
4. **No git commits to shared branches.** Work in your assigned worktree/branch.
   `git add` only your owned paths.
5. **`pnpm build` must pass** (`vite build && cp -r api dist/`). If it fails because of a
   file you do NOT own, report it — do not fix it.
6. **No paid APIs.** Free/local only. Env vars go in `.env.example` (report the line, do not
   edit the file).

---

## 1. Project shape (what you are working inside)

- React 18 + Vite 5, plain JS (`.jsx`), Zustand 5 store, TipTap for rich notes.
- Entry: `index.html` → `src/main.jsx` → `src/components/App.jsx`.
- Canvas: `src/canvas/` — `CanvasEngine.js`, `Canvas.jsx`, `DragManager.js`, `ZoomManager.js`.
- Store: `src/store/useStore.js` (Zustand) + `src/history/HistoryManager.js` (undo/redo).
- Persistence: IndexedDB via `idb` in `src/data/store.js`; schema in `src/data/schema.js`.
- Styles: `src/styles/*.css`; design tokens live in `src/styles/tokens.css`.
- Build: `pnpm build` → `dist/`. Dev: `pnpm dev`. Preview: `pnpm preview --port 4173`.

### 1.1 Infinite-canvas gotchas (read before touching canvas code)

The canvas applies a **world transform** `translate(vp.x, vp.y) scale(vp.scale)`.

```
worldX = (screenX - vp.x) / vp.scale
worldY = (screenY - vp.y) / vp.scale
screenX = vp.x + worldX * vp.scale
```

- Spawn coordinates MUST derive from `window.innerWidth` / `window.innerHeight`.
  Never hardcode a desktop viewport size — this previously shipped cards off-screen on mobile.
- Anything positioned in world space needs the inverse transform applied, or it will drift
  as the user zooms.

### 1.2 Mobile standards (non-negotiable)

- Tap targets **≥ 44×44 px**. Enforce with `min-height`/`min-width`, not padding alone.
- Respect `env(safe-area-inset-*)` on all fixed bottom bars and sheets.
- Horizontal overflow is a bug: `document.documentElement.scrollWidth <= clientWidth + 1`.
- Long-press (500 ms) is the touch equivalent of right-click. Use Pointer Events, not
  synthetic `MouseEvent` — synthetic events do not open the native context menu.
- Multi-touch gestures must call `preventDefault()` and set
  `touch-action: none` on the gesture surface, otherwise the browser steals the pan.

---

## 2. Design tokens (do not invent new ones)

Canonical source: `src/styles/tokens.css`. Team D owns that file. Everyone else **reads** it.

```css
/* Type */
--font-display: 'Doto', 'Space Grotesk', monospace;
--font-body:    'Space Grotesk', system-ui, sans-serif;
--font-ui:      'Space Mono', 'Courier New', monospace;

--text-hero: 72px;  --text-display: 48px;  --text-2xl: 28px;
--text-xl: 22px;    --text-lg: 18px;       --text-base: 15px;
--text-sm: 13px;    --text-xs: 11px;      --text-2xs: 9px;

--weight-light: 300; --weight-regular: 400; --weight-medium: 500;
--weight-semibold: 600; --weight-bold: 700;

--leading-tight: 1.2;  --leading-snug: 1.35;  --leading-normal: 1.5;

--tracking-tight: -0.02em; --tracking-normal: 0em;
--tracking-wide: 0.06em;   --tracking-widest: 0.15em;

/* Spacing — 4px base */
--space-1: 4px;   --space-2: 8px;   --space-3: 12px;  --space-4: 16px;
--space-5: 20px;  --space-6: 24px;  --space-8: 32px;  --space-10: 40px;
--space-12: 48px; --space-16: 64px; --space-24: 96px;

/* Radius */
--radius-xs: 2px; --radius-sm: 4px; --radius-md: 8px; --radius-lg: 12px;
```

Read the rest of `tokens.css` for glass tints, shadows, and motion durations — do not
duplicate literal hex values in your own CSS. Reference the variable.

---

## 3. UI copy / labels (canonical strings — use these exactly)

| Surface | Label |
|---|---|
| Primary create action | `New card` |
| Empty canvas state | `Drop a link, or press N to add a card` |
| Onboarding tour tooltip button | `Got it` |
| Onboarding tour tooltip button | `Skip tour` |
| Onboarding tour step label | `Step {n} of {total}` |
| Demo canvas entry | `Open demo canvas` |
| GitHub backup panel heading | `GitHub backup` |
| GitHub backup connect button | `Connect GitHub` |
| GitHub backup disconnect button | `Disconnect` |
| GitHub backup status — idle | `Not connected` |
| GitHub backup status — active | `Backing up to {repo}` |
| GitHub backup status — error | `Backup failed — {reason}` |
| Bookmark import section heading | `Import bookmarks` |
| Import source button | `Import from GitHub` |
| Import source button | `Import X archive` |
| Import file picker label | `Choose export file` |
| Bookmark import result | `Imported {n} · {skipped} duplicates` |
| Design token preview heading | `Design tokens` |
| A11y report heading | `Accessibility report` |
| A11y report verdict chip | `PASS` / `FAIL` / `WARN` |
| Version history panel heading | `Version history` |
| Version history restore button | `Restore` |
| Plugin system heading | `Plugins` |
| Monetisation upgrade CTA | `Unlock Pro` |
| Monetisation manage link | `Manage subscription` |
| Cloud sync status — off | `Local only` |
| Cloud sync status — syncing | `Syncing…` |
| Cloud sync status — error | `Sync failed — {reason}` |

Rules: sentence case, no trailing period on buttons, `…` (ellipsis char) for in-progress.
Existing UI uses these conventions already — match it.

---

## 4. Shared component / module conventions

- Components are default exports in `src/ui/` (panel/modal style) or `src/components/`
  (canvas card style). Match the directory, do not mix.
- Each new component ships a sibling `ComponentName.css`. Import it from the component.
- Errors: surface via the existing `src/utils/errorTelemetry.js`. Do not add a new logger.
- Toasts: `react-hot-toast` is already a dependency. Do not add another toast library.
- Optional/beta features are **lazy-loaded** with `React.lazy` + `Suspense` so they never
  bloat the main bundle.
- Every credential (OAuth token, Supabase key, Stripe key) is stored client-side only,
  obfuscated, following the existing `src/utils/immichConfig.js` / `src/utils/aiConfig.js`
  pattern. Read one of those before writing a new config module.

---

## 5. Accessibility baseline (every new UI must pass)

- Contrast: body text ≥ 4.5:1, large text (≥ 18.66px bold / 24px) ≥ 3:1, UI borders ≥ 3:1.
- Every interactive element reachable by keyboard, with a visible focus ring.
- Icon-only buttons need `aria-label`. Toggle controls need `aria-pressed` / `aria-expanded`.
- Modals trap focus, close on `Escape`, and restore focus to the trigger on close.
- New animations honour `prefers-reduced-motion: reduce`.
- Never encode state in colour alone — pair with text or an icon.

---

## 6. Definition of Done (per team)

- [ ] Every file in your OWNED list either exists or is explicitly reported as skipped.
- [ ] `pnpm build` exits 0.
- [ ] Any unit test you can run without new deps passes.
- [ ] `git status --short` shows **only** your owned paths.
- [ ] You wrote a report at `<your-worktree>/TEAM_<X>_REPORT.md` containing:
      files created/changed (one line each), what each does, how to verify it,
      and any orchestrator-owned file you need changed.
- [ ] A non-empty `git diff` is your proof of work. Empty diff = failure.

---

## 7. Worktree layout

Each team gets its own git worktree under
`/home/thinkpad/Data/20_Projects/20.05_LOOKING_GLASS/looking-glass/.worktrees/<name>`
on its own branch. Run everything from inside your worktree.
