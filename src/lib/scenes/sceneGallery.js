// src/lib/scenes/sceneGallery.js
//
// Public Scene Gallery — a localStorage-backed store of published scenes.
// Framework-free (no React) so it can be unit-tested in node and reused by
// the UI layer. SSR-safe: when localStorage is unavailable the store degrades
// to an in-memory Map so tests and node still work.
//
// Public API:
//   GALLERY_STORAGE_KEY
//   listGalleryScenes()                       -> array, newest first
//   publishScene(scene, options)               -> { ok, entry } | { ok:false, error }
//   unpublishScene(id)                         -> boolean
//   getGalleryScene(id)                        -> entry | null
//   remixGalleryScene(id, options)             -> validated scene | null
//   isPublished(sceneId)                       -> boolean
//   clearGallery()                             -> void

import { validateScene } from '../sceneSchema.js';

export const GALLERY_STORAGE_KEY = 'lg.gallery.v1';

const MAX_ENTRIES = 100;

// In-memory fallback used only when localStorage is unavailable.
const memory = new Map();

function storageAvailable() {
  return typeof localStorage !== 'undefined';
}

function readEntries() {
  if (storageAvailable()) {
    let raw;
    try {
      raw = localStorage.getItem(GALLERY_STORAGE_KEY);
    } catch (e) {
      // Read failed (e.g. quota / private mode) — fall back to memory.
      return Array.from(memory.values());
    }
    if (raw == null || raw === '') {
      return [];
    }
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        // Shape failure — treat the store as empty and reset it.
        writeEntries([]);
        return [];
      }
      return parsed;
    } catch (e) {
      // Corrupt JSON — treat the store as empty and reset it.
      writeEntries([]);
      return [];
    }
  }
  return Array.from(memory.values());
}

function writeEntries(entries) {
  if (storageAvailable()) {
    try {
      localStorage.setItem(GALLERY_STORAGE_KEY, JSON.stringify(entries));
      return;
    } catch (e) {
      // localStorage threw — fall back to memory for this write.
      memory.clear();
      for (const entry of entries) {
        memory.set(entry.id, entry);
      }
      return;
    }
  }
  memory.clear();
  for (const entry of entries) {
    memory.set(entry.id, entry);
  }
}

function newestFirst(entries) {
  return [...entries].sort(
    (a, b) => (b.publishedAt || 0) - (a.publishedAt || 0),
  );
}

function oldestFirst(entries) {
  return [...entries].sort(
    (a, b) => (a.publishedAt || 0) - (b.publishedAt || 0),
  );
}

export function listGalleryScenes() {
  return newestFirst(readEntries());
}

export function publishScene(scene, options = {}) {
  const validation = validateScene(scene);
  if (!validation.ok) {
    return { ok: false, error: 'Invalid scene' };
  }
  const data = validation.data;
  const now =
    options && typeof options.now === 'number' ? options.now : Date.now();
  const entries = readEntries();
  const existingIndex = entries.findIndex((e) => e.id === data.id);
  let entry;
  if (existingIndex !== -1) {
    // Re-publishing an already published scene id updates in place.
    entry = {
      id: data.id,
      name: data.name,
      description: (options && options.description) || '',
      author: (options && options.author) || 'Anonymous',
      tags: Array.isArray(options && options.tags)
        ? options.tags
        : data.meta.tags || [],
      elementCount: data.elements.length,
      publishedAt: now,
      scene: data,
    };
    entries[existingIndex] = entry;
  } else {
    entry = {
      id: data.id,
      name: data.name,
      description: (options && options.description) || '',
      author: (options && options.author) || 'Anonymous',
      tags: Array.isArray(options && options.tags)
        ? options.tags
        : data.meta.tags || [],
      elementCount: data.elements.length,
      publishedAt: now,
      scene: data,
    };
    entries.push(entry);
    if (entries.length > MAX_ENTRIES) {
      const sorted = oldestFirst(entries);
      sorted.splice(0, entries.length - MAX_ENTRIES);
      entries.length = 0;
      entries.push(...sorted);
    }
  }
  writeEntries(entries);
  return { ok: true, entry };
}

export function unpublishScene(id) {
  const entries = readEntries();
  const index = entries.findIndex((e) => e.id === id);
  if (index === -1) {
    return false;
  }
  entries.splice(index, 1);
  writeEntries(entries);
  return true;
}

export function getGalleryScene(id) {
  return readEntries().find((e) => e.id === id) || null;
}

export function isPublished(sceneId) {
  return readEntries().some((e) => e.id === sceneId);
}

export function remixGalleryScene(id, options = {}) {
  const entry = getGalleryScene(id);
  if (!entry) {
    return null;
  }
  const source = entry.scene;
  const idFactory =
    options && typeof options.idFactory === 'function'
      ? options.idFactory
      : defaultIdFactory;
  const remix = {
    ...structuredClone(source),
    id: idFactory('scene'),
    name: `${source.name} (Remix)`,
    elements: source.elements.map((el) => ({
      ...structuredClone(el),
      id: idFactory('el'),
    })),
    meta: { ...structuredClone(source.meta), updatedAt: Date.now() },
  };
  const result = validateScene(remix);
  if (!result.ok) {
    return null;
  }
  return result.data;
}

export function clearGallery() {
  writeEntries([]);
}

// ── Internal ────────────────────────────────────────────────────────

let _seq = 0;
function defaultIdFactory(prefix) {
  _seq += 1;
  return `${prefix}_${Date.now().toString(36)}_${_seq.toString(36)}`;
}