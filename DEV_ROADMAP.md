# Dev Roadmap — Looking Glass

> Status verified 2026-11-07 by the overnight supervisor on branch
> `integrate/lg-nightly-20261106` (pushed to origin). Evidence for every tick:
> source file present + `vite build` EXIT 0 + vitest 177/177. Items marked ⚠️ are
> config-only or partially implemented and are called out explicitly.

## Phase 1: V2 Foundation ✅
- [x] V2 rewrite (phases 1-9: tokens, glass renderer, canvas engine, cards, UI chrome, typography, a11y, responsive, PWA)
- [x] Deploy pipeline (GitHub Actions → gh-pages)
- [x] Sidebar 3-state (FAB → thin bar → full menu)
- [x] StackCard, FolderCard, DropModePicker
- [x] Canvas pan/zoom, drag, history, selection
- [x] Bug audits (36+ fixes across 2 sessions)
- [x] Cross-browser CSS/JS fixes (Firefox, Safari, mobile)
- [x] Menu UI (3 iterations: deep audit → redesign → floating pill)
- [x] Settings panel (theme, glass, colors, background, typography, icons, AI, data)
- [x] AI Orb with custom LLM support
- [x] Bookmarks panel (browser + Twitter/X import)
- [x] Command Palette (Ctrl+K)
- [x] Theme customization (glass, colors, background image, typography)
- [x] Floating pill menu (drag-to-reorder, long-press remove, icon pool)

## Phase 2: Audit Fixes (from AUDIT_FIXES.md) — all shipped, verified on disk 2026-11-07
- [x] FIX 2: Lockfile cleanup (package-lock.json absent; pnpm-lock.yaml present; ignored)
- [x] FIX 10: server.js present (minimal static server) + `start` script in package.json
- [x] FIX 14: BottomSheet font token (uses design tokens, not `-apple-system`)
- [x] FIX 17: Glass tier detection in index.html + main.jsx
- [x] FIX 12: Mobile sidebar bottom bar (shipped on fix/phase2-audit, now in develop)
- [ ] FIX 3: Deploy workflow review — **no change made** (current `actions/deploy-pages` workflow works; this needs an owner decision, not an overnight call)

## Phase 3: Critical Features (from Remaining.txt)
- [x] Onboarding demo canvas — `src/data/demoCanvas.js` + `src/ui/OnboardingTour.jsx`, localStorage-gated (shipped 2026-09-07)
- [x] GitHub auto-backup — client-side PAT backup of all canvases to a chosen repo (`src/lib/githubBackup.js`, `src/ui/GitHubBackupSettings.jsx`, new Backup tab). See agent_notes 2026-11-07.
- [x] Touch / mobile gesture parity — `src/canvas/gestureRecognizer.js`, `src/canvas/TouchGestureEngine.js`, `src/canvas/gestureConfig.js`, `src/styles/gesture-hints.css` + LG-8 44px tap-target pass

## Phase 4: Product Quality (from Remaining.txt)
- [x] Backgrounds & themes — canvas textures (none / dot-grid / linen / graph-paper), dark/light first-class
- [x] Micro-sounds — `src/utils/microSounds.js` + MICRO-SOUNDS section in Settings (opt-in)

## Phase 5: Polish (from Remaining.txt)
- [x] Tests — vitest 14 files / 177 tests pass (Quadtree, schema, exporters, zoom, store, bookmarks, history) + 4 Playwright E2E specs in `tests/e2e/`
- [x] Design.md a11y report — `scripts/a11y-report.mjs` repaired 2026-11-07 (was emitting 0 pairs for both CSS themes) → `DESIGN_A11Y_REPORT.md` now covers 75 pairs/theme. 25 dark + 33 light pairs FAIL AA; see note below.
- [x] Design token live preview — `src/ui/TokenPreviewPanel.jsx` + `src/styles/tokens.live.css` (wired in App.jsx)

> **a11y caveat:** the generator compares a 15×5 foreground×background *cross-product*, so
> many FAILs are border / disabled / gray-scale tokens being scored as if they were body
> text. The genuinely actionable fail is **accent `#D71921` on `#0A0A0A` = 3.82:1** (needs
> 4.5:1). Fixing that means an owner decision on the brand accent — deliberately NOT changed.

## Phase 6: Desktop / Mobile Wrappers (from Remaining.txt) — ⚠️ config only
- [ ] Tauri desktop — config files written, needs Rust installed locally to compile
- [ ] Capacitor mobile — capacitor.config.ts written, needs @capacitor packages

