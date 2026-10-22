// src/bookmarks/__tests__/dndReorder.test.js
import {
  reorderById,
  moveToIndex,
  isValidDrop,
  normalizeOrder,
} from '../dndReorder.js';

const mk = (ids) => ids.map((id) => ({ id, x: 0 }));

describe('reorderById', () => {
  test('moves an item before the target id', () => {
    const items = mk(['a', 'b', 'c', 'd']);
    const result = reorderById(items, 'd', 'b'); // move d before b
    expect(result.map((i) => i.id)).toEqual(['a', 'd', 'b', 'c']);
  });

  test('moves an item when fromIdx < toIdx (insert at toIdx-1)', () => {
    const items = mk(['a', 'b', 'c', 'd']);
    const result = reorderById(items, 'a', 'c'); // move a to before c
    // fromIdx=0, toIdx=2, fromIdx<toIdx so insertAt = toIdx-1 = 1 -> [b,a,c,d]
    expect(result.map((i) => i.id)).toEqual(['b', 'a', 'c', 'd']);
  });

  test('returns the same array reference when from === to', () => {
    const items = mk(['a', 'b', 'c']);
    const result = reorderById(items, 'b', 'b');
    expect(result).toBe(items);
  });

  test('returns the same array reference when either id is missing', () => {
    const items = mk(['a', 'b', 'c']);
    expect(reorderById(items, 'missing', 'b')).toBe(items);
    expect(reorderById(items, 'a', 'missing')).toBe(items);
  });

  test('does not mutate the input array', () => {
    const items = mk(['a', 'b', 'c', 'd']);
    reorderById(items, 'd', 'a');
    expect(items.map((i) => i.id)).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('moveToIndex', () => {
  test('moves an item to the given index (post-removal addressing)', () => {
    // For [a,b,c,d], moveToIndex(items,'a',2) -> [b,c,a,d] per the documented semantics.
    const items = mk(['a', 'b', 'c', 'd']);
    const result = moveToIndex(items, 'a', 2);
    expect(result.map((i) => i.id)).toEqual(['b', 'c', 'a', 'd']);
  });

  test('clamps the index to the post-removal bounds', () => {
    const items = mk(['a', 'b', 'c']);
    const result = moveToIndex(items, 'a', 999);
    expect(result.map((i) => i.id)).toEqual(['b', 'c', 'a']);
  });

  test('clamps a negative index to 0', () => {
    const items = mk(['a', 'b', 'c']);
    const result = moveToIndex(items, 'c', -5);
    expect(result.map((i) => i.id)).toEqual(['c', 'a', 'b']);
  });

  test('returns the same array when id not found', () => {
    const items = mk(['a', 'b', 'c']);
    expect(moveToIndex(items, 'nope', 1)).toBe(items);
  });
});

describe('isValidDrop', () => {
  test('true when both ids exist', () => {
    const items = mk(['a', 'b', 'c']);
    expect(isValidDrop(items, 'a', 'c')).toBe(true);
  });

  test('false when fromId missing', () => {
    const items = mk(['a', 'b']);
    expect(isValidDrop(items, 'x', 'b')).toBe(false);
  });

  test('false when toId missing', () => {
    const items = mk(['a', 'b']);
    expect(isValidDrop(items, 'a', 'y')).toBe(false);
  });
});

describe('normalizeOrder', () => {
  test('returns a shallow copy of the array', () => {
    const items = mk(['a', 'b', 'c']);
    const result = normalizeOrder(items);
    expect(result).not.toBe(items);
    expect(result.map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });
});
