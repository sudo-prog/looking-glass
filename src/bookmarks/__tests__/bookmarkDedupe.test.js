// src/bookmarks/__tests__/bookmarkDedupe.test.js
import { dedupeByUrl } from '../bookmarkDedupe.js';

describe('dedupeByUrl', () => {
  test('returns unique items when all URLs differ', () => {
    const items = [
      { id: 'a', url: 'https://example.com/a' },
      { id: 'b', url: 'https://example.com/b' },
      { id: 'c', url: 'https://other.com/c' },
    ];
    const { unique, duplicates } = dedupeByUrl(items);
    expect(unique).toHaveLength(3);
    expect(duplicates).toHaveLength(0);
    expect(unique.map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });

  test('drops duplicate URLs keeping first occurrence', () => {
    const items = [
      { id: 'first', url: 'https://example.com/page' },
      { id: 'second', url: 'https://example.com/page' },
      { id: 'third', url: 'https://example.com/page' },
    ];
    const { unique, duplicates } = dedupeByUrl(items);
    expect(unique).toHaveLength(1);
    expect(unique[0].id).toBe('first');
    expect(duplicates).toHaveLength(2);
    expect(duplicates.map((d) => d.id)).toEqual(['second', 'third']);
  });

  test('normalises away www prefix before deduping', () => {
    const items = [
      { id: 'a', url: 'https://www.example.com/x' },
      { id: 'b', url: 'https://example.com/x' },
    ];
    const { unique, duplicates } = dedupeByUrl(items);
    expect(unique).toHaveLength(1);
    expect(unique[0].id).toBe('a');
    expect(duplicates).toHaveLength(1);
    expect(duplicates[0].id).toBe('b');
  });

  test('drops utm tracking params before deduping', () => {
    const items = [
      { id: 'a', url: 'https://example.com/x?utm_source=twitter&utm_campaign=share' },
      { id: 'b', url: 'https://example.com/x?utm_source=newsletters' },
    ];
    const { unique, duplicates } = dedupeByUrl(items);
    expect(unique).toHaveLength(1);
    expect(unique[0].id).toBe('a');
    expect(duplicates[0].id).toBe('b');
  });

  test('drops fbclid / gclid before deduping', () => {
    const items = [
      { id: 'a', url: 'https://example.com/x?fbclid=abc123' },
      { id: 'b', url: 'https://example.com/x' },
    ];
    const { unique, duplicates } = dedupeByUrl(items);
    expect(unique).toHaveLength(1);
    expect(duplicates[0].id).toBe('b');
  });

  test('trims trailing slash before deduping', () => {
    const items = [
      { id: 'a', url: 'https://example.com/path/' },
      { id: 'b', url: 'https://example.com/path' },
    ];
    const { unique, duplicates } = dedupeByUrl(items);
    expect(unique).toHaveLength(1);
    expect(unique[0].id).toBe('a');
    expect(duplicates[0].id).toBe('b');
  });

  test('keeps items with invalid/not-present URLs as unique', () => {
    const items = [
      { id: 'a', url: 'not-a-url' },
      { id: 'b' },                 // url undefined
      { id: 'c', url: null },
    ];
    const { unique, duplicates } = dedupeByUrl(items);
    expect(unique).toHaveLength(3);
    expect(duplicates).toHaveLength(0);
  });

  test('handles empty input', () => {
    const { unique, duplicates } = dedupeByUrl([]);
    expect(unique).toEqual([]);
    expect(duplicates).toEqual([]);
  });
});