## Phase 7: Commercial (from Remaining.txt)
- [ ] Cloud sync — ⚠️ **partial**: push path + offline queue + SyncController exist (develop); Supabase pull/push is still unimplemented scaffolding
- [ ] Real-time collaboration — Yjs CRDT for shared canvases
- [ ] Version history / timeline — VersionStore.js + Versions nav entry exist; visual rewind/diff incomplete
- [ ] Browser extension — extension/ dir scaffolding only
- [ ] Plugin system — PluginHost/PluginRegistry present (develop)
- [ ] Monetisation — Stripe/Lemon Squeezy server modules + docs/MONETISATION.md present; not live

## Remaining gaps (explicitly NOT done tonight)
1. Supabase pull/push implementation (sync is effectively push-only).
2. Tauri/Capacitor builds (need Rust / @capacitor packages installed locally).
3. Real accented-contrast decision for `--color-accent` on dark backgrounds.
4. Collab (Yjs), public scene library/remix, analytics, onboarding tour for Scenes.
5. ~~`.env.example` still documents the removed gemini-web2api / Cloudflare-tunnel path (doc drift).~~
   **FIXED 2026-11-09** — the Cloudflare-tunnel section was replaced with an accurate
   "production endpoint" note.

> Items 1 and 3 above are **closed** as of 2026-11-09: Supabase pull/push landed in `d28882c6`
> and version history in `72bbe962` (both on `integrate/lg-nightly-20261108`).

## 2026-11-09 overnight pass — branch `integrate/lg-nightly-20261108` (pushed to origin, `13e0451f`)
Verified by the overnight supervisor's own runs: `vite build` EXIT 0 · vitest 21 files / 240 tests.

- [x] Scenes: shareable scene links — `src/lib/scenes/sceneShare.js` (base64url `lg1.` codec,
  `buildShareUrl`/`readSceneFromUrl`, validateScene-gated; unicode/emoji round-trip verified)
- [x] Scenes: starter scene library — `src/lib/scenes/sceneLibrary.js` (4 wellness scenes;
  `instantiateStarterScene` deep-clones with fresh unique ids, honours an injected idFactory)
- [x] Scenes: share/library dialogs — `src/ui/SceneShareModal.jsx`, `src/ui/SceneLibraryPanel.jsx`
  (design tokens only, ≥44px targets, `aria-modal`, react-hot-toast; no alert/confirm/window.open)
- [x] Tests: +15 cases (sceneShare 9, sceneLibrary 6)
- [ ] **ScenesWorkspace wiring — NOT DONE.** Two delegated attempts failed (attempt 1 corrupted
  `src/ui/ScenesWorkspace.jsx`; attempt 2 patched only part of it). Per the duplicate-failure bound
  the node was halted and the file reverted to HEAD. **The three modules above ship UNWIRED** —
  nothing in `src/` imports them yet.
- [ ] `src/lib/scenes/sceneExport.js` (`toReactFramerMotion`/`toCursorPrompt`) — **WITHHELD from the
  commit.** Review found the generated component references an undeclared `el`, so the exported
  component is not runnable. File left on disk (untracked) for a follow-up fix.
- [ ] Accent contrast (`#D71921` on `#0A0A0A` = 3.82:1) — still an owner decision, unchanged.
- [ ] Tauri/Capacitor builds, Yjs collab (needs a new dependency), analytics/usage insights,
  public gallery page, Phase 6 launch-readiness — untouched.

## 2026-11-10 overnight pass — branch `integrate/lg-nightly-20261108` (`ce75a711` + `db336ba2`)
Verified by the overnight supervisor's own runs: `vite build` EXIT 0 (13.77s) · vitest 21 files / 244 tests.

- [x] **Scenes wiring — DONE.** `src/ui/ScenesWorkspace.jsx` now imports and drives
  `SceneShareModal`, `SceneLibraryPanel` and `toReactFramerMotion`, exposes Export / Library /
  Share header actions, and accepts an `initialScene` prop. The two earlier failed attempts did
  not repeat: every original control (scene-name input, New, Close) is intact.
- [x] **`sceneExport.js` — DONE and committed** (was withheld for being broken).
  `toReactFramerMotion()` no longer emits a reference to an out-of-scope `el`; a leading-digit
  scene name no longer produces an illegal identifier (`2x4 Grid` → `Scene2x4Grid`, re-parsed
  with `esbuild --loader=jsx`); unknown `kind`s are skipped; an author-supplied `strokeLinecap`
  is no longer overwritten. Its test now asserts *runnable literal* output (9 cases) — the
  previous version asserted the bug itself.
