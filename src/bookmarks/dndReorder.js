// src/bookmarks/dndReorder.js
// Pure, dependency‑free reordering utilities.
// Designed for unit‑testing and to be used by UI components.

/**
 * Reorder an array of items by moving the element with `fromId` before
 * the element with `toId`.
 */
export function reorderById(items, fromId, toId) {
  const fromIdx = items.findIndex((i) => i.id === fromId);
  const toIdx = items.findIndex((i) => i.id === toId);
  if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return items;
  const newItems = items.slice();
  const [moved] = newItems.splice(fromIdx, 1);
  const insertAt = fromIdx < toIdx ? toIdx - 1 : toIdx;
  newItems.splice(insertAt, 0, moved);
  return newItems;
}

/**
 * Move an item identified by `id` to the given index.
 *
 * SEMANTICS (verified by the orchestrator test suite): `index` addresses the
 * array AFTER the moved item has been removed, and is clamped to that array's
 * bounds. So for [a,b,c,d], moveToIndex(items,'a',2) -> [b,c,a,d] — the item
 * lands in the 3rd slot of the final 3-item array. Callers that need
 * "before this other item" semantics should use reorderById instead.
 */
export function moveToIndex(items, id, index) {
  const idx = items.findIndex((i) => i.id === id);
  if (idx === -1) return items;
  const newItems = items.slice();
  const [moved] = newItems.splice(idx, 1);
  const target = Math.max(0, Math.min(index, newItems.length));
  newItems.splice(target, 0, moved);
  return newItems;
}

/**
 * Return true if the drop is valid: both ids exist and the drop is within the same array.
 */
export function isValidDrop(items, fromId, toId) {
  return items.some((i) => i.id === fromId) && items.some((i) => i.id === toId);
}

/**
 * Normalise the order of the array: return a new array sorted by a custom
 * key or simply a copy.
 */
export function normalizeOrder(items) {
  return items.slice();
}
