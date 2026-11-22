// LOOKING GLASS — Scenes Tour Store
// Persists whether the Scenes tour has been completed or dismissed.
// Uses localStorage under the key 'lg_scenes_tour_seen'.

const STORAGE_KEY = 'lg_scenes_tour_seen';

/**
 * Checks if the Scenes tour has been seen (completed or dismissed).
 * @returns {boolean} True if tour has been seen, false otherwise.
 */
export function hasSeenScenesTour(storage = globalThis.localStorage) {
  try {
    return storage.getItem(STORAGE_KEY) === 'true';
  } catch (_) {
    return false;
  }
}

export function markScenesTourSeen(storage = globalThis.localStorage) {
  try {
    storage.setItem(STORAGE_KEY, 'true');
  } catch (_) {
    // ignore errors
  }
}

export function resetScenesTour(storage = globalThis.localStorage) {
  try {
    storage.removeItem(STORAGE_KEY);
  } catch (_) {
    // ignore errors
  }
}