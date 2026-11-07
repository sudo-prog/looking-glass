# NIGHTLY SPEC — 2026-11-08 (overnight supervisor)

Branch: `integrate/lg-nightly-20261108` (base `367ce9c2`)
Repo root: `/home/thinkpad/Data/20_Projects/20.05_LOOKING_GLASS/looking-glass`
Baseline (measured by orchestrator): `vite build` EXIT 0 · vitest 14 files / 177 tests pass.

Two workstreams with **disjoint file ownership**. Do not touch the other stream's files.

---

## Shared rules (both workstreams)

- Node 24: `export PATH=/home/thinkpad/.nvm/versions/node/v24.18.0/bin:$PATH`
- Do **NOT** run `pnpm build` / `pnpm install` (the orchestrator runs the single authoritative
  build; concurrent builds race on `dist/`).
- You **MAY** run: `node node_modules/vitest/vitest.mjs run <your test files>`
- Do **NOT** `git add` / `git commit` — the orchestrator commits and pushes.
- Do **NOT** edit any file outside your owner list.
- Style (AGENTS.md): 120-char lines, 2-space indent, single quotes, semicolons,
  PascalCase components, camelCase functions.
- Report the **real** output you observed: files changed, `git diff --stat`, vitest tail.
  Never claim a result you did not see.

---

## Workstream A — Cloud sync: real Supabase pull + push (zero new dependencies)

Gap (DEV_ROADMAP.md Phase 7): "Cloud sync — partial: push path + offline queue + SyncController
exist; Supabase pull/push is still unimplemented scaffolding". Prior review found
`pullChanges()` throws `must be implemented by the integration layer`, `supabaseClient.js` uses a
CommonJS `require()` inside an ESM module, and `startSync()` never resolves.

**Implementation approach is fixed: Supabase PostgREST over `fetch`. Do NOT add
`@supabase/supabase-js`; no `require()`, no new package.**

Owner files (may edit ONLY these):
- `src/lib/sync/supabaseClient.js`
- `src/lib/sync/remoteAdapter.js` **(NEW)**
- `src/lib/sync/syncEngine.js`
- `src/lib/sync/SyncController.js`
- `src/lib/sync/__tests__/syncEngine.test.js` **(NEW)**
- `src/lib/sync/__tests__/remoteAdapter.test.js` **(NEW)**

### A1. `supabaseClient.js`
- ESM-safe: **no `require()`**.
- Keep `initSupabaseClient()` **synchronous** — `src/ui/SettingsPanel.jsx:296` calls it without
  `await` and MUST NOT need editing. It validates `import.meta.env.VITE_SUPABASE_URL` and
  `VITE_SUPABASE_ANON_KEY`, throws a clear `Error` when either is missing, otherwise returns a
  plain client object:
  `{ url, anonKey, rest(path, { method='GET', body, headers, query } = {}) }`
- `rest()` calls `${url}/rest/v1${path}` with headers `apikey: anonKey`,
  `Authorization: Bearer ${anonKey}`, `Content-Type: application/json`, and for
  `POST`/`PATCH` adds `Prefer: resolution=merge-duplicates,return=representation`
  (merge-request headers already supplied by the caller are preserved).
  Non-2xx → `throw new Error('Supabase REST ' + status + ': ' + (await res.text()))`.
- Keep the exported name `resetSupabaseClient()`. Add `isSupabaseConfigured()` → boolean, no throw.

### A2. `remoteAdapter.js` (NEW)
- `export function createRemoteAdapter({ client, tables = { canvases: 'canvases', items: 'items' } })`
  returning `{ fetchRemoteState, pushLocalState }`.
- **Read `src/data/store.js` first** and normalise remote rows to exactly the canvas/item field
  names that file uses (accept both snake_case and camelCase on the wire).
- `fetchRemoteState()` → `{ canvases, items }` from `client.rest('/<canvases>?select=*')` and
  `client.rest('/<items>?select=*')`; tolerate a non-array payload by returning `[]`.
- `pushLocalState(state)` → bulk upsert `client.rest('/<canvases>', { method: 'POST', body: rows })`
  then items; return `{ pushed: <count> }`. Skip the call entirely when the array is empty.
- Must be fully testable with a fake `client` object — no network in tests.

### A3. `syncEngine.js`
- Constructor gains **optional** `remote` and `now` (default `Date.now`). Everything must keep
  working when `remote` is undefined (existing behaviour preserved).
- `_pullChanges()`: no remote → `{ added: 0, updated: 0, skipped: 0 }`. Otherwise fetch remote
  state and do **last-write-wins per record** on `updatedAt` (accept `updatedAt` or `updated_at`):
  apply a remote record only when its timestamp is **strictly newer** than the local record's;
  never overwrite or delete local-only records. Then call
  `this.applyRemoteState({ canvases: <winners>, items: <winners> })` with only the winners and
  return the stats.
- `pullChanges()` must **not** throw — delegate to `_pullChanges()`.
- `_performSync()`: push → pull; set `lastSync` only after both succeed.
- **FIX THE HANG:** `startSync()` currently `await`s `syncLoop()`, which only exits on
  `stopSync()`, so `SyncController.startSync()` and `SettingsPanel` hang forever. It must set
  `status.syncing = true`, start the loop without awaiting it
  (`this._loopPromise = this.syncLoop().catch(err => { this.status.error = err.message; })`),
  and return immediately.
