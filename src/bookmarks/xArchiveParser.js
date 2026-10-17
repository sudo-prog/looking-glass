// src/bookmarks/xArchiveParser.js
// Pure parser for X/Twitter archive bookmarks. No I/O, no DOM, no network.
//
// Accepts EITHER real-world shape:
//   1. bookmarks.js  — `window.YTD.bookmarks.part0 = [ ... ];`
//      Field names here are camelCase: id / tweetText / createdAt /
//      user.screenName / user.name / entities.urls[].expandedUrl /
//      entities.media[].media_url_https (legacy exports use photos[].url).
//   2. bookmarks.json — a plain array, which may instead use the *API*
//      snake_case names: id_str / full_text / created_at / user.screen_name /
//      entities.urls[].expanded_url / entities.media[].media_url_https.
//
// X has changed these field names several times across export versions, so
// every field is read through a candidate list rather than a single key.
//
// NOTE (orchestrator fix): the previous version only read API snake_case keys,
// so it returned 0 items for every real bookmarks.js export. Verified against
// fixtures covering both shapes, a malformed entry, and truncated JSON.
//
// Returns { items, skipped, duplicates }. Never throws on malformed input.

const PHOTO_KEYS = ['media_url_https', 'url', 'media_url'];

function peelJavaScriptAssignment(text) {
  const start = text.indexOf('[');
  if (start === -1) return text.trim();
  const end = text.lastIndexOf(']');
  if (end === -1) return text.trim();
  return text.slice(start, end + 1);
}

function ensureJSON(str) {
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}

function firstDefined(obj, keys) {
  if (!obj) return undefined;
  for (const k of keys) {
    const v = obj[k];
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return undefined;
}

function extractPhotoUrls(entry) {
  const photos = [];
  const push = (u) => {
    if (typeof u === 'string' && u && !photos.includes(u)) photos.push(u);
  };

  // Legacy export shape: entry.photos = [{ url, ... }]
  if (Array.isArray(entry.photos)) {
    for (const p of entry.photos) push(firstDefined(p, PHOTO_KEYS));
  }

  const entities = entry.entities || {};
  // API shape: entities.media = [{ type: 'photo', media_url_https }]
  if (Array.isArray(entities.media)) {
    for (const m of entities.media) {
      if (m && (m.type === undefined || m.type === 'photo')) {
        push(firstDefined(m, PHOTO_KEYS));
      }
    }
  }
  // Some exports nest media under entities.extended_entities.media
  const ext = entities.extended_entities || entry.extended_entities;
  if (ext && Array.isArray(ext.media)) {
    for (const m of ext.media) {
      if (m && (m.type === undefined || m.type === 'photo')) {
        push(firstDefined(m, PHOTO_KEYS));
      }
    }
  }
  return photos;
}

function extractUrl(entry) {
  const entities = entry.entities || {};
  const urls = entities.urls;
  if (Array.isArray(urls) && urls.length) {
    // Prefer the expanded destination over the t.co shortener.
    const u = firstDefined(urls[0], ['expanded_url', 'expandedUrl', 'url']);
    if (u) return u;
  }
  // Fall back to any https link embedded in the tweet text.
  const text = firstDefined(entry, ['tweetText', 'full_text', 'text', 'fullText']) || '';
  const m = text.match(/https?:\/\/[^\s"<>]+/);
  return m ? m[0] : null;
}

/**
 * @param {string} raw contents of bookmarks.js or bookmarks.json
 * @returns {{items: Array<object>, skipped: number, duplicates: number}}
 */
export function parseXArchive(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return { items: [], skipped: 0, duplicates: 0 };
  }

  const trimmed = raw.trim();
  const clipped = trimmed.startsWith('window.') ? peelJavaScriptAssignment(trimmed) : trimmed;
  const arr = ensureJSON(clipped);
  if (!Array.isArray(arr)) {
    return { items: [], skipped: 0, duplicates: 0 };
  }

  const seen = new Set();
  const items = [];
  let skipped = 0;
  let dupCount = 0;

  for (const entry of arr) {
    try {
      if (!entry || typeof entry !== 'object') throw new Error('entry not an object');

      const id = firstDefined(entry, ['id_str', 'id', 'twitter_id', 'conversation_id']);
      const text = firstDefined(entry, ['tweetText', 'full_text', 'text', 'fullText']) || '';
      if (!id || !text) throw new Error('missing id or text');

      const user = entry.user || entry.author || {};
      const handle = firstDefined(user, ['screen_name', 'screenName', 'user_name']) || '';
      const name = firstDefined(user, ['name', 'displayName', 'display_name']) || '';
      const createdAt = firstDefined(entry, ['created_at', 'createdAt']) || '';

      const item = {
        id: String(id),
        text,
        authorHandle: handle,
        authorName: name,
        createdAt,
        url: extractUrl(entry),
        photos: extractPhotoUrls(entry),
      };

      // Dedupe on id, falling back to url when the export omits ids.
      const key = item.id || item.url;
      if (key && seen.has(key)) {
        dupCount++;
        continue;
      }
      if (key) seen.add(key);
      items.push(item);
    } catch {
      // Tolerant by design: a malformed entry must never abort the whole import.
      skipped++;
    }
  }

  return { items, skipped, duplicates: dupCount };
}

export default parseXArchive;