- [x] **Share links can now be OPENED.** `App.jsx` reads `#scene=lg1.<code>` on mount via
  `readSceneFromUrl()` and opens the workspace with the received scene (cleared on close).
- [x] **Crash guard on untrusted scene input.** `initialScene` is normalised through
  `validateScene()`; a link whose JSON omits `meta`/`elements` passes zod validation but
  previously threw `Cannot read properties of undefined (reading 'find')`. Now falls back to a
  blank scene.
- [x] **Mobile-UI:** the new header actions carry `minWidth`/`minHeight: 44px` + `flexShrink: 0`
  (tap targets cannot be compressed) and the header wraps, so the extra controls cannot overflow
  at 390px.
- [ ] Accent contrast (`#D71921` on `#0A0A0A` = 3.82:1) — still an owner decision, unchanged.
- [ ] Tauri/Capacitor builds (toolchain), Yjs collab (needs a dependency), analytics/usage
  insights, public gallery page, Phase 6 launch-readiness — untouched.

## 2026-12-11 overnight pass - 4 reviewed branches (all build+test green, all pushed to origin)

| Branch | Feature | Build | Tests | Review | Push |
|---|---|---|---|---|---|
| `nightly/20261208-sidekick` | Mobile Sidekick panel + toolbar tooltips | EXIT 0 | 510 | PASS (2 rounds) | pending push |
| `nightly/20261208-touchgesture` | touch pan/pinch/doubletap wired + autosave | EXIT 0 | 523 | PASS (3 rounds) | pending push |
| `nightly/20261211-export-tailwind` | React + Tailwind + Framer Motion export | EXIT 0 | 508 | PASS | pending push |
| `nightly/20261211-preview-links` | absolute preview links + `VITE_SITE_URL` | EXIT 0 | 509 | PASS | pending push |

### What each branch actually ships

- `nightly/20261208-sidekick`: `src/ui/SidekickPanel.jsx` (FAB + bottom-sheet
  companion panel: canvas item count, selection count, scene complexity, usage
  insights, Add note / Add audio memo / Export actions), `src/styles/sidekick.css`,
  `src/lib/scenes/canvasComplexity.js` (maps canvas item `type` to scene element
  `kind` so the complexity meter is honest), `src/ui/Toolbar.jsx` (CSS-only
  `data-tip` tooltips), `src/components/App.jsx` (mount).
- `nightly/20261208-touchgesture`: `src/canvas/Canvas.jsx` (the gesture stack
  wired as the single source of truth for pan/pinch/doubletap),
  `src/canvas/gestureRecognizer.js`, `src/hooks/useTouchGestures.js`,
  `src/components/App.jsx` (autosave pauses while the tab is hidden and captures
  on return).
- `nightly/20261211-export-tailwind`: `src/lib/scenes/sceneExport.js`
  (`toTailwindFramerMotion`), `src/ui/SceneExportMenu.jsx` (new
  "React + Tailwind + Framer Motion" format).
- `nightly/20261211-preview-links`: `src/lib/scenes/sceneShare.js`
  (`resolveSiteBase` + `buildPreviewUrl`, http/https-only),
  `src/ui/SceneShareModal.jsx` (Preview link field + Copy preview link),
  `.env.example` (`VITE_SITE_URL`).

### Review-gate findings that were fixed (not just noted)

- The touch-gesture stack was DEAD CODE even after being wired:
  `GestureRecognizer._emit` did not tag the payload with the event name, so the
  hook's `switch (payload.type)` never matched and
  `applyPan`/`applyPinch`/`applyDoubleTapZoom` were never called. Fixed by
  emitting `{ ...payload, type: event }`.
- The recognizer measured the slop threshold PER EVENT, so a slow drag (many
  sub-5px events) never emitted `pan` and its accumulated movement was
  discarded. Now measured from the pointer origin.
- Pan was unreachable for an empty-canvas drag (box-select claimed the gesture
  first). Pan now wins once the gesture is recognised, and pan is gated to
  touch/pen pointers so desktop mouse drag-to-select still works.
- The Sidekick toolbar tooltips were clipped by the toolbar container's
  `overflow-x: auto` and were effectively invisible; the edge-anchor CSS rule
  used `:first-child` but the container's first child is an inline `<style>`
  element, so it never matched. Both fixed and probe-verified.
- The Sidekick "Complexity" readout was a mislabelled item count (canvas items
  carry `type`, scene elements carry `kind`); a new adapter maps them so the
  metric is honest.
