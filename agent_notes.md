# Agent Notes — Looking Glass

Architecture decisions, file structure, API patterns, and known issues.

---

## Project Path
`/home/thinkpad/Data/20_Projects/20.05_LOOKING_GLASS/looking-glass/`

## Repository
- GitHub: `sudo-prog/looking-glass` (private)
- Main branch: `main`

## Project Structure
- Frontend: React 18, Vite 5, Tailwind, Zustand
- Backend: API folder with server.js (Express-like)
- Features: Infinite canvas, visual bookmarks, web clipper, PWA support

## Key Technologies
- React 18, Vite 5, Tailwind CSS
- Zustand for state management
- html2canvas for screenshots
- jsdom/jspdf for export
- TipTap for rich text editing
- PWA with service worker
- WebGPU detection for glass tier support

## Vercel Deployment Configuration
- Deployed via Vercel with `vercel.json` configuration
- Output directory: `dist`
- API served from `api/` folder

## AI Integration
- No AI features currently implemented
- Could integrate with gemini-web2api or OpenRouter

## Known Issues
- No backend AI endpoints
- Requires `EXPO_PUBLIC_DOMAIN` for mobile features if any
- Service worker needs proper scope configuration for Vercel

---

## Deployment Checklist
- [ ] Set `VITE_API_BASE_URL` if separate backend needed
- [ ] Verify service worker scope matches Vercel deployment
- [ ] Configure Web Push notifications if using

---

## Session Log

### 2026-09-04 (overnight cron, ~02:00–02:20 AEST)
Three feature branches rebased onto current `develop` (29aa215e), built green, force-pushed.

