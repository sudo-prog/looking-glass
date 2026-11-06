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
5. `.env.example` still documents the removed gemini-web2api / Cloudflare-tunnel path (doc drift).
