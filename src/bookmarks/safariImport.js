/**
 * LOOKING GLASS — Safari Bookmark Export Parser
 *
 * Parses Apple's Netscape-format export (Safari → File → Export → Bookmarks)
 * into a folder tree, then maps that tree onto Looking Glass items:
 *
 *   Safari folder (any depth)  →  LG FOLDER item  (meta.child_items)
 *   Safari link                →  LG BOOKMARK item
 *
 * The parser is pure and dependency-free so it can be unit-tested and reused
 * by the in-app importer and by the CLI converter (scripts/import-safari-export.mjs).
 *
 * Netscape structure used by Safari:
 *   <DT><H3 id="BookmarksBar">Favourites</H3>
 *   <DL><p>
 *     <DT><H3>Nested</H3>
 *     <DL><p>
 *       <DT><A HREF="https://…">Title</A>
 *     </DL><p>
 *   </DL><p>
 *
 * A folder is closed by the next `</DL>`, so the parser keeps a stack.
 */

import { ITEM_TYPES, FOLDER_STYLE_DEFAULTS } from '../data/schema.js';

// ── HTML helpers ───────────────────────────────────────────

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'",
};

function decodeEntities(value) {
  if (!value) return '';
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&(\w+);/g, (match, name) => (name in ENTITIES ? ENTITIES[name] : match));
}

function stripTags(value) {
  return decodeEntities(String(value || '').replace(/<[^>]*>/g, '')).trim();
}

function attr(attrs, name) {
  const match = String(attrs || '').match(new RegExp(`${name}\\s*=\\s*"([^"]*)"`, 'i'));
  return match ? decodeEntities(match[1]) : null;
}

// ── Tree parsing ───────────────────────────────────────────

/**
 * @typedef {{name: string, folders: Array, links: Array, addDate: number|null, system: string|null}} SafariNode
 */

/**
 * Parse a Netscape bookmark HTML document into a tree.
 * @param {string} html
 * @returns {{folders: SafariNode[], links: Array}}
 */
export function parseSafariBookmarksHtml(html) {
  const root = { name: 'ROOT', folders: [], links: [], addDate: null, system: null };
  const stack = [root];

  // Tokenise the whole document rather than walking it line by line: Safari
  // writes the folder header and its first link on the same line often enough
  // that a line-based parser silently drops bookmarks.
  const TOKEN = /<DT>\s*<H3([^>]*)>([\s\S]*?)<\/H3>|<DT>\s*<A([^>]*)>([\s\S]*?)<\/A>|<\/DL>/gi;

  for (const m of String(html || '').matchAll(TOKEN)) {
    const h3 = m[0].toLowerCase().startsWith('<dt><h3') ? { 1: m[1], 2: m[2] } : null;
    if (h3) {
      const node = {
        name: stripTags(h3[2]),
        folders: [],
        links: [],
        addDate: attr(h3[1], 'add_date') ? parseInt(attr(h3[1], 'add_date'), 10) * 1000 : null,
        system: attr(h3[1], 'id'),
      };
      stack[stack.length - 1].folders.push(node);
      stack.push(node);
      continue;
    }


    const a = m[0].toLowerCase().startsWith('<dt><a') ? { 1: m[3], 2: m[4] } : null;
    if (a) {
      const href = attr(a[1], 'href');
      if (href && /^https?:\/\//i.test(href)) {
        const addDate = attr(a[1], 'add_date');
        const lastVisit = attr(a[1], 'last_visit');
        stack[stack.length - 1].links.push({
          url: href,
          title: stripTags(a[2]) || href,
          addDate: addDate ? parseInt(addDate, 10) * 1000 : null,
          lastVisit: lastVisit ? parseFloat(lastVisit) * 1000 : null,
        });
      }
      continue;
    }

    if (m[0].toLowerCase() === '</dl>') {
      if (stack.length > 1) stack.pop();
    }
  }

  return { folders: root.folders, links: root.links };
}

/**
 * Safari's Reading List export is the same Netscape format but flat.
 * @param {string} html
 * @returns {Array}
 */
export function parseSafariReadingListHtml(html) {
  const { folders, links } = parseSafariBookmarksHtml(html);
  const collected = [...links];
  const walk = (nodes) => {
    nodes.forEach((node) => {
      collected.push(...node.links);
      walk(node.folders);
    });
  };
  walk(folders);
  return collected;
}

// ── LG item mapping ────────────────────────────────────────

export { FOLDER_STYLE_DEFAULTS };
const DEFAULT_FOLDER_STYLE = FOLDER_STYLE_DEFAULTS;

function domainOf(url) {
  try { return new URL(url).hostname; } catch { return null; }
}

/** Deterministic id so re-imports of the same export do not duplicate. */
function stableId(...parts) {
  const seed = parts.join('|');
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  const hex = hash.toString(16).padStart(8, '0');
  return `sbx-${hex}-${(seed.length % 97).toString(16).padStart(2, '0')}`;
}