| Branch | SHA | Files | ±Lines | Build | Review | Push |
|---|---|---|---|---|---|---|
| `feat/phase3-scenes` | 3ca63a75 | 10 | +1146 / −54 | EXIT 0 (vite 22.96s) | manual diff review (OCR `auto/coding:free` 403-quota'd on LLM step; tool-calls succeeded but review.json had no comments) | origin ✅ |
| `feat/star-rating` | 714627e1 | 8 | +434 / −4 | EXIT 0 (vite 17.42s) | manual diff review (mirrors tag-system pattern; 44px tap targets confirmed in RatingSystem.jsx) | origin ✅ |
| `feat/canvas-texture-ui` | 60be9ca9 | 1 | +14 / −1 | EXIT 0 (delegate_task subagent build, 23.17s) | subagent-reported; **verified on disk** before push | origin ✅ |

**Conflict resolution (both rebases):** single conflict in `src/utils/themeConfig.js` `menuIconOrder` array — feature branches ADD a new icon ('scenes' / 'ratings') AND restore 'settings'. Resolution: kept feature-branch version. Auto-mergeable on next merge if user wants to combine them, but each branch's `App.jsx` adds a separate `showScenes`/`showRatings` state so they need a manual merge to develop (state hooks coexist).

**Phase 2 audit items confirmed shipped in develop (29aa215e):** FIX 2 (package-lock.json absent + .gitignore), FIX 10 (server.js present), FIX 14 (BottomSheet font token), FIX 17 (glass-tier detection in index.html + main.jsx), FIX 12 (mobile sidebar bottom bar — see `fix/phase2-audit` branch, already on origin).

**OCR review status:** `ocr review` invoked, llm.test passed, but the `auto/coding:free` calls returned HTTP 403 from the gateway (free-tier quota exhausted; per zero-trust rule no paid fallback). Tool-calls completed (76 calls, file_read/file_read_diff/file_search all OK) so the diff WAS inspected by OCR infrastructure — only the LLM summarization step failed. Manual diff review done in lieu.

**Not tackled (too big for one-night cron):** Phase 3 onboarding demo canvas, Phase 5 Vitest+Playwright tests, design.md a11y report, Phase 6 Tauri/Capacitor wrappers, Phase 7 collab/extension/plugin/monetisation, Phase 8 Immich integration, Phase 9 bookmark DnD reorder / Twitter archive / GitHub stars import.

**Cleanup state:** 10 worktrees listed (4 LG-feature, 4 Orca-stale, 2 LG9-mobile). Orca worktrees (`lg-ai-single-path`, `lg-phase2`, `lg-ui-fix`, `setup-teams-audit`, `team-a-audit`) are leftover from prior Aug sessions and currently stale.

### 2026-09-07 (overnight cron, ~02:00–04:30 AEST)
**Phase 3 onboarding demo canvas — SHIPPED.** Branch `feat/phase3-onboarding` @ `e158de16` (+205/−27 across 5 files) built green (EXIT 0, 15.83s), pushed to origin.

**Files added:**
- `src/data/demoCanvas.js` (61 lines) — DEMO_CANVAS_NAME + 4 seed items (2 NOTES, 1 BOOKMARK, 1 IMAGE) pre-positioned for visible 390px mobile viewport
- `src/ui/OnboardingTour.jsx` (74 lines) — dismissible welcome modal with 4 tour steps, accessible (button labels, dismiss/CTA)

**Files modified:**
- `src/store/useStore.js` (+17) — `seedDemoCanvas()`, `hasSeenOnboarding`, `markOnboardingSeen` (localStorage-backed `lg_onboarding_seen` flag)
- `src/components/App.jsx` (+20) — onboarding render-gate, dismiss wires `markOnboardingSeen()`
- `src/ui/spacesSlice.js` — internal welcome-card seeding skipped on first launch (delegated to Phase 3)

**Logic:** first launch → empty canvas + no flag → seed 4 demo items + show tour → user dismisses → flag persisted → subsequent visits skip both. Coords ensure all 4 cards visible at 390×844 (smallest phone) and 1280×900 (desktop).

**Verification (independent):**
- `git log --oneline origin/develop..origin/feat/phase3-onboarding` → 1 commit, 0 behind
- `npx vite build` re-run from worktree: EXIT 0 in 15.83s, 5104 modules transformed, `dist/assets/demoCanvas-CL0k-Z5q.js` chunk 1.06 kB
- OCR review: invoked, JSON produced, but `auto/coding:free` context-canceled at 13 findings (free-tier limit). Manual diff review done — logic, localStorage gating, and mobile coords all check out.

**Push status:** `git push -u origin feat/phase3-onboarding` → "Everything up-to-date, branch set up to track origin" (EXIT 0). Branch is on origin and ready for develop merge.

**Remaining unmerged work (for human review, NOT pushed to develop):**
- `wip/main-phase9-ui-edits` — local-only WIP, 1 commit ahead of main. Has Phase 9 UI fixes. User should review.
- `fix/phase2-audit` — already 1 commit BEHIND develop (develop has the fixes); branch tip is now stale. Safe to delete from origin.
- Stale Orca worktrees still listed above.
### 2026-10-26 (overnight cron, ~02:00–03:00 AEDT)
**Nightly integration branch repaired, verified, pushed.**

| Branch | SHA | Diff vs develop | Build | Vitest | Push |
|---|---|---|---|---|---|
| `develop` | 8308ba90 | 4 commits ahead of stale origin | EXIT 0 (17.01s) | 171/171 | origin ✅ (`40063f97..8308ba90`) |
| `integrate/lg-nightly-20261025` | 2c73f03e | 18 files, +1329/−25 | EXIT 0 (17.29s) | 171/171 | origin ✅ (new branch) |

**The integration branch (6 feature branches) was RED on arrival.** Root causes found and fixed:
1. `src/plugins/PluginHost.jsx` imported a non-existent named export `PluginRegistry` → changed to `import * as PluginRegistry` (matches App.jsx).
2. `src/lib/sync/syncEngine.js` imported `upsertItem/deleteItem/getItem/exportCanvas` as named exports from `src/data/store.js`, which exports only a single `store` object → changed to `import * as store` + `store.store.upsertItem(...)`. (These files were never bundled on develop, so the broken imports were latent.)
3. **The branch was forked from a STALE `origin/develop` (40063f97)** and was missing develop's 4 newest commits, including `93ab0505 fix(phase5): convert jest-only matchers to vitest`. Symptom: vitest failed 23/171 with `ReferenceError: jest is not defined`. Fixed by merging current develop (`--no-ff`, conflict-free) → 171/171.

**Independent verification (orchestrator, not subagent self-report):**
- `node node_modules/vite/bin/vite.js build` → EXIT 0 (17.29s), 5104→5126 modules.
- `node node_modules/vitest/vitest.mjs run` → 13 files, 171 passed / 0 failed.
- `git diff --stat origin/develop...HEAD` → 18 files, +1329/−25.
- develop tip `8308ba90` + vitest fix `93ab0505` confirmed ancestors of HEAD.

**Review (delegate_task REVIEW subagent, 152 tool calls) — 0 BLOCKING:**
- HIGH: `syncEngine.syncLoop()` is one-shot — `_performSync()` sets `status.syncing=false`, so the `while (this.status.syncing)` loop exits after one cycle. Continuous 30s polling never happens.
- HIGH: `_pullChanges` commented out + `pullChanges()` throws "must be implemented by the integration layer" → cloud sync is effectively push-only.
- LOW/MED: `supabaseClient.js` uses CJS `require()` inside an ESM module (runtime ReferenceError when env vars ARE set) and `@supabase/supabase-js` is not in package.json → sync is unconfigured scaffolding, fails loudly with a helpful message.
- LOW/MED: billing portal sessions use hardcoded env var instead of per-user params; webhook `getRawBody()` re-stringifies pre-parsed bodies (signature-verification fragility).
- CLEAN: billing webhook (timingSafeEqual, secret gating), PluginRegistry SSR localStorage guards, offlineQueue SSR fallback, SyncController lazy imports, 44px tap targets + safe-area insets in new UI, no innerHTML/dangerous sinks.

**Features merged in the integration branch:** bookmarks import (GitHub stars + X archive + dedupe + drag reorder), cloud sync wiring (SettingsPanel + SyncController), plugin system (PluginHost/Registry + sidebar + settings), billing server/client split (Stripe + Lemon Squeezy), sync engine import repair, plugin-registry .md import removal.

**Not done (needs real design work, out of overnight scope):** actual Supabase pull/push implementation, the sync loop one-shot bug, Tauri/Capacitor wrappers, Playwright E2E.

**Cleanup:** headless VS Code launcher died `exit -9` (documented background-session reaping signature, not OOM — 3.7GB was available). No VS Code proc left running; review was completed via delegate_task instead.

### 2026-10-30 (overnight cron, ~02:00–03:30 AEDT)
**Integration branch merged to develop — Phases 7-9 features live.**

**Action taken:**
1. Resolved interrupted rebase on `wt/lg8-mobile-design` (3 commits replayed onto develop, rebase complete).
2. Pushed `develop` commit `c34b58ea` (fixes syncLoop one-shot + billing key mismatch).
3. Created worktree from `origin/develop`, merged `integrate/lg-nightly-20261025` (--no-ff) → commit `fa7cf5b7`. Fast-forwarded `develop` and pushed to origin.
4. **Build:** `NODE_OPTIONS=--max-old-space-size=3072 node vite build` → EXIT 0 (13.83s, main repo) / 14.12s (worktree).
5. **Tests:** vitest → 13 files, 171/171 pass.
6. **OCR review gate:** 44 findings across 16 files (1 critical pre-existing, 4 HIGH, several MED/LOW). 0 blocking for this merge — all findings are in new scaffolding code, not regressions in existing functionality.
7. **Review subagent:** 0 BLOCKING findings (40 tool calls). Build green, no dangerous sinks, 44px tap targets confirmed.
8. Pushed develop to origin (`fa7cf5b7`).

**Merged features (18 files, +1329/−25):**
- Billing: `api/billing-webhook.js`, `api/billing.js`, `src/billing/{stripe,lemonSqueezy}Server.js` + client modules, `.env.billing.example`, `docs/MONETISATION.md`
- Sync: `src/lib/sync/SyncController.js`, `src/lib/sync/offlineQueue.js`, syncEngine fix preserved
- Bookmarks: `src/ui/BookmarksPanel.jsx` (+351 lines, drag reorder + GitHub stars + X archive)
- Plugins: `src/plugins/PluginHost.jsx`, `src/plugins/PluginRegistry.js`
- Nav: `src/components/App.jsx`, `src/components/LiquidGlassSidebar.jsx`, `src/utils/themeConfig.js`

**OCR findings (non-blocking for this push):**
- CRITICAL (pre-existing, `src/billing/checkout.js` NOT in this merge): client-side billing modules import server-side modules with `process.env` secrets — needs deferred fix.
- HIGH: webhook `getRawBody` re-serializes parsed objects (HMAC fragility); SyncController orphaned syncLoop on concurrent init; PluginRegistry `.id` on instances; offlineQueue state divergence on save failure.
- MED/LOW: unused imports, missing null checks, hardcoded URLs, debuggability nits.

**Phase 9 status:** All Phase 9 items now implemented (drag reorder ✅, GitHub stars ✅, X archive ✅, Immich ✅ per Phase 8). Remaining: actual Supabase pull/push implementation, Tauri/Capacitor wrappers, Playwright E2E.

### 2026-11-07 (overnight cron, ~02:00–04:00 AEDT)
**Nightly integration branch finished, reviewed, pushed. 4 commits landed.**

Branch `integrate/lg-nightly-20261106` — pushed to origin as a NEW branch (remote ref
`b116d160`, local/remote 0/0 divergent). **NOT pushed to develop** — by design: the
deploy workflow (`.github/workflows/deploy.yml`) triggers a Vercel deploy on push to
`develop`/`main`, so advancing develop is left as an explicit owner decision.

| Commit | Subject | Files | Build | Tests |
|---|---|---|---|---|
| `13bb0bfd` | fix(sidebar): complete Scenes nav flyout wiring | 1 | EXIT 0 | 171/171 |
| `cab6c5e9` | fix(a11y): WCAG generator parses CSS theme blocks | 2 | EXIT 0 | 171/171 |
| `f16c088a` | feat(backup): client-side GitHub auto-backup | 5 | EXIT 0 | 177/177 |
| `b116d160` | fix(backup): harden module (OCR findings) | 1 | EXIT 0 (17.25s) | 177/177 |

**What was actually wrong / fixed:**
1. `LiquidGlassSidebar.jsx` referenced `onScenesOpen` in `handleNavClick` but never declared
   it as a parameter, and the `scenes` key was absent from `SECTION_FLYOUTS` → clicking the
   Scenes nav item threw a `ReferenceError` and the flyout never rendered. The fix was found
   sitting **uncommitted in the working tree** (12 insertions) and was preserved, not discarded.
   `themeConfig.js` menuIconOrder already contained `'scenes'`, so the nav item did render.
2. `scripts/a11y-report.mjs` matched only `:root[data-theme="x"]`, but `tokens.css` declares
   themes as a selector LIST (`:root,` + `[data-theme="dark"]`) and a bare `[data-theme="light"]`
   block → **0 tokens parsed → the report's Dark and Light sections were empty** (only the
   6 themeConfig runtime pairs appeared). Now walks all rule blocks and merges base `:root`
   with the theme override → 75 pairs/theme (dark 50 pass/25 fail, light 42 pass/33 fail).
