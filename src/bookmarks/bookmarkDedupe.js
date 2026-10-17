// src/bookmarks/bookmarkDedupe.js
// Pure URL dedupe util.

function normalizeURL(raw) {
  try {
    const u = new URL(raw);
    let host = u.hostname.toLowerCase();
    if (host.startsWith('www.')) host = host.slice(4);
    u.hostname = host;
    // Drop tracking params
    const params = new URLSearchParams(u.search);
    for (const key of [...params.keys()]) {
      if (/^utm_|^fbclid|^gclid$/.test(key)) params.delete(key);
    }
    u.search = params.toString();
    // Trim trailing slash
    if (u.pathname.endsWith('/') && u.pathname !== '/') {
      u.pathname = u.pathname.slice(0, -1);
    }
    return u.toString();
  } catch {
    return null;
  }
}

/**
 * Deduplicate items by normalised URL.
 * Returns { unique, duplicates }.
 */
export function dedupeByUrl(items) {
  const map = new Map();
  const duplicates = [];
  const unique = [];
  for (const item of items) {
    const url = item.url;
    const canonical = url ? normalizeURL(url) : null;
    if (!canonical) {
      unique.push(item);
      continue;
    }
    if (map.has(canonical)) {
      duplicates.push(item);
    } else {
      map.set(canonical, item);
      unique.push(item);
    }
  }
  return { unique, duplicates };
}
