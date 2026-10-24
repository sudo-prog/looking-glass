/**
 * LOOKING GLASS — Offline Queue
 *
 * A browser-safe, last-write-wins-compatible offline change queue.
 * Persists to localStorage under 'lg_sync_offline_queue' when available,
 * degrading gracefully to in-memory storage when localStorage is
 * unavailable (SSR, private mode, quota exceeded).
 *
 * Exported as a singleton named `offlineQueue`.
 */

const STORAGE_KEY = 'lg_sync_offline_queue';

/**
 * Safely read and parse the persisted queue from localStorage.
 * Returns an empty array on any failure.
 *
 * @returns {Array<{id: string, type: string, payload: any}>}
 */
function loadFromStorage() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn('[offlineQueue] Failed to read from localStorage, falling back to memory:', err.message);
    return [];
  }
}

/**
 * Safely persist the queue to localStorage.
 *
 * @param {Array} changes
 */
function saveToStorage(changes) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(changes));
  } catch (err) {
    console.warn('[offlineQueue] Failed to write to localStorage:', err.message);
  }
}

/**
 * Generate a unique-ish id for a queued change.
 *
 * @returns {string}
 */
function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `lg-q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

class OfflineQueue {
  constructor() {
    this._changes = [];
    this._loaded = false;
  }

  /**
   * Lazily hydrate the in-memory cache from localStorage on first access.
   */
  _ensureLoaded() {
    if (this._loaded) return;
    this._loaded = true;
    this._changes = loadFromStorage();
  }

  /**
   * Enqueue a pending change for later processing.
   * Accepts either a pre-formed mutation object ({ id, type, payload })
   * or a bare change ({ type, payload }) in which case an id is generated.
   *
   * @param {Object} change
   * @returns {Object} the enqueued change (with id)
   */
  enqueue(change) {
    this._ensureLoaded();
    const entry = change.id ? { ...change } : { ...change, id: generateId() };
    this._changes.push(entry);
    saveToStorage(this._changes);
    return entry;
  }

  /**
   * Return all queued changes without removing them.
   *
   * @returns {Promise<Array>}
   */
  async getAll() {
    this._ensureLoaded();
    return this._changes.slice();
  }

  /**
   * Remove a single change from the queue by id.
   *
   * @param {string} id
   * @returns {Promise<boolean>} true if something was removed
   */
  async remove(id) {
    this._ensureLoaded();
    const before = this._changes.length;
    this._changes = this._changes.filter((c) => c.id !== id);
    if (this._changes.length !== before) {
      saveToStorage(this._changes);
      return true;
    }
    return false;
  }

  /**
   * Remove and return the next change from the front of the queue.
   *
   * @returns {Promise<Object|undefined>}
   */
  async dequeue() {
    this._ensureLoaded();
    const next = this._changes.shift();
    if (next) {
      saveToStorage(this._changes);
    }
    return next;
  }

  /**
   * Flush all changes, returning them and clearing the queue.
   *
   * @returns {Promise<Array>}
   */
  async flush() {
    this._ensureLoaded();
    const changes = this._changes.slice();
    this._changes = [];
    saveToStorage(this._changes);
    return changes;
  }

  /**
   * Number of changes currently queued.
   *
   * @returns {Promise<number>}
   */
  async getCount() {
    this._ensureLoaded();
    return this._changes.length;
  }

  /**
   * Current count of queued changes (synchronous convenience).
   *
   * @returns {number}
   */
  pending() {
    this._ensureLoaded();
    return this._changes.length;
  }

  /**
   * Alias for pending() — returns the count of queued changes.
   *
   * @returns {number}
   */
  size() {
    return this.pending();
  }

  /**
   * Clear all queued changes.
   *
   * @returns {Promise<void>}
   */
  async clear() {
    this._ensureLoaded();
    this._changes = [];
    saveToStorage(this._changes);
  }
}

const offlineQueue = new OfflineQueue();

export { offlineQueue };
export default offlineQueue;