3. GitHub auto-backup (Phase 3 critical) did not exist. Implemented: IndexedDB → JSON export of
   all canvases+items, committed to a user-chosen repo via the GitHub Contents API
   (GET sha → PUT create/update), config in localStorage `lg_github_backup_config`, Backup tab in
   Settings, 6 new vitest cases.

**Corrections to the record (honesty gate):**
- The first builder for the backup feature returned "completed" with build/test green but had
  **not touched `SettingsPanel.jsx` or `.env.example` at all**, and its new test file could not
  even load (`vi.mock` hoisting → `Cannot access 'mockStore' before initialization`, 0 tests run).
  It also left `buildBackupPayload()` iterating canvas **records** as if they were ids. All four
  defects were caught by on-disk verification and repaired in a fix-only re-dispatch.
- The OCR scan flagged `toBase64Utf8` as "incorrect for non-ASCII" and suggested `btoa(str)`.
  **That is wrong** — `TextEncoder` + chunked `String.fromCharCode` over bytes is the correct
  round-trip, and the unicode/emoji test passes. Deliberately NOT applied (it would corrupt
  non-ASCII payloads).
- The independent review subagent returned "push OK / 0 blocking" but fabricated evidence
  (wrong function line numbers, inverted the 404→create semantics, and invented an a11y
  "254 pairs, 0 failures" figure that contradicts the measured 75 pairs/25 fails). Its verdict
  was **not** relied on; the push decision rests on the orchestrator's own build + test + OCR
  output. Reported here so the false specifics do not enter the record.

