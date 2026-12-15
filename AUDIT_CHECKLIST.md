# Looking Glass — Audit Checklist
**Date:** 2026-06-22
**Source:** HERMES MASTER PLAN LookingGlass.pdf + Looking Glass Remaining.txt + AGENT_NOTES.md session log

## Remaining.txt — All Items Audited

### Tauri (desktop)
- Status: ⚠️ Config only — config files written, needs Rust installed locally
- Verified: src-tauri/tauri.conf.json, Cargo.toml, src/main.rs, src/lib.rs, build.rs exist

### Capacitor (mobile)
- Status: ⚠️ Config only — capacitor.config.ts written, needs @capacitor packages
- Verified: capacitor.config.ts exists

### 🔴 Critical / Highest Impact
1. Onboarding demo canvas — NOT DONE. App opens to blank screen
2. GitHub auto-backup — NOT DONE. OAuth flow not implemented yet
3. Touch / mobile gesture parity — NOT DONE. Desktop-first currently

### 🟡 High Impact / Product Quality
4. Backgrounds & themes — PARTIAL. Background image with overlays implemented. Canvas textures (linen, dot grid variations) NOT DONE
5. Micro-sounds — NOT DONE. Listed in roadmap, not implemented

### 🟢 Polish / Completeness
6. Tests — NOT DONE. No Vitest or Playwright tests exist
7. Design.md a11y report — NOT DONE
8. Design token live preview — NOT DONE

### 🔵 Commercial / Phase 4
9. Cloud sync — NOT DONE
10. Real-time collaboration — NOT DONE
11. Version history / timeline — NOT DONE
12. Browser extension — NOT DONE
13. Plugin system — NOT DONE
14. Monetisation — NOT DONE

## Master Plan PDF — Key Requirements
- Nothing OS × Liquid Glass WebGPU aesthetic — IMPLEMENTED
- Three Laws (glass reveals, monochrome canvas, typography sacred) — IMPLEMENTED
- Dual mode color system (dark/light first-class) — IMPLEMENTED
- Anti-patterns (no gradients, no shadows outside glass, no mascots) — IMPLEMENTED
- Space Grotesk + Space Mono + Doto fonts — IMPLEMENTED
- Phosphor Regular outline icons — IMPLEMENTED
- Glass tier detection (WebGPU → SVG fallback → flat) — IMPLEMENTED
- PWA with service worker — IMPLEMENTED
- Cross-browser fallbacks — IMPLEMENTED

## Summary
- **Completed:** V2 foundation, deploy, sidebar, cards, canvas engine, bug fixes, menu UI, settings, AI orb, bookmarks, command palette, theme system
- **In Progress:** Audit fixes (5 items from AUDIT_FIXES.md)
- **Not Started:** Onboarding, GitHub backup, mobile gestures, micro-sounds, tests, desktop/mobile wrappers, all commercial features
- **Overall Progress:** ~40% of total roadmap (Phase 1 complete, Phases 2-7 pending)

---

## 2026-11-18 STATUS CORRECTION (overnight cron re-audit — evidence-based)
Several items above were marked NOT DONE but are IMPLEMENTED on the current lines as of this date
(verified by grep/ls on integrate/lg-nightly-20261108 and pushed branches):
- [x] 4. Backgrounds & themes — canvas textures IMPLEMENTED (themeConfig.js:165-177: dot-grid,
      linen, graph-paper with dark-mode-aware colors; SettingsPanel.jsx:564 selector; persists).
- [x] 5. Micro-sounds — IMPLEMENTED (src/utils/microSounds.js; 6 playSound call-sites in useStore).
- [x] 1. Onboarding demo canvas — IMPLEMENTED (App.jsx:122 seeds demo canvas for first-run users
      when canvas empty && !hasSeenOnboarding; plus the 20261115 first-run Scenes tour, pushed).
- [x] 6. Tests — IMPLEMENTED (Vitest: 244 tests green on main line; 390 on analytics branch).
- [x] 11. Version history / timeline — IMPLEMENTED end-to-end + visual diff (commit 72bbe962,
      VersionStore + visual rewind UI; in integration chain, on origin).
- [x] 12. Browser extension — scaffolded (MV3 extension/ dir on develop, commit dca5396b Phase 7).
- [x] 13. Plugin system — PluginHost/PluginRegistry present (develop).
STILL OPEN (unchanged): 2. GitHub auto-backup OAuth; 3. touch/gesture parity sweep;
8. design-token live preview; 9. cloud sync Supabase pull path; 10. Yjs collab (needs dep);
14. monetisation. Owner decisions unchanged: accent contrast, deploy-workflow.

