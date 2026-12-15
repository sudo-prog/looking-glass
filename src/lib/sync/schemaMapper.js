// src/lib/sync/schemaMapper.js
// Maps between IndexedDB item shape and Supabase row shape
// Pure functions, unit-testable, no network
//
// AUTH NOTE (pre-existing architectural blocker, out of scope here): the
// items/canvases tables declare `user_id uuid NOT NULL REFERENCES auth.users`
// with RLS policies `auth.uid() = user_id`, but this client has no auth
// session and exposes no user id — it talks to PostgREST with the anon key
// only (see supabaseClient.js). So `user_id` is carried through opaquely
// below (undefined when the local item has none) and sync will fail RLS
// until an authenticated user id is wired in. Do not "fix" this by sending
// a placeholder uuid: that would either FK-fail or silently attribute rows
// to the wrong user.

import { ITEM_TYPES } from '../../data/schema.js';

const CONTENT_DEFAULTS = {
  title: '',
  description: '',
  url: null,
  image_url: null,
  text: null,
  file_path: null,
  embed_html: null,
};

const META_DEFAULTS = {
  source: 'manual',
  tags: [],
  color: null,
  pinned: false,
  archived: false,
  group_id: null,
  twitter_id: null,
  domain: null,
  read_at: null,
  fetch_status: 'pending',
};

const STYLE_DEFAULTS = {
  background: null,
  text_color: null,
  font_size: null,
  opacity: 1,
};

const VIEWPORT_DEFAULTS = { x: 0, y: 0, scale: 1 };

/**
 * Coerce an unknown value to a plain-object source: null/undefined,
 * primitives and arrays all become {} so mapper args (and nested
 * content/meta/style fields) can be read/spread without throwing.
 */
function asObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

/**
 * Parse a jsonb column value. Supabase/PostgREST returns jsonb as an
 * already-parsed object; some paths (and older rows) return a JSON string.
 * Handle both, and never throw: invalid/missing input yields {}.
 */
export function parseJsonb(value) {
  if (value === null || value === undefined) return {};
  if (typeof value === 'object') return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return {};
    try {
      const parsed = JSON.parse(trimmed);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      console.warn('Failed to parse jsonb payload:', e);
      return {};
    }
  }
  return {};
}

/**
 * Coerce a timestamp-ish value to epoch-ms. Numbers pass through (finite
 * only); strings go through Date.parse (ISO strings from PostgREST);
 * anything invalid/missing falls back to `fallback` (Date.now() by default)
 * so a bad updated_at can never become NaN and poison ordering/diffing.
 */
function toEpochMs(value, fallback = Date.now()) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (value instanceof Date) {
    const t = value.getTime();
    if (Number.isFinite(t)) return t;
  }
  return fallback;
}

function pickLayoutFields(source) {
  return {
    width: source.width,
    height: source.height,
    rotation: source.rotation,
    z_index: source.z_index,
    created_at: source.created_at,
  };
}

/**
 * Map IndexedDB item to Supabase row.
 *
 * Layout fields (width/height/rotation/z_index/created_at) are packed INTO
 * the jsonb payload: the items table has no columns for them, and dropping
 * them here loses card size/rotation/order and breaks the round-trip.
 * They are also read back from top-level row fields if present (older rows
 * or a future migration), payload taking precedence on the way in.
 * @param {Object} item - Item from IndexedDB
 * @returns {Object} Row for Supabase
 */
export function toSupabase(itemArg) {
  const item = asObject(itemArg);
  return {
    id: item.id,
    canvas_id: item.canvas_id,
    user_id: item.user_id,
    type: item.type,
    x: item.x,
    y: item.y,
    payload: JSON.stringify({
      content: item.content,
      meta: item.meta,
      style: item.style,
      ...pickLayoutFields(item),
    }),
    updated_at: new Date(toEpochMs(item.updated_at)).toISOString(),
  };
}

/**
 * Map Supabase row to IndexedDB item.
 * payload may be a parsed object (jsonb) or a JSON string; viewport and
 * timestamps likewise tolerate both / invalid values.
 * @param {Object} row - Row from Supabase
 * @returns {Object} Item for IndexedDB
 */
export function fromSupabase(rowArg) {
  const row = asObject(rowArg);
  const payload = asObject(parseJsonb(row.payload));
  const metaSource = asObject(payload.meta);

  return {
    id: row.id,
    canvas_id: row.canvas_id,
    user_id: row.user_id,
    type: row.type || ITEM_TYPES.WEB_CLIP,
    x: row.x,
    y: row.y,
    // Layout: payload wins (it is where toSupabase writes them), then
    // top-level row columns, then undefined (schema defaults apply later).
    width: payload.width !== undefined ? payload.width : row.width,
    height: payload.height !== undefined ? payload.height : row.height,
    rotation: payload.rotation !== undefined ? payload.rotation : row.rotation,
    z_index: payload.z_index !== undefined ? payload.z_index : row.z_index,
    created_at: payload.created_at !== undefined
      ? payload.created_at
      : row.created_at,
    content: { ...CONTENT_DEFAULTS, ...asObject(payload.content) },
    // tags is always a fresh array: never the shared META_DEFAULTS.tags
    // reference (mutating one item's tags would leak into every other
    // item built from defaults) and never an alias of the row's array.
    meta: {
      ...META_DEFAULTS,
      ...metaSource,
      tags: Array.isArray(metaSource.tags) ? [...metaSource.tags] : [],
    },
    style: { ...STYLE_DEFAULTS, ...asObject(payload.style) },
    updated_at: toEpochMs(row.updated_at),
  };
}

/**
 * Map IndexedDB canvas to Supabase canvas row
 * @param {Object} canvas - Canvas from IndexedDB
 * @returns {Object} Row for Supabase canvases table
 */
export function canvasToSupabase(canvasArg) {
  const canvas = asObject(canvasArg);
  return {
    id: canvas.id,
    user_id: canvas.user_id,
    title: canvas.name,
    viewport: JSON.stringify(canvas.viewport || VIEWPORT_DEFAULTS),
    version: canvas.version || 0,
    updated_at: new Date(toEpochMs(canvas.updated_at)).toISOString(),
  };
}

/**
 * Map Supabase canvas row to IndexedDB canvas.
 * viewport may be a parsed object (jsonb) or a JSON string.
 * @param {Object} row - Row from Supabase canvases table
 * @returns {Object} Canvas for IndexedDB
 */
export function canvasFromSupabase(rowArg) {
  const row = asObject(rowArg);
  const parsed = asObject(parseJsonb(row.viewport));
  const viewport = parsed && Object.keys(parsed).length > 0
    ? { ...VIEWPORT_DEFAULTS, ...parsed }
    : { ...VIEWPORT_DEFAULTS };

  return {
    id: row.id,
    user_id: row.user_id,
    name: row.title,
    viewport,
    version: row.version || 0,
    updated_at: toEpochMs(row.updated_at),
  };
}
