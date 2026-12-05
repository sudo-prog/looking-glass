/**
 * LOOKING GLASS — Website URL → Scene conversion (pure, client-side, no network).
 *
 * Takes the JSON payload returned by api/url-import.js and turns it into a Scene
 * that satisfies sceneSchema via validateScene(). SVG PRIORITISATION is the point:
 * imported inline <svg> blocks become path elements (their own `d` data) first,
 * falling back to a text element carrying the svg's title/aria-label. Only when no
 * usable SVGs exist do we compose a title + description fallback scene.
 *
 * Public API:
 *   buildSceneFromPage(payload, options) — payload → valid Scene
 *   pickPrioritySvgs(svgs, limit)        — order inline SVGs by usefulness
 *   summarizeForToast(scene)             — short human summary string
 */

import { createScene, createElement } from '../sceneSchema.js';

const MAX_ELEMENTS = 12;
const MAX_SVGS = 8;
const MAX_SVG_BYTES = 64 * 1024;
const MAX_PAYLOAD_BYTES = 1_000_000;

/** Coerce anything to a trimmed, whitespace-collapsed string (never throws). */
function safeString(value, max = 200) {
  if (value == null) return '';
  const s = String(value).replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max) : s;
}

/** Extract a safe `d` attribute from a raw <svg> block, or null when absent/none. */
function extractPathData(svgMarkup) {
  if (typeof svgMarkup !== 'string') return null;
  const withD = svgMarkup.match(/<path\b[^>]*\bd=(["'])([^"']+)\1/i);
  if (!withD) return null;
  // Guard against absurdly long or obviously unsafe attribute payloads.
  const d = withD[2].trim();
  if (!d || d.length > 4000) return null;
  if (!/[Mm]/.test(d)) return null;
  return d;
}

/** Title/aria-label text for an svg that has no extractable path data. */
function extractSvgLabel(svgMarkup) {
  if (typeof svgMarkup !== 'string') return '';
  const title = svgMarkup.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (title) return safeString(title[1], 120);
  const aria = svgMarkup.match(/aria-label=(["'])([^"']+)\1/i);
  if (aria) return safeString(aria[2], 120);
  const role = svgMarkup.match(/role=(["'])img\1[^>]*aria-label=(["'])([^"']+)\2/i);
  if (role) return safeString(role[3], 120);
  return '';
}

/**
 * Order inline SVGs by usefulness: those with real path data first, then by
 * number of path segments (more detail wins), then by size. Pure, no mutation
 * of the caller's array.
 */
export function pickPrioritySvgs(svgs, limit = MAX_SVGS) {
  const list = Array.isArray(svgs) ? svgs : [];
  const scored = list.map((svg, index) => {
    const raw = typeof svg === 'string' ? svg : '';
    const pathData = extractPathData(raw);
    const segments = pathData ? (pathData.match(/[Mm]/g) || []).length : 0;
    return {
      svg: raw,
      index,
      hasPath: Boolean(pathData),
      segments,
      size: raw.length,
    };
  });

  scored.sort((a, b) => {
    if (a.hasPath !== b.hasPath) return a.hasPath ? -1 : 1;
    if (a.segments !== b.segments) return b.segments - a.segments;
    if (a.size !== b.size) return b.size - a.size;
    return a.index - b.index;
  });

  const cap = Math.max(0, Math.min(Number(limit) || 0, MAX_SVGS));
  return scored.slice(0, cap);
}

/** Build an SVG element (path with its own d, else a labelled text element). */
function elementFromSvg(entry, position) {
  const pathData = extractPathData(entry.svg);
  if (pathData) {
    return createElement('path', {
      name: `Imported SVG ${position + 1}`,
      props: {
        d: pathData,
        fill: '#D71921',
      },
    });
  }
  const label = extractSvgLabel(entry.svg) || `Imported SVG ${position + 1}`;
  return createElement('text', {
    name: `Imported SVG ${position + 1}`,
    props: {
      x: 40,
      y: 60 + (position % 6) * 30,
      content: label,
      fill: '#F5F5F5',
      fontSize: 22,
    },
  });
}

/** Fallback composition from page title + description when no SVGs exist. */
function fallbackElements(title, description) {
  const elements = [];
  const heading = title || 'Imported Page';
  elements.push(
    createElement('rect', {
      name: 'Page card',
      props: { x: 30, y: 40, width: 260, height: 160, fill: '#D71921' },
    }),
  );
  elements.push(
    createElement('text', {
      name: 'Page title',
      props: { x: 44, y: 96, content: safeString(heading, 60), fill: '#F5F5F5', fontSize: 24 },
    }),
  );
  if (description) {
    elements.push(
      createElement('text', {
        name: 'Page description',
        props: { x: 44, y: 140, content: safeString(description, 80), fill: '#F5F5F5', fontSize: 15 },
      }),
    );
  }
  return elements;
}

/**
 * Convert a url-import payload into a valid Scene.
 *
 * @param {object} payload  { pageUrl, title, description, imageUrl, faviconUrl, svgs }
 * @param {object} options  { name?, background? }
 * @returns {object} a Scene that passes validateScene()
 */
export function buildSceneFromPage(payload, options = {}) {
  const safe = payload && typeof payload === 'object' ? payload : {};

  // Cap the inbound payload size defensively (never throw on huge/odd input).
  let svgs = Array.isArray(safe.svgs) ? safe.svgs : [];
  if (JSON.stringify(svgs).length > MAX_PAYLOAD_BYTES) {
    svgs = svgs.slice(0, MAX_SVGS);
  }
  // Drop the very largest blocks before prioritising to bound work.
  svgs = svgs.filter((s) => typeof s === 'string' && s.length <= MAX_SVG_BYTES);

  const title = safeString(safe.title, 80);
  const description = safeString(safe.description, 160);

  const prioritised = pickPrioritySvgs(svgs, MAX_SVGS);

  let elements;
  if (prioritised.length > 0) {
    elements = prioritised.map((entry, i) => elementFromSvg(entry, i));
  } else {
    elements = fallbackElements(title, description);
  }

  // Hard cap on element count.
  elements = elements.slice(0, MAX_ELEMENTS);

  const sceneName = safeString(options.name || title || 'Imported Page', 60);

  return createScene({
    name: sceneName,
    background: options.background || 'transparent',
    elements,
    meta: { durationMs: 3000, tags: ['imported'] },
  });
}

/** Short human-readable summary of an imported scene, for toasts. */
export function summarizeForToast(scene) {
  if (!scene || !Array.isArray(scene.elements)) return 'Imported scene';
  const count = scene.elements.length;
  const name = safeString(scene.name, 40) || 'Imported scene';
  return `${name} — ${count} element${count === 1 ? '' : 's'}`;
}