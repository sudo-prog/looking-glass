/**
 * LOOKING GLASS — Scene feedback storage
 *
 * Small pure helper for the in-app testing feedback panel. Feedback is stored
 * locally only. Every storage access is guarded because localStorage access
 * itself can throw (opaque origin, sandboxed iframe, blocked storage).
 */

export const FEEDBACK_KEY = 'lg_scene_feedback';
const MAX_NOTE_LENGTH = 280;

/**
 * Resolve a storage object without letting a throwing getter escape.
 *
 * @param {Storage|undefined} storage
 * @returns {Storage|null}
 */
function resolveStorage(storage) {
  try {
    if (storage) return storage;
    const fallback = globalThis.localStorage;
    return fallback || null;
  } catch {
    return null;
  }
}

/**
 * Validate a stored feedback entry.
 *
 * @param {*} entry
 * @returns {boolean}
 */
function isValidEntry(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false;
  if (typeof entry.sceneId !== 'string' || entry.sceneId === '') return false;
  if (!Number.isInteger(entry.rating) || entry.rating < 1 || entry.rating > 5) return false;
  return typeof entry.ts === 'number' && Number.isFinite(entry.ts);
}

/**
 * Persist one feedback entry. Never throws.
 *
 * @param {string} sceneId
 * @param {number} rating Integer 1-5.
 * @param {string} [note]
 * @param {Storage} [storage] Injectable storage (defaults to localStorage).
 * @returns {{ ok: boolean, error: string|null }}
 */
export function saveSceneFeedback(sceneId, rating, note, storage) {
  try {
    const target = resolveStorage(storage);
    if (!target) return { ok: false, error: 'Storage unavailable' };
    if (typeof sceneId !== 'string' || sceneId === '') {
      return { ok: false, error: 'A scene id is required' };
    }

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return { ok: false, error: 'Rating must be an integer from 1 to 5' };
    }

    const cleanNote = typeof note === 'string' ? note.trim().slice(0, MAX_NOTE_LENGTH) : '';
    const entry = { sceneId, rating: numericRating, note: cleanNote, ts: Date.now() };
    const existing = listSceneFeedback(target);
    target.setItem(FEEDBACK_KEY, JSON.stringify([entry, ...existing]));
    return { ok: true, error: null };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Could not save feedback' };
  }
}

/**
 * List stored feedback, newest first. Never throws.
 *
 * @param {Storage} [storage]
 * @returns {Array<{sceneId: string, rating: number, note: string, ts: number}>}
 */
export function listSceneFeedback(storage) {
  try {
    const target = resolveStorage(storage);
    if (!target) return [];
    const raw = target.getItem(FEEDBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidEntry).sort((a, b) => b.ts - a.ts);
  } catch {
    return [];
  }
}

/**
 * Remove all stored feedback. Never throws.
 *
 * @param {Storage} [storage]
 * @returns {void}
 */
export function clearSceneFeedback(storage) {
  try {
    const target = resolveStorage(storage);
    if (!target) return;
    target.removeItem(FEEDBACK_KEY);
  } catch {
    /* storage is unavailable; nothing to clear */
  }
}