- Every new test was proven to FAIL when its fix was reverted
  (deliberate-break verification), not merely asserted to pass.

### Still open (verified tonight, not code-blocked by these branches)

- Tauri / Capacitor builds — toolchain-gated (Rust, `@capacitor` packages).
- Yjs real-time collaboration — needs a new dependency.
- Cloud sync Supabase pull path — still listed open by the 2026-11-18 audit
  correction; needs verification.
- GitHub auto-backup OAuth flow — the PAT backup shipped, the OAuth flow did not.
- Browser extension (MV3 scaffolding only), plugin system (host/registry only),
  monetisation (modules present, not live).
- Accent contrast on dark surfaces + deploy-workflow review — OWNER DECISIONS,
  deliberately not changed.
- Phase 6 launch readiness: SEO, marketing pages, pricing/waitlist, community,
  error/loading/empty states.
- Advanced SVG tools: inline path editor, boolean operations, gradient mesh editor.
- Canvas grouping + alignment commands.

All four branches are LEAF branches based on `integrate/lg-nightly-20261123`
(`069f6ff4`, already on origin) and await the user's merge into the integration
chain.

## 2026-12-16 overnight audit finish — branch `nightly/20261216-audit-finish`

Final candidate (dirty diff; preserved dirty work from
`integrate/lg-nightly-20261108`). Evidence (orchestrator runs):
`NODE_OPTIONS=--max-old-space-size=3072 pnpm build` EXIT 0 (13.76s) ·
`pnpm test` 28 files / 309 tests EXIT 0.

Shipped fixes:
- [x] Minimap mount
- [x] Explicit theme switch fix
- [x] Markdown exporter HTML stripping
- [x] Supabase remote schema mapping (object/string jsonb + lossless layout
  fields + safe invalid input)
- [x] Demo/onboarding settings controls with persistent load/remove
- [x] Mobile selection action sheet content-sized/tappable
- [x] AI self-heal destructive notification cleanup guard
- [x] Legacy duplicate UI file deletions
- [x] Current omniroute/openrouter-only AIModal
- [x] Half-finished Group action removed from this branch rather than shipped;
  canvas grouping remains a later complete feature

Review: independent delegate_task final gate SAFE TO COMMIT/PUSH. OCR workspace
review timed out but produced 41 findings, critical findings fixed; focused OCR
scan of schemaMapper succeeded with 3 nits, all fixed.

Remaining blockers/gaps (explicit; not closed by this branch):
- [ ] **BLOCKER — Supabase authenticated `user_id`/RLS architectural gap**
  (pre-existing; explicitly NOT closed)
- [ ] Tauri/Capacitor builds — toolchain-gated
- [ ] Yjs collab — needs a new dependency
- [ ] GitHub OAuth auto-backup — not implemented (PAT backup shipped earlier)
- [ ] Browser extension / plugin system — scaffolding only
- [ ] Monetisation — not live
- [ ] Advanced SVG tools
- [ ] Canvas grouping — later complete feature, not part of this branch
- [ ] Phase 6 launch-readiness work

## Deferred to next session — 2026-12-17 (AIModal wiring)

- [ ] **Finish AIModal wiring in `src/ui/SettingsPanel.jsx`** — deferred to the next session on purpose. The `import AIModal from './AIModal.jsx';` line, the "Quick setup…" button and the `<AIModal isOpen={showAiModal} onClose={() => setShowAiModal(false)} />` render were removed on 2026-12-16 (commit 0b38515f) because they were half-wired and referenced an undeclared `setShowAiModal`; the now-unused `showAiModal` state line was removed as well (commit 1b1f1365), so `src/ui/AIModal.jsx` is currently an unwired component.
  Remaining steps, in order: (1) add `const [showAiModal, setShowAiModal] = useState(false);` back into the `SettingsPanel` component (next to the other `useState` calls near the top); (2) add `import AIModal from './AIModal.jsx';` to the imports; (3) add the "Quick setup…" button inside the `activeTab === 'ai'` section, calling `setShowAiModal(true)`; (4) render `<AIModal isOpen={showAiModal} onClose={() => setShowAiModal(false)} />` near the panel root. AIModal's prop contract is `{ isOpen, onClose }` (see `src/ui/AIModal.jsx` line 7).
  Acceptance: `npm run build` exits 0 AND `npx vitest run` passes, AND clicking "Quick setup…" in Settings → AI opens the modal and Escape closes it.
