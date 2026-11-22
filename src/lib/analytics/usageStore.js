import { EVENT_CAP, appendEvent } from './usageInsights.js';

export const USAGE_KEY = 'lg_usage_events';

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

function safeSetItem(storage, key, value) {
  try {
    if (!storage) return;
    storage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function loadEvents(storage = globalThis.localStorage) {
  const raw = safeGetItem(storage, USAGE_KEY);
  if (raw === null) return [];
  return safeParseJSON(storage, USAGE_KEY);
}

export function saveEvents(events, storage = globalThis.localStorage) {
  if (!storage) return;
  let arr = events instanceof Array ? [...events] : [];
  while (arr.length > EVENT_CAP) arr.shift();
  safeSetItem(storage, USAGE_KEY, arr);
}

export function recordEvent(event, storage = globalThis.localStorage) {
  if (!event) return;
  const events = loadEvents(storage);
  const appended = appendEvent(events, event, EVENT_CAP);
  safeSetItem(storage, USAGE_KEY, appended);
}

export function clearEvents(storage = globalThis.localStorage) {
  if (!storage) return;
  safeSetItem(storage, USAGE_KEY, []);
}