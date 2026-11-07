/**
 * LOOKING GLASS — Version autosave
 *
 * Captures a snapshot of the current canvas on a debounced interval so the
 * version timeline actually has history to show. Identical snapshots are
 * deduplicated and old versions are pruned so IndexedDB stays bounded.
 */

const DEFAULT_INTERVAL_MS = 30000;
const DEFAULT_MAX_VERSIONS = 30;

/**
 * Stable string key for a snapshot (used to detect "nothing changed").
 * @param {*} snapshot
 * @returns {string}
 */
export function snapshotKey(snapshot) {
  try {
    return JSON.stringify(snapshot === undefined ? null : snapshot);
  } catch {
    return `unserialisable-${Date.now()}`;
  }
}

/**
 * Create a deduplicating autosave controller.
 *
 * @param {Object} opts
 * @param {string} opts.canvasId
 * @param {() => any} opts.getSnapshot - returns the payload to save, or null/undefined to skip
 * @param {(canvasId: string, snapshot: any) => Promise<any>} opts.save
 * @param {?(() => Promise<any>)} [opts.prune]
 * @param {number} [opts.intervalMs]
 * @param {number} [opts.maxVersions]
 * @returns {Object}
 */
export function createAutosave({
  canvasId,
  getSnapshot,
  save,
  prune = null,
  intervalMs = DEFAULT_INTERVAL_MS,
  maxVersions = DEFAULT_MAX_VERSIONS,
} = {}) {
  if (!canvasId) throw new Error('createAutosave requires a canvasId');
  if (typeof getSnapshot !== 'function' || typeof save !== 'function') {
    throw new Error('createAutosave requires getSnapshot and save functions');
  }

  let timer = null;
  let lastKey = null;
  let disposed = false;
  let savedCount = 0;

  /**
   * Capture and persist a snapshot unless it is skipped or unchanged.
   * @returns {Promise<boolean>} true when a version was written
   */
  async function capture() {
    if (disposed) return false;
    const snapshot = getSnapshot();
    if (snapshot === null || snapshot === undefined) return false;

    const key = snapshotKey(snapshot);
    if (key === lastKey) return false;
    lastKey = key;

    await save(canvasId, snapshot);
    savedCount += 1;
    if (prune) await prune();
    return true;
  }

  return {
    capture,

    /** Capture immediately, then keep capturing every intervalMs. */
    start() {
      if (timer || disposed) return;
      capture().catch((err) => console.warn('[versionAutosave] initial capture failed:', err.message));
      timer = setInterval(() => {
        capture().catch((err) => console.warn('[versionAutosave] capture failed:', err.message));
      }, intervalMs);
    },

    /** Stop the interval (idempotent). */
    stop() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    },

    /** Stop and permanently disable the controller. */
    dispose() {
      disposed = true;
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    },

    isRunning() {
      return timer !== null;
    },

    /** Number of versions actually written. */
    get savedCount() {
      return savedCount;
    },

    /** Max versions kept by the caller-supplied prune(). */
    get maxVersions() {
      return maxVersions;
    },
  };
}

export default createAutosave;
