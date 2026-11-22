/**
 * LOOKING GLASS — Pure masonry layout helper
 * DOM-free, dependency-free column packing for canvas cards.
 *
 * Places each item into the currently-shortest column (ties broken on the
 * lowest column index). All dimensions fall back to defaultSize; non-finite
 * placement is treated as unplaced (x/y = NaN).
 */

export const DEFAULT_MASONRY_COLS = 2;

const DEFAULT_SIZE = { width: 280, height: 180 };

function isFiniteSize(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function sizeOf(item, fallback) {
  const w = item && isFiniteSize(item.width) ? item.width : fallback.width;
  const h = item && isFiniteSize(item.height) ? item.height : fallback.height;
  return { width: w, height: h };
}

export function computeMasonryPositions(items, options = {}) {
  if (!items || !Array.isArray(items) || items.length === 0) return [];

  const cols = Math.max(1, Math.floor(Number(options.cols)) || DEFAULT_MASONRY_COLS);
  const gap = isFiniteSize(options.gap) ? options.gap : 16;
  const originX = isFiniteSize(options.originX) ? options.originX : 0;
  const originY = isFiniteSize(options.originY) ? options.originY : 0;
  const fallback = options.defaultSize || DEFAULT_SIZE;

  // Track per-column running height; each new card goes to the shortest column.
  const colHeights = new Array(cols).fill(0);

  return items.map((item) => {
    // Shortest column, lowest index on ties.
    let col = 0;
    for (let c = 1; c < cols; c++) {
      if (colHeights[c] < colHeights[col]) col = c;
    }
    const { width, height } = sizeOf(item, fallback);
    const x = originX + col * (width + gap);
    const y = originY + colHeights[col];
    colHeights[col] += height + gap;
    return {
      id: item && item.id,
      x: Number.isFinite(x) ? x : NaN,
      y: Number.isFinite(y) ? y : NaN,
    };
  });
}

export function nextMasonrySlot(existingItems, options = {}) {
  const cols = Math.max(1, Math.floor(Number(options.cols)) || DEFAULT_MASONRY_COLS);
  const gap = isFiniteSize(options.gap) ? options.gap : 16;
  const originX = isFiniteSize(options.originX) ? options.originX : 0;
  const originY = isFiniteSize(options.originY) ? options.originY : 0;
  const fallback = options.defaultSize || DEFAULT_SIZE;

  const colHeights = new Array(cols).fill(0);
  (existingItems || []).forEach((item) => {
    // Place each existing item into the shortest column at its turn, mirroring
    // computeMasonryPositions exactly so a new card lands where compute would put it.
    let col = 0;
    for (let c = 1; c < cols; c++) {
      if (colHeights[c] < colHeights[col]) col = c;
    }
    const { height } = sizeOf(item, fallback);
    colHeights[col] += height + gap;
  });

  let col = 0;
  for (let c = 1; c < cols; c++) {
    if (colHeights[c] < colHeights[col]) col = c;
  }
  const { width } = sizeOf({}, fallback);
  const x = originX + col * (width + gap);
  const y = originY + colHeights[col];
  return {
    x: Number.isFinite(x) ? x : NaN,
    y: Number.isFinite(y) ? y : NaN,
  };
}