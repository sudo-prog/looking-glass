# WIRING SPEC — rebuild/integrate-20261018

**Worktree:** `/home/thinkpad/Data/20_Projects/20.05_LOOKING_GLASS/looking-glass/.worktrees/t_integrate`
**Branch:** `rebuild/integrate-20261018` (merge of rebuild/team-a..j into develop baseline)

## Problem being fixed

The Phase 3–9 rebuild teams wrote ~96 new modules, and `pnpm build` is GREEN (exit 0, 5106 modules).
BUT most modules are **dead code** — nothing imports them, so the features do not exist at runtime.
This spec wires the highest-value orphan modules into the live app.

Verified orphaned (present on disk, zero importers outside their own folder):
`ImmichPanel`, `VersionTimeline`/`VersionStore`, `TokenPreviewPanel`, `PluginHost`,
`useTouchGestures`, `syncEngine`, `supabaseClient`, `DemoCanvasTour`, `xArchiveParser`,
`githubStarsImport`, `entitlements`, `YjsProvider`, `immichSlice`.

Already correctly wired (do NOT touch): `microSounds` (useStore + Canvas + SettingsPanel),
`OnboardingTour` + `demoCanvas` (App.jsx), `canvasTexture` (SettingsPanel + themeConfig).

## Hard rules

1. **Touch ONLY the files listed in your brief.** Other agents own the others. A file you do not
   own will be reverted at merge time.
2. **Do NOT run `pnpm build` / `vite build`.** Two agents building at once race on `dist/`.
   The orchestrator runs ONE build after all agents stop.
3. **Do NOT run `git add` / `git commit` / `git push`.** The orchestrator commits.
4. Syntax-check your own edits only:
   `node_modules/.bin/esbuild --loader:.jsx=jsx <file> --outfile=/dev/null`
5. **Mobile standard (non-negotiable):** tap targets ≥ 44×44 px via `min-height`/`min-width`,
   honour `env(safe-area-inset-bottom)`, no horizontal overflow.
6. **Style:** 2-space indent, single quotes, semicolons, 120-char lines max, PascalCase components,
   camelCase functions. Inline styles are the existing house style in these files — match it.
7. Report `git diff --stat` + the exact esbuild command output as your evidence. Do not claim
   success without it.

## Design tokens (do not invent new ones)

`--font-display`, `--font-body`, `--font-ui`, `--text-primary`, `--text-secondary`,
`--text-disabled`, `--color-border`, `--color-accent`, `--glass-tint-dark`.
Canonical source: `src/styles/tokens.css`.