function bookmarkItem(link, tags, path) {
  const domain = domainOf(link.url);
  return {
    id: stableId('bookmark', link.url),
    type: ITEM_TYPES.BOOKMARK,
    created_at: link.addDate || Date.now(),
    updated_at: Date.now(),
    x: 0,
    y: 0,
    width: 280,
    height: null,
    rotation: 0,
    z_index: 0,
    content: {
      title: link.title,
      description: '',
      url: link.url,
      image_url: null,
      text: null,
      file_path: null,
      embed_html: null,
    },
    meta: {
      source: 'safari_import',
      tags,
      rating: null,
      color: null,
      pinned: false,
      archived: false,
      group_id: null,
      twitter_id: null,
      domain,
      read_at: null,
      fetch_status: 'pending',
      favicon_url: domain ? `https://${domain}/favicon.ico` : null,
      safari_path: path,
    },
    style: { background: null, text_color: null, font_size: null, opacity: 1 },
  };
}

function folderItem(node, path, color, parentTags) {
  const tags = [...parentTags, ...(node.name ? [node.name] : [])];
  const label = node.name || 'Unsorted';
  const childItems = [
    ...node.folders.map((child) => folderItem(child, [...path, label], color, tags)),
    ...node.links.map((link) => bookmarkItem(link, tags, [...path, label].join(' / '))),
  ];

  return {
    id: stableId('folder', [...path, label].join(' / ')),
    type: ITEM_TYPES.FOLDER,
    created_at: node.addDate || Date.now(),
    updated_at: Date.now(),
    x: 0,
    y: 0,
    width: 220,
    height: null,
    rotation: 0,
    z_index: 0,
    content: {
      title: label,
      description: `${childItems.length} bookmark${childItems.length === 1 ? '' : 's'}`,
      url: null,
      image_url: null,
      text: null,
      file_path: null,
      embed_html: null,
    },
    meta: {
      source: 'safari_import',
      tags,
      rating: null,
      color: null,
      pinned: false,
      archived: false,
      group_id: null,
      twitter_id: null,
      domain: null,
      read_at: null,
      fetch_status: 'ok',
      child_items: childItems,
      safari_path: [...path, label].join(' / '),
    },
    style: {
      background: null,
      text_color: null,
      font_size: null,
      opacity: 1,
      folder: { ...DEFAULT_FOLDER_STYLE, color, label },
    },
  };
}

const PALETTE = ['#7aa7ff', '#f5a3c7', '#7ee8b8', '#ffd166', '#c8b6ff', '#9ad0ec', '#f4a261', '#b8c0ff'];

/**
 * Map a parsed Safari tree onto Looking Glass items.
 * @param {{folders: Array, links: Array}} tree
 * @param {{spaceName?: string, source?: string}} [options]
 * @returns {{items: Array, canvas: object}}
 */
export function buildSafariCanvas(tree, options = {}) {
  const { spaceName = 'Safari Bookmarks', source = 'safari_import' } = options;
  const items = [];

  const topLevel = tree.folders || [];
  topLevel.forEach((node, index) => {
    items.push(folderItem(node, [], PALETTE[index % PALETTE.length], []));
  });

  // Loose links that sit outside any folder still deserve a home.
  if (tree.links && tree.links.length) {
    const orphan = {
      name: 'Unsorted',
      folders: [],
      links: tree.links,
      addDate: null,
      system: null,
    };
    items.push(folderItem(orphan, [], PALETTE[items.length % PALETTE.length], []));
  }

  // Lay the folder cards out on a grid so they never overlap.
  const COLS = 5;
  const GAP_X = 300;
  const GAP_Y = 320;
  items.forEach((item, index) => {
    item.x = 120 + (index % COLS) * GAP_X;
    item.y = 120 + Math.floor(index / COLS) * GAP_Y;
    item.z_index = index;
  });

  const canvas = {
    id: stableId('canvas', spaceName),
    name: spaceName,
    created_at: Date.now(),
    updated_at: Date.now(),
    viewport: { x: 0, y: 0, scale: 1 },
    items,
  };

  return { items, canvas, source };
}

/**
 * Convenience: parse + map a Safari bookmarks HTML document.
 * @param {string} html
 * @param {{spaceName?: string}} [options]
 */
export function importSafariBookmarksHtml(html, options = {}) {
  return buildSafariCanvas(parseSafariBookmarksHtml(html), options);
}

/**
 * Parse the Reading List export into a single folder item.
 * @param {string} html
 */
export function importSafariReadingListHtml(html) {
  const links = parseSafariReadingListHtml(html);
  const folder = folderItem(
    { name: 'Reading List', folders: [], links, addDate: null, system: 'com.apple.ReadingList' },
    [],
    '#7ee8b8',
    [],
  );
  folder.x = 120;
  folder.y = 120;
  folder.z_index = 0;
  return { items: [folder], canvas: null };
}

/**
 * Count the bookmarks contained in an item tree (folders included).
 * @param {Array} items
 */
export function countBookmarks(items) {
  let total = 0;
  const walk = (list) => {
    list.forEach((item) => {
      if (item.type === ITEM_TYPES.BOOKMARK) total += 1;
      if (item.meta?.child_items?.length) walk(item.meta.child_items);
    });
  };
  walk(items || []);
  return total;
}