- `syncLoop()` must exit **promptly** on `stopSync()`: replace the bare
  `new Promise(r => setTimeout(r, 30000))` waits with an abortable sleep that resolves as soon as
  a `this._abort` promise resolves. Keep 30 s interval / 60 s error backoff. Reset the abort flag
  so `startSync()` can be called again after `stopSync()`.
- `getStatus()` must keep returning `{ syncing, lastSync, error, offlineChanges }`
  (`SyncController.getSyncStatus()` and `SettingsPanel` depend on those exact keys); extra keys ok.
- Keep the offline-queue retry loop in `_pushChanges` and keep
  `this.status.offlineChanges = await offlineQueue.getCount()`.
- Keep `import * as store from '../../data/store.js'` and the `store.store.upsertItem(...)` calls.

### A4. `SyncController.js`
- After `clientMod.initSupabaseClient()` succeeds, build the real adapter:
  `const { createRemoteAdapter } = await import('./remoteAdapter.js');`
  `const remote = createRemoteAdapter({ client });` and hand it to the engine, so cloud sync is
  **actually wired**, not a placeholder. Extend `initSync(opts)` to accept an optional `remote`;
  when `opts.remote` is absent and Supabase env vars are configured, default to the Supabase
  adapter. `SettingsPanel` only passes `getLocalState`/`applyRemoteState` — keep that working.
- Keep every existing export and signature (`getSyncEngine`, `initSync`, `startSync`, `stopSync`,
  `getSyncStatus`).

### A5. Tests (NEW — ≥10 assertions across the two files, must run green, no network)
`syncEngine.test.js`: LWW picks the newer remote record · older remote record ignored · local-only
record preserved · `pushChanges` reaches `remote.pushLocalState` · `_pullChanges` applies only
winners via `applyRemoteState` · **`startSync()` resolves without hanging** (e.g.
`await Promise.race([startSync(), new Promise(r => setTimeout(r, 500))])` must not time out) ·
`stopSync()` halts further cycles · offline-queue drain on success.
`remoteAdapter.test.js`: fake client records calls · `fetchRemoteState` normalises snake_case →
the local camelCase shape · `pushLocalState` issues POST with the merge-duplicates `Prefer` header
· `rest()` non-2xx surfaces as a thrown `Error`.

---

## Workstream B — Version history: real restore + visual rewind/diff

Gap (DEV_ROADMAP.md Phase 7): "Version history / timeline — VersionStore.js + Versions nav entry
exist; visual rewind/diff incomplete". Current `VersionTimeline.jsx:52` ships
`alert('Restore not yet integrated with HistoryManager')` and there is no diff view.

Owner files (may edit ONLY these):
- `src/history/VersionTimeline.jsx`
- `src/history/VersionTimeline.css`
- `src/history/versionDiff.js` **(NEW)**
- `src/history/__tests__/versionDiff.test.js` **(NEW)**
- `src/history/VersionStore.js` (additive only, if genuinely needed)

### B1. Real restore (delete the `alert()`)
- **Read `src/history/HistoryManager.js` and `src/store/useStore.js` first** to learn the real
  apply path and match it — do not invent a parallel mechanism.
- Restore flow: `versionStore.restoreVersion(v.id)` → apply the returned snapshot to the live
  canvas through the same route `HistoryManager` uses → push an undo entry so Ctrl+Z reverts →
  `react-hot-toast` success toast `Restored version from <locale time>`. Failures → error toast.
  No `alert()`, no `confirm()`.

### B2. `versionDiff.js` (NEW, pure functions)
- `export function diffSnapshots(before, after)` →
  `{ added: [ids], removed: [ids], changed: [{ id, fields: [fieldNames] }], unchangedCount }`.
  Match elements by `id`; compare one level deep into `props`/`style` and report changed field
  names. Must not throw on `null`/`undefined`/empty snapshots.
- `export function summariseDiff(diff)` → short human string, e.g. `+2 −1 ~3`.

### B3. `VersionTimeline.jsx`
- Add selection: clicking a version row selects it and the panel shows that version's diff
  against the next-older version — added / removed / changed counts plus the changed element ids,
  rendered with `.version-diff*` classes.
- Add a small "Compare with current" toggle that diffs the selected version against the live
  canvas snapshot.
- Keep the existing list, delete button, loading and empty states working.

### B4. `VersionTimeline.css`
- Styles for `.version-diff`, `.version-diff-added`, `.version-diff-removed`,
  `.version-diff-changed`, using **existing design tokens (CSS vars from `src/styles/tokens.css`)**.
  No hardcoded hex colours, no gradients, no shadows outside glass (project law).
- Rows and buttons ≥44px tap targets (mobile standard).

### B5. Tests — `src/history/__tests__/versionDiff.test.js` (NEW, ≥10 cases)
added / removed / changed / unchanged · empty → populated · identical snapshots →
`changed: []` and correct `unchangedCount` · reorder-only → no change reported · nested
`props` change reports the field name · `null` input does not throw · `summariseDiff` formatting.