## 2026-12-11 STATUS UPDATE (overnight cron - 4 branches built, reviewed, green)

- Item 3 touch/gesture parity sweep is now genuinely WIRED and REVIEWED on
  `nightly/20261208-touchgesture` (39 files / 523 tests, build EXIT 0) — not
  just present on disk. Three commits took it from dead code to working: the
  review gate caught the dead dispatch (`GestureRecognizer._emit` did not tag
  the payload with the event name, so the hook's `switch (payload.type)` never
  matched), the per-event slop bug (threshold measured per event, so slow
  drags never emitted `pan`), and the unreachable-pan bug (box-select claimed
  empty-canvas drags first). Pan now wins once recognised and is gated to
  touch/pen pointers, so desktop mouse drag-to-select still works.
- A Mobile Sidekick surface now exists on `nightly/20261208-sidekick`
  (38 files / 510 tests, build EXIT 0): FAB + bottom-sheet companion panel
  (`src/ui/SidekickPanel.jsx`) covering item 8-style polish (toolbar tooltips,
  companion panel instead of an empty state), wiring real store actions
  (Add note / Add audio memo / Export).
- Two new scene capabilities shipped as reviewable branches: the
  React + Tailwind + Framer Motion export format
  (`nightly/20261211-export-tailwind`, 37 files / 508 tests) and
  custom-domain-ready absolute preview links with `VITE_SITE_URL`
  (`nightly/20261211-preview-links`, 37 files / 509 tests; Phase 5 deployment
  polish).
- STILL OPEN and unchanged: GitHub auto-backup OAuth (item 2), design-token
  live preview (item 8 — verify separately), cloud sync Supabase pull path
  (item 9), Yjs collab (item 10, needs dep), browser extension (item 12,
  scaffolding only), plugin system (item 13, host/registry only), monetisation
  (item 14, not live). Owner decisions unchanged: accent contrast,
  deploy-workflow.
- Tauri / Capacitor builds remain toolchain-gated (Rust, `@capacitor`
  packages); Phase 6 launch readiness (SEO, marketing, pricing, community,
  error/loading/empty states) is untouched; advanced SVG tools (path editor,
  boolean ops, gradient mesh) and canvas grouping/alignment are not
  implemented.

## 2026-12-16 STATUS UPDATE — branch `nightly/20261216-audit-finish`

Final candidate (dirty diff; preserved dirty work from
`integrate/lg-nightly-20261108`). Evidence:
`NODE_OPTIONS=--max-old-space-size=3072 pnpm build` EXIT 0 (13.76s) ·
`pnpm test` 28 files / 309 tests EXIT 0.

Shipped fixes:
- [x] Minimap mount
- [x] Explicit theme switch fix
- [x] Markdown exporter HTML stripping
- [x] Supabase remote schema mapping (object/string jsonb + lossless layout
  fields + safe invalid input) — remote mapping only; see blocker below
- [x] Demo/onboarding settings controls with persistent load/remove
- [x] Mobile selection action sheet content-sized/tappable
- [x] AI self-heal destructive notification cleanup guard
- [x] Legacy duplicate UI file deletions
- [x] Current omniroute/openrouter-only AIModal
- [x] Half-finished Group action removed from this branch rather than shipped

Review: independent delegate_task final gate SAFE TO COMMIT/PUSH. OCR workspace
review timed out but produced 41 findings, critical findings fixed; focused OCR
scan of schemaMapper succeeded with 3 nits, all fixed.

Remaining blockers/gaps (unchanged unless noted):
- [ ] **BLOCKER — Supabase authenticated `user_id`/RLS architectural gap**
  (pre-existing; explicitly NOT closed by this branch)
- [ ] Tauri/Capacitor builds — toolchain-gated (Rust, `@capacitor` packages)
- [ ] Yjs collab (item 10) — needs a new dependency
- [ ] GitHub OAuth auto-backup (item 2) — not implemented
- [ ] Browser extension (item 12) / plugin system (item 13) — scaffolding only
- [ ] Monetisation (item 14) — not live
- [ ] Advanced SVG tools — not implemented
- [ ] Canvas grouping — later complete feature, not part of this branch
- [ ] Phase 6 launch-readiness work — untouched
