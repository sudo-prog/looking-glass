import { EVENT_CAP, appendEvent } from './usageInsights.js';

export const USAGE_KEY = 'lg_usage_events';

// Per-storage in-memory write cache. recordEvent is called on high-frequency
// UI paths (style sliders), so re-reading and re-parsing the whole capped array
// on every call is both janky and lossy across tabs. The cache holds the last
// array we wrote/read for a given storage object.
const writeCache = new WeakMap();

function cacheGet(storage) {
  try {
    return writeCache.get(storage);
  } catch {
    return undefined;
  }
}

function cacheSet(storage, events) {
  try {
    writeCache.set(storage, events);
  } catch {
    /* storage is not a valid WeakMap key; skip caching */
  }
}

// Resolve the default storage lazily. Accessing globalThis.localStorage can
// throw a SecurityError (opaque origin / sandboxed / blocked storage) BEFORE
// any internal try/catch runs, so it must never be a default parameter.
function resolveStorage(storage) {
  try {
    if (storage) return storage;
    const fallback = globalThis.localStorage;
    return fallback || null;
  } catch {
    return null;
  }
}

function safeGetItem(storage, key) {
  try {
    if (!storage) return null;
    const item = storage.getItem(key);
    return item === null ? null : item;
  } catch {
    return null;
  }
}

function safeParseJSON(storage, key) {
  const raw = safeGetItem(storage, key);
  if (raw === null) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// An entry "looks like" a real event when it has a numeric timestamp and a
// string kind. Everything else is storage garbage and is dropped on read.
function looksLikeEvent(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false;
  return typeof entry.ts === 'number' && Number.isFinite(entry.ts) && typeof entry.kind === 'string';
}

function sanitizeEvents(events) {
  if (!Array.isArray(events)) return [];
  const cleaned = [];
  for (const entry of events) {
    if (looksLikeEvent(entry)) cleaned.push(entry);
  }
  return cleaned;
}

function safeSetItem(storage, key, value) {
  try {
    if (!storage) return;
    storage.setItem(key, JSON.stringify(value));
  } catch {}
}

function readStoredEvents(storage) {
  return sanitizeEvents(safeParseJSON(storage, USAGE_KEY));
}

export function loadEvents(storage) {
  const resolved = resolveStorage(storage);
  if (!resolved) return [];
  const events = readStoredEvents(resolved);
  cacheSet(resolved, events);
  return events;
}

export function saveEvents(events, storage) {
  const resolved = resolveStorage(storage);
  if (!resolved) return;
  const arr = Array.isArray(events) ? events.slice() : [];
  while (arr.length > EVENT_CAP) arr.shift();
  cacheSet(resolved, arr);
  safeSetItem(resolved, USAGE_KEY, arr);
}

export function recordEvent(event, storage) {
  const resolved = resolveStorage(storage);
  if (!resolved || !event) return;
  let events = cacheGet(resolved);
  if (!events) {
    events = readStoredEvents(resolved);
  }
  const appended = appendEvent(events, event, EVENT_CAP);
  cacheSet(resolved, appended);
  safeSetItem(resolved, USAGE_KEY, appended);
}

export function clearEvents(storage) {
  const resolved = resolveStorage(storage);
  if (!resolved) return;
  cacheSet(resolved, []);
  safeSetItem(resolved, USAGE_KEY, []);
}
