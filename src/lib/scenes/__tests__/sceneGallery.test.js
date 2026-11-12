// src/lib/scenes/__tests__/sceneGallery.test.js
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  GALLERY_STORAGE_KEY,
  listGalleryScenes,
  publishScene,
  unpublishScene,
  getGalleryScene,
  remixGalleryScene,
  isPublished,
  clearGallery,
} from '../sceneGallery.js';
import { validateScene } from '../../sceneSchema.js';

beforeEach(() => {
  // stub the bare localStorage global for storage-backed code paths
  vi.stubGlobal('localStorage', {
    _store: {},
    getItem(k) { return Object.prototype.hasOwnProperty.call(this._store, k) ? this._store[k] : null; },
    setItem(k, v) { this._store[k] = String(v); },
    removeItem(k) { delete this._store[k]; },
    clear() { this._store = {}; },
    get length() { return Object.keys(this._store).length; },
    key(i) { return Object.keys(this._store)[i] ?? null; },
  });
  clearGallery();
});

const fixture = (overrides = {}) => {
  const scene = {
    id: 'scene_test',
    name: 'Test Scene',
    background: 'transparent',
    elements: [
      { id: 'el_1', kind: 'circle', name: 'Circle', props: {}, animation: { preset: 'none', keyframes: [] } },
    ],
    meta: { createdAt: Date.now(), updatedAt: Date.now(), durationMs: 3000, tags: [] },
    ...overrides,
  };
  return scene;
};

describe('publish + list', () => {
  test('publish then list returns one entry with the right name and elementCount', () => {
    const scene = fixture({ name: 'My Scene', elements: [{ id: 'a', kind: 'circle', name: 'A', props: {}, animation: { preset: 'none', keyframes: [] } }] });
    const res = publishScene(scene);
    expect(res.ok).toBe(true);
    const list = listGalleryScenes();
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe('My Scene');
    expect(list[0].elementCount).toBe(1);
  });

  test('publish rejects an invalid scene with ok false', () => {
    const bad = { name: '' };
    const res = publishScene(bad);
    expect(res.ok).toBe(false);
    expect(typeof res.error).toBe('string');
    expect(listGalleryScenes()).toHaveLength(0);
  });
});

describe('getGalleryScene + unpublish', () => {
  test('getGalleryScene returns the entry and null for a missing id', () => {
    const scene = fixture();
    const res = publishScene(scene);
    const entry = getGalleryScene(res.entry.id);
    expect(entry.name).toBe('Test Scene');
    expect(getGalleryScene('nope')).toBeNull();
  });

  test('unpublish removes it and returns true, then false for a missing id', () => {
    const scene = fixture();
    const res = publishScene(scene);
    expect(unpublishScene(res.entry.id)).toBe(true);
    expect(isPublished(scene.id)).toBe(false);
    expect(unpublishScene('nope')).toBe(false);
  });
});

describe('isPublished + republish', () => {
  test('isPublished reflects state', () => {
    const scene = fixture();
    expect(isPublished(scene.id)).toBe(false);
    publishScene(scene);
    expect(isPublished(scene.id)).toBe(true);
    unpublishScene(scene.id);
    expect(isPublished(scene.id)).toBe(false);
  });

  test('re-publishing the same scene id does not duplicate and updates the entry', () => {
    const scene = fixture({ name: 'V1' });
    publishScene(scene, { author: 'A' });
    const updated = fixture({ name: 'V2' });
    publishScene(updated, { author: 'B' });
    const list = listGalleryScenes();
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe('V2');
    expect(list[0].author).toBe('B');
  });
});

describe('remixGalleryScene', () => {
  test('returns a scene whose id differs, name ends with (Remix), fresh unique element ids, validates ok', () => {
    const scene = fixture({ id: 'orig_scene', name: 'Orig', elements: [
      { id: 'el_a', kind: 'circle', name: 'A', props: {}, animation: { preset: 'none', keyframes: [] } },
      { id: 'el_b', kind: 'rect', name: 'B', props: {}, animation: { preset: 'none', keyframes: [] } },
    ] });
    publishScene(scene);
    const remixed = remixGalleryScene('orig_scene');
    expect(remixed).not.toBeNull();
    expect(remixed.id).not.toBe('orig_scene');
    expect(remixed.name).toBe('Orig (Remix)');
    const ids = remixed.elements.map((el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain('el_a');
    expect(ids).not.toContain('el_b');
    expect(validateScene(remixed).ok).toBe(true);
  });

  test('returns null for a missing id', () => {
    expect(remixGalleryScene('does_not_exist')).toBeNull();
  });

  test('idFactory is honoured for element ids', () => {
    const scene = fixture({ id: 'factory_scene', elements: [{ id: 'x', kind: 'circle', name: 'X', props: {}, animation: { preset: 'none', keyframes: [] } }] });
    publishScene(scene);
    const remixed = remixGalleryScene('factory_scene', { idFactory: (prefix) => `${prefix}_custom` });
    expect(remixed.elements[0].id).toBe('el_custom');
  });
});

describe('storage corruption + cap + clear', () => {
  test('corrupt JSON in the storage key is tolerated', () => {
    localStorage.setItem(GALLERY_STORAGE_KEY, 'not json');
    expect(() => listGalleryScenes()).not.toThrow();
    expect(listGalleryScenes()).toEqual([]);
  });

  test('the 100-entry cap evicts the oldest', () => {
    const now = 1000;
    for (let i = 0; i < 110; i += 1) {
      publishScene(fixture({ id: `s${i}`, name: `Scene ${i}` }), { now: now + i });
    }
    const list = listGalleryScenes();
    expect(list).toHaveLength(100);
    expect(list[0].id).toBe('s109');
    expect(list[99].id).toBe('s10');
  });

  test('clearGallery empties the store', () => {
    publishScene(fixture());
    expect(listGalleryScenes()).toHaveLength(1);
    clearGallery();
    expect(listGalleryScenes()).toEqual([]);
  });
});