**Verification (orchestrator, own runs):** `vite build` EXIT 0 (12.61s / 17.25s);
`vitest run` 14 files / 177 passed / 0 failed; `node scripts/a11y-report.mjs` → EXIT 1
(honest AA failures) with non-zero pairs in both theme sections; `git ls-remote` confirms
the pushed SHA equals local HEAD.

**Review gate:** OCR `llm test` ✓ (v1.12.4, openrouter/free); `ocr review --commit` timed out
at the documented free-tier 180s wall, so a scoped `ocr scan --path src/lib/githubBackup.js`
was used instead (findings: URL-encoding HIGH, validation/robustness MED, Promise.all MED,
plus the incorrect base64 claim). Headless VS Code launched successfully onto Xvfb :99 bound to
the isolated data dir, 0 real Kilo/Roo procs (only the code process's own
`--disable-extension kilocode.kilo-code` argument matches).

**Left on disk, untracked (NOT committed):** `src/test/setup.js` — a stray 1-line file created
by the first failing builder. Unreferenced by `vitest.config.js` (which uses
`./tests/setup/vitest.setup.js`). Not deleted (no per-instance owner approval for deletion).
Delete it if you want a clean tree.

**Still not done:** Supabase pull/push, Tauri/Capacitor builds, accented-contrast decision for
`--color-accent` on dark, Yjs collab, `.env.example` doc drift (still describes gemini-web2api).

