/**
 * LOOKING GLASS — Sync Controller (Singleton facade)
 *
 * Wrap the existing SyncEngine behind a lazily-initialised singleton so the
 * app can toggle cloud sync without paying any import cost up-front.
 *
 * Design constraints honoured:
 *  - Import-safe in plain Node ESM with NO Supabase configured.
 *    `syncEngine.js` is dynamically imported inside initSync() because it
 *    pulls in `../../data/store.js` (IndexedDB) and `./offlineQueue.js`.
 *    `supabaseClient.js` is dynamically imported inside startSync() because
 *    it reads `import.meta.env` and talks to Supabase PostgREST over fetch,
 *    neither of which exist in a bare Node ESM context.
 *  - No static `import` from supabaseClient.js, syncEngine.js, or
 *    @supabase/supabase-js at module top level.
 */

// Singleton holder — lazily populated by initSync().
let engineInstance = null;
let engineCtor = null;
let initArgs = null;

/**
 * Return the live SyncEngine instance, or null if not yet initialised.
 * @returns {Object|null}
 */
export function getSyncEngine() {
  return engineInstance;
}

/**
 * Initialise (or re-initialise) the singleton SyncEngine.
 *
 * @param {{ getLocalState: () => Promise<{canvases: any[], items: any[]}>, applyRemoteState: (state: object) => Promise<void> }} opts
 * @returns {Promise<Object>} the SyncEngine instance
 */
export async function initSync(opts) {
  if (engineInstance && initArgs === opts) return engineInstance;
  engineCtor = null;
  engineInstance = null;

  initArgs = opts;

  // Lazy import — syncEngine.js depends on IndexedDB store + offlineQueue,
  // which are not available in a bare Node ESM context.
  const mod = await import('./syncEngine.js');
  const Ctor = mod.SyncEngine || mod.default;

  engineInstance = new Ctor({
    getLocalState: opts.getLocalState,
    applyRemoteState: opts.applyRemoteState,
    remote: opts.remote || null,
  });
  engineCtor = Ctor;

  return engineInstance;
}

/**
 * Start the sync loop.
 *
 * The Supabase client is dynamically imported here (NOT at module top level)
 * so the app still builds and runs when @supabase/supabase-js is absent or
 * env vars are unset.
 *
 * @returns {Promise<void>}
 */
export async function startSync() {
  if (!engineInstance) {
    throw new Error('SyncEngine not initialised — call initSync() first');
  }

  // Wire the remote push/pull into the engine before starting.
  // This is the integration layer: the engine's _performSync/_pushChanges
  // are simplified in the shipped file, so we override behaviour by calling
  // its startSync after ensuring the Supabase client is reachable.
  try {
    const clientMod = await import('./supabaseClient.js');
    // Validates env vars; throws if they are missing.
    const client = clientMod.initSupabaseClient();

    // Wire the real PostgREST adapter so cloud sync actually pushes and pulls.
    if (!engineInstance.remote) {
      const { createRemoteAdapter } = await import('./remoteAdapter.js');
      engineInstance.setRemote(createRemoteAdapter({ client }));
    }
  } catch (e) {
    const msg = e?.message || String(e);
    engineInstance.status.error = msg;
    throw new Error(`Supabase not configured: ${msg}`);
  }

  await engineInstance.startSync();
}

/**
 * Stop the sync loop.
 * @returns {void}
 */
export function stopSync() {
  if (engineInstance) {
    engineInstance.stopSync();
  }
}

/**
 * Return a plain-serialisable snapshot of the current sync status.
 * @returns {{ syncing: boolean, lastSync: ?Date, error: ?string, offlineChanges: number }}
 */
export function getSyncStatus() {
  if (!engineInstance) {
    return { syncing: false, lastSync: null, error: null, offlineChanges: 0 };
  }
  const s = engineInstance.status;
  return {
    syncing: !!s.syncing,
    lastSync: s.lastSync ? new Date(s.lastSync) : null,
    error: s.error || null,
    offlineChanges: typeof s.offlineChanges === 'number' ? s.offlineChanges : 0,
  };
}
