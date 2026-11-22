import { describe, it, expect } from 'vitest';
import {
  DEFAULT_MASONRY_COLS,
  computeMasonryPositions,
  nextMasonrySlot,
} from '../../src/canvas/masonryLayout.js';

function card(id, width, height) {
  return { id, width, height };
}

describe('DEFAULT_MASONRY_COLS', () => {
  it('is 2', () => {
    expect(DEFAULT_MASONRY_COLS).toBe(2);
  });
});

describe('computeMasonryPositions', () => {
  it('returns an empty array for empty or undefined input', () => {
    expect(computeMasonryPositions([])).toEqual([]);
    expect(computeMasonryPositions(undefined)).toEqual([]);
    expect(computeMasonryPositions(null)).toEqual([]);
  });

  it('places the first two cards side by side then stacks the third in the shortest column', () => {
    const items = [card('a', 200, 100), card('b', 200, 100)];
    const out = computeMasonryPositions(items, { cols: 2, gap: 16, originX: 0, originY: 0 });
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({ id: 'a', x: 0, y: 0 });
    // second column starts after the first card's width + gap
    expect(out[1]).toEqual({ id: 'b', x: 216, y: 0 });
  });

  it('applies the gap between stacked cards in the same column', () => {
    const items = [card('a', 200, 100), card('b', 200, 100), card('c', 200, 50)];
    const out = computeMasonryPositions(items, { cols: 1, gap: 24, originX: 0, originY: 0 });
    expect(out[0]).toEqual({ id: 'a', x: 0, y: 0 });
    expect(out[1]).toEqual({ id: 'b', x: 0, y: 124 }); // 100 + 24 gap
    expect(out[2]).toEqual({ id: 'c', x: 0, y: 248 }); // 124 + 100 + 24
  });

  it('honours the origin offset', () => {
    const out = computeMasonryPositions([card('a', 200, 100)], { cols: 2, gap: 16, originX: 50, originY: 70 });
    expect(out[0]).toEqual({ id: 'a', x: 50, y: 70 });
  });

  it('is deterministic across repeated calls', () => {
    const items = [card('a', 200, 300), card('b', 200, 100), card('c', 200, 120), card('d', 200, 80)];
    const first = computeMasonryPositions(items, { cols: 2, gap: 16 });
    const second = computeMasonryPositions(items, { cols: 2, gap: 16 });
    expect(second).toEqual(first);
  });

  it('sends a card after a very tall item to a different column', () => {
    const items = [card('tall', 200, 1000), card('b', 200, 100), card('c', 200, 100)];
    const out = computeMasonryPositions(items, { cols: 2, gap: 16, originX: 0, originY: 0 });
    // 'b' should take column 1 (shortest is column 1 after tall fills column 0)
    expect(out[1].x).toBe(216);
    expect(out[1].y).toBe(0);
    // 'c' should now land in column 1 too, because col0 (1016) > col1 (116)
    expect(out[2].x).toBe(216);
    expect(out[2].y).toBe(116);
  });

  it('falls back to the default card size for items without dimensions', () => {
    const out = computeMasonryPositions([{ id: 'a' }, { id: 'b' }], { cols: 2, gap: 16 });
    expect(out[0].x).toBe(0);
    expect(out[1].x).toBe(280 + 16); // default width 280
    // a third item with no height stacks under the default height (180)
    const out2 = computeMasonryPositions([{ id: 'a' }, { id: 'b' }, { id: 'c' }], { cols: 2, gap: 16 });
    expect(out2[2]).toEqual({ id: 'c', x: 0, y: 180 + 16 });
  });

  it('matches the next masonry slot for a newly appended card', () => {
    const existing = [card('a', 200, 100), card('b', 200, 300), card('c', 200, 120)];
    const options = { cols: 2, gap: 16, originX: 0, originY: 0 };
    const withNew = computeMasonryPositions([...existing, card('new', 280, 180)], options);
    const slot = nextMasonrySlot(existing, options);
    const placed = withNew[withNew.length - 1];
    expect({ x: placed.x, y: placed.y }).toEqual(slot);
  });
});
