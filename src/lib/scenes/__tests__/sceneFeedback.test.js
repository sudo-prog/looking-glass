/**
 * Tests for src/lib/scenes/sceneFeedback.js.
 */

import { describe, it, expect } from 'vitest';
import {
  FEEDBACK_KEY,
  saveSceneFeedback,
  listSceneFeedback,
  clearSceneFeedback,
} from '../sceneFeedback.js';

function makeStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

describe('sceneFeedback', () => {
  it('saves a valid rating and lists it newest first', () => {
    const storage = makeStorage();
    expect(saveSceneFeedback('scene_a', 4, 'nice', storage).ok).toBe(true);
    expect(saveSceneFeedback('scene_b', 5, '', storage).ok).toBe(true);

    const list = listSceneFeedback(storage);
    expect(list).toHaveLength(2);
    expect(list[0].sceneId).toBe('scene_b');
    expect(list[1].sceneId).toBe('scene_a');
  });

  it('rejects ratings outside 1-5 and non-integers', () => {
    const storage = makeStorage();
    expect(saveSceneFeedback('scene_a', 0, '', storage).ok).toBe(false);
    expect(saveSceneFeedback('scene_a', 6, '', storage).ok).toBe(false);
    expect(saveSceneFeedback('scene_a', 3.5, '', storage).ok).toBe(false);
  });

  it('rejects a missing scene id', () => {
    const storage = makeStorage();
    const result = saveSceneFeedback('', 3, '', storage);
    expect(result.ok).toBe(false);
    expect(typeof result.error).toBe('string');
  });

  it('trims the note and caps it at 280 characters', () => {
    const storage = makeStorage();
    const longNote = '  ' + 'x'.repeat(400) + '  ';
    saveSceneFeedback('scene_a', 3, longNote, storage);
    const [entry] = listSceneFeedback(storage);
    expect(entry.note).toHaveLength(280);
  });

  it('returns an empty list for corrupt storage contents', () => {
    const storage = makeStorage();
    storage.setItem(FEEDBACK_KEY, 'not-json');
    expect(listSceneFeedback(storage)).toEqual([]);
  });

  it('clears all feedback', () => {
    const storage = makeStorage();
    saveSceneFeedback('scene_a', 3, '', storage);
    clearSceneFeedback(storage);
    expect(listSceneFeedback(storage)).toEqual([]);
  });

  it('never throws when storage itself throws', () => {
    const badStorage = {
      getItem() { throw new Error('blocked'); },
      setItem() { throw new Error('blocked'); },
      removeItem() { throw new Error('blocked'); },
    };
    const saved = saveSceneFeedback('scene_a', 3, '', badStorage);
    expect(saved.ok).toBe(false);
    expect(listSceneFeedback(badStorage)).toEqual([]);
    expect(() => clearSceneFeedback(badStorage)).not.toThrow();
  });
});