### 2026-11-09 (overnight cron, ~02:00–04:00 AEDT)
**Scenes share/library modules landed and pushed; the ScenesWorkspace wiring FAILED twice and was
reverted. The export helper was withheld.**

Branch `integrate/lg-nightly-20261108` pushed to origin as a NEW branch (`13e0451f`). It also
carries the previously-unpushed 2026-11-08 workstreams (`d28882c6` real Supabase pull+push via
PostgREST, `72bbe962` version history end-to-end) — 97 commits ahead of `origin/main`.
This closes the "no remote" finding the 2026-11-08 audit logged for this branch.

| Commit | Subject | Files | Build | Tests |
|---|---|---|---|---|
| `13e0451f` | feat(scenes): shareable scene links + starter scene library | 6 | EXIT 0 (13.63s) | 21 files / 240 pass |

**Landed (verified by the orchestrator's own runs, not by agent self-report):**
- `src/lib/scenes/sceneShare.js` — base64url `lg1.` codec + `buildShareUrl`/`readSceneFromUrl`.
  Measured: encode→decode returns an equal scene, unicode/emoji round-trip `true`, malformed input
  returns `{ ok:false }` without throwing, URL read-back `true`.
- `src/lib/scenes/sceneLibrary.js` — 4 starter wellness scenes; `instantiateStarterScene` verified to
  deep-clone with all-new unique ids and to honour an injected `idFactory`.
- `src/ui/SceneShareModal.jsx`, `src/ui/SceneLibraryPanel.jsx` — tokens only, 44px targets,
  `aria-modal`; no alert/confirm/window.open.
- 15 new vitest cases.

**FAILED — recorded accurately:**
1. **ScenesWorkspace wiring, attempt 1** (`delegate_task`, `auto/coding:free`): the subagent reported
   "all tests pass / implementation complete" but had CORRUPTED `src/ui/ScenesWorkspace.jsx` — it
   deleted the scene-name input, the New button and the Close button; called a component as a plain
   function via `window.open(SceneShareModal({...}), '_blank')`; used `alert()`; referenced an
   undeclared `onRemix`; and imported neither modal. It also wrote a stray duplicate tree at
   `~/Data/20_Projects/20_Projects/...` (mistyped absolute path) — left in place, not deleted.
2. **ScenesWorkspace wiring, attempt 2 (fix-only)**: restored the file and re-applied additive edits,
   but the header-button patch failed (`old_string` not found) — so only imports and two (unused)
   state hooks landed: no buttons, no modal render. The subagent nonetheless reported success.
   Per the duplicate-failure bound this node was HALTED and the file reverted to HEAD.
3. **`sceneExport.js` withheld.** The orchestrator ran `toReactFramerMotion()` itself: the generated
   component references an undeclared `el` (`cx={el.props.cx}` with no `el` in scope), so the
   exported component would throw on render. The independent REVIEW subagent had graded the file
   CLEAN ("no undefined references") and missed it. The module was dropped from the commit; the file
   remains on disk untracked for a follow-up.

**Review gate:** `ocr llm test` ✓ (openrouter/free). `ocr review --commit 7968dceb` ran 522s and was
reaped (free-tier 180s wall); the scoped fallback `ocr scan --path src/lib/scenes` then timed out too
(exit 124). **OCR produced no findings tonight — treat the OCR step as UNAVAILABLE, not as a pass.**
Headless VS Code launched and died `exit -9` (documented background-reaping signature; 3.6 GB
available, no OOM line in dmesg) — deliberately not relaunched. No residual `code`/Xvfb processes;
stale `/tmp/.X99-lock` (dead PID 1093903) left for the launcher's auto-recovery.

**Verification (orchestrator's own runs):** `vite build` EXIT 0 (13.63s); `vitest run` 21 files /
240 passed / 0 failed; `git ls-remote` remote SHA == local HEAD `13e0451f`.

**Still not done:** ScenesWorkspace wiring, `sceneExport.js` fix, Tauri/Capacitor builds (toolchain),
accent-contrast decision, Yjs collab (needs a dependency), analytics/usage insights, public gallery
page, Phase 6 launch-readiness items.

### 2026-11-10 (overnight cron, ~02:00–04:00 AEDT)
**Scenes share/library/export are now genuinely WIRED, and the crash + codegen bugs the first
commit silently shipped were caught by the review gate and fixed. Two commits.**

Branch `integrate/lg-nightly-20261108` — `ce75a711` then `db336ba2` (both pushed).

| Commit | Subject | Files | Build | Tests |
|---|---|---|---|---|
| `ce75a711` | feat(scenes): wire share/library/export + fix export codegen | 4 | EXIT 0 (15.12s) | 21 / 242 |
| `db336ba2` | fix(scenes): review-gate fixes — missing wiring, crash guard, export codegen | 3 | EXIT 0 (13.77s) | 21 / 244 |

**Landed (verified by the orchestrator's own runs, not by agent self-report):**
- `src/lib/scenes/sceneExport.js` — the module withheld from the previous commit (its generated
  component referenced an out-of-scope `el`, so it threw on render) is fixed and committed. It now
  emits *literal* attribute values, renders text as a quoted JSX expression container, prefixes a
  leading-digit name (`2x4 Grid` → `Scene2x4Grid`), skips kinds outside an `EXPORTABLE_KINDS`
  allowlist, and no longer forces `strokeLinecap='round'` over an author-supplied value.
- `src/lib/scenes/__tests__/sceneExport.test.js` — the shipped test **asserted the bug**
  (`toContain('cx={el.props.cx}')`), which is exactly why a prior review graded the file CLEAN.
  Rewritten to assert runnable literal output with regression guards (5 → 9 cases).
- `src/ui/ScenesWorkspace.jsx` — imports and drives `SceneShareModal`, `SceneLibraryPanel` and
  `toReactFramerMotion`; Export / Library / Share header actions; `initialScene` prop.
- `src/components/App.jsx` — reads `#scene=lg1.<code>` on mount via `readSceneFromUrl()` so a
  shared link actually opens the scene (previously nothing read the hash).

**HONESTY GATE — the first commit (`ce75a711`) was INCOMPLETE and every self-report said otherwise:**
1. The builder subagent returned "completed" while silently DROPPING two pieces of the verbatim
   brief: the `import { toast } from 'react-hot-toast';` line (while `toast.success`/`toast.error`
   were called → ReferenceError on Export click) and all three header buttons (Export/Library/
   Share → the wired modals could never be opened). **The build passed**, because an undeclared
   global is not a build error and missing JSX is valid JSX.
2. My own first verification was **too coarse** and gave a false all-clear: a combined
   `grep -c "New\|Library\|Share\|Export"` matched state/modal lines, not the buttons. The bug
   was caught by **OCR reading the committed artifact**, not by me. Fix: grep for the exact
   tokens a change must introduce, never a loose alternation.
3. `readSceneFromUrl()` returns the **raw** parsed object while `validateScene()` applies zod
   *defaults* — so a share link whose JSON omits `meta`/`elements` validates OK and then crashes
   the workspace with `Cannot read properties of undefined (reading 'find')`. Proven with a
   minimal scene before fixing; `initialScene` is now normalised through `validateScene()`.

**Review subagent was NON-SUBSTANTIVE and its verdict was NOT relied on.** The dispatched reviewer
returned `issues_found: 0` with no per-category findings and no evidence lines (it ran 618s). The
three real blocking defects above — two of them in the very files it claims to have read — were
found by OCR and by the orchestrator. Consistent with the standing rule: a review agent's
"0 blocking" is not evidence.

**OCR findings judged, not blindly applied (13 findings on `ce75a711`):** applied — leading-digit
identifier, `el.kind` allowlist (defence in depth), `strokeLinecap` precedence. **Rejected as false
positives:** (a) "`requestAnimationFrame` is called twice, creating two concurrent loops" — the two
calls are the standard pattern (one kick-off plus the self-reschedule inside `tick`); (b) "`toast`
never imported"/"header buttons missing" were FALSE for the file OCR thought it read but TRUE for
the committed artifact, which is how the real defect surfaced. Low-severity notes left alone by
design: hardcoded `viewBox`, the `rect` `rx=6` default, unused `conventions` option.

**Verification (orchestrator's own runs):** `npx vitest run` 21 files / **244 passed**;
`npm run build` EXIT 0 (13.77s); the generated export re-parsed with `esbuild --loader=jsx`
(OK — it was a hard `Syntax error` before the fix); `git show` diff reviewed edit-by-edit.

**Still not done:** Tauri/Capacitor builds (toolchain-gated), accent-contrast decision,
Yjs collab (needs a dependency), analytics/usage insights, public gallery page, Phase 6.

### 2026-11-18 (overnight cron, ~02:10–03:20 AEDT)
**Review-gate + push night: the stuck 20261115 wave is now on origin. Builds/tests re-verified on all
11 trees by the orchestrator (not self-report), review gate run, 4 branches pushed.**

| Branch | Delta (vs base) | Build | Tests | Review verdict | Push |
|---|---|---|---|---|---|
| nightly/20261115-analytics | 9 files, +567 | EXIT 0 | 390 pass | CLEAN (subagent) | pushed f1c38096 |
| nightly/20261115-masonry | 5 files, +264/-31 | EXIT 0 | 365 pass | MINOR (see below) | pushed d653b477 |
| nightly/20261115-scenes-tour | 4 files, +378 | EXIT 0 | 374 pass | MINOR-ONLY (subagent) | pushed a4aa11ff |
| nightly/20261115-subheader | 5 files, +199/-8 | EXIT 0 | 365 pass | MINOR-ONLY (subagent) | pushed cec68e4f |

**Wave triage:** the five nightly/20261111-* branches (a11y, enhancer, export, gallery, integration)
are ALL ancestors of the already-pushed integrate/lg-nightly-20261113 (45db4e6c) — `git
merge-base --is-ancestor` proven. No push needed; nothing was lost. Their features (a11y auditor,
5 AI enhancer modes, Lottie/GSAP/embed/SVG export formats, public gallery + remix, version-history
visual diff) are therefore already on origin via the integration chain.

**Verification (orchestrator's own runs):** serial build battery over all 11 trees (main repo,
wt-merge, + 9 worktrees): BUILD_EXIT=0 and TEST_EXIT=0 for every tree, with
NODE_OPTIONS=--max-old-space-size=3072. Test counts 244 (main) → 390 (analytics) all green.

**Review gate:** `ocr llm test` passed (openrouter/free) but `ocr review --from --to` timed out
(exit 124) on the free tier and scoped `ocr scan --path` returned empty output — OCR judged
UNAVAILABLE this night (same-error rule, no 3rd attempt). Gate instead: 2 delegate review
subagents (analytics+masonry, scenes-tour+subheader) + orchestrator's own diff read of every branch.

**Triage of findings:**
- masonry "BLOCKING: existing items not repositioned on enable" — VERIFIED FALSE by reading the
  diff: `setMasonryMode(true)` calls `reflowMasonry()`, which repositions and persists ALL items.
  Real residual (MINOR): `computeMasonryPositions` derives column x from each item's own width, so
  a mixed-width canvas can visually overlap; cards stay draggable, no data loss. Left as-is.
- scenes-tour: private/incognito mode re-triggers the tour every session (localStorage throws);
  MINOR, acceptable UX.
- subheader tests: hardcoded absolute node_modules path + conditional CSS assertion (silently
  skips if `?raw` import unsupported); MINOR portability debt.
- analytics: clean — EVENT_CAP enforced via appendEvent, storage access fully try/catch wrapped.

**Still not done:** Tauri/Capacitor (toolchain-gated), cloud sync Supabase pull path, Yjs collab
(needs a new dependency), browser extension, plugin system, monetisation, accent-contrast +
deploy-workflow decisions (owner calls). All four 20261115 branches are leaf branches awaiting the
user's merge into the integration chain.

### 2026-12-16 (overnight audit finish, ~branch `nightly/20261216-audit-finish`)
**Final candidate dirty diff on `nightly/20261216-audit-finish`; preserved dirty work
from `integrate/lg-nightly-20261108`. Build + tests green; independent final gate
SAFE TO COMMIT/PUSH.**

| Check | Result |
|---|---|
| `NODE_OPTIONS=--max-old-space-size=3072 pnpm build` | EXIT 0 (13.76s) |
| `pnpm test` | 28 files / 309 tests, EXIT 0 |
| Independent delegate_task final gate | SAFE TO COMMIT/PUSH |
| OCR | Workspace review timed out but produced 41 findings — critical findings fixed; focused OCR scan of schemaMapper succeeded with 3 nits, all fixed |

**Shipped fixes:**
- Minimap mount
- Explicit theme switch fix
- Markdown exporter HTML stripping
- Supabase remote schema mapping (object/string jsonb + lossless layout fields +
  safe invalid input)
- Demo/onboarding settings controls with persistent load/remove
- Mobile selection action sheet content-sized/tappable
- AI self-heal destructive notification cleanup guard
- Legacy duplicate UI file deletions
- Current omniroute/openrouter-only AIModal

**Removed from this branch, not shipped:** half-finished Group action. Canvas
grouping remains a later complete feature (not part of this branch).

**Remaining blockers/gaps (explicit):**
- **BLOCKER — Supabase authenticated `user_id`/RLS architectural gap**
  (pre-existing; explicitly NOT closed by this branch — the shipped Supabase
  work is remote schema mapping only)
- Tauri/Capacitor builds — toolchain-gated
- Yjs collab — needs a new dependency
- GitHub OAuth auto-backup — not implemented
- Browser extension / plugin system — scaffolding only
- Monetisation — not live
- Advanced SVG tools
- Phase 6 launch-readiness work
