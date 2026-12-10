/**
 * LOOKING GLASS — Canvas complexity adapter
 *
 * Pure mapping from canvas items to the element shape that
 * measureSceneComplexity (sceneMetrics.js) expects.
 *
 * Why this exists: canvas items carry a `type` field (see ITEM_TYPES in
 * src/data/schema.js), while scene elements carry a `kind` field.
 * measureSceneComplexity only counts `kind === 'path'` / `kind === 'text'`
 * and `animation`, so feeding raw canvas items into it always yielded
 * pathCount/textCount/animatedCount of 0 — the "Complexity" label was
 * just a raw item-count bucket mislabelled as complexity.
 *
 * The mapping below assigns each canvas type the closest scene primitive
 * by rendering cost, so the resulting counters are honest:
 *   note                                   -> 'text' (text layout cost)
 *   bookmark, web_clip, web_clip_screenshot,
 *     image                                -> 'path' (richest/most expensive)
 *   stack, folder, group, fichario         -> 'rect' (simple container shape)
 *   video, audio, pdf                      -> 'line' (thin media placeholder)
 * Unknown types fall back to 'rect' so they still count as elements.
 * Canvas items are static, so `animation` is always the 'none' preset.
 */

import { measureSceneComplexity } from './sceneMetrics.js';

const TYPE_TO_KIND = {
  note: 'text',
  bookmark: 'path',
  web_clip: 'path',
  web_clip_screenshot: 'path',
  image: 'path',
  stack: 'rect',
  folder: 'rect',
  group: 'rect',
  fichario: 'rect',
  video: 'line',
  audio: 'line',
  pdf: 'line',
};

/**
 * Map one canvas item to the element-like shape measureSceneComplexity
 * understands. Items already carrying a `kind` (true scene elements)
 * pass that kind through unchanged.
 */
export function toSceneElement(item) {
  if (!item || typeof item !== 'object') return null;
  const type = typeof item.type === 'string' ? item.type : null;
  const kind = TYPE_TO_KIND[type] || item.kind || 'rect';
  return {
    kind,
    animation: { preset: 'none', keyframes: [] },
  };
}

/** Map an array of canvas items to scene-element-like objects. */
export function mapCanvasItemsToElements(items) {
  if (!Array.isArray(items)) return [];
  const elements = [];
  for (const item of items) {
    const el = toSceneElement(item);
    if (el) elements.push(el);
  }
  return elements;
}

/**
 * Measure complexity for canvas items by mapping them first, then
 * delegating to measureSceneComplexity.
 *
 * @param {Array} items canvas items (each with a `type` field)
 * @param {object} [meta] optional scene meta, e.g. { durationMs }
 * @returns the measureSceneComplexity result object
 */
export function measureCanvasComplexity(items, meta) {
  return measureSceneComplexity({
    elements: mapCanvasItemsToElements(items),
    meta: meta && typeof meta === 'object' ? meta : {},
  });
}
