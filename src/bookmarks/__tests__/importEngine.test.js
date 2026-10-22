// src/bookmarks/__tests__/importEngine.test.js
import { importFromArchive } from '../importEngine.js';

describe('importFromArchive', () => {
  test('parses a bookmarks.js archive and returns added items', async () => {
    const raw = `window.YTD.bookmarks.part0 = [
      { "id_str": "1", "full_text": "First bookmark", "user": { "screen_name": "u1" }, "entities": { "urls": [{ "expanded_url": "https://a.example.com" }] } },
      { "id_str": "2", "full_text": "Second bookmark", "user": { "screen_name": "u2" }, "entities": { "urls": [{ "expanded_url": "https://b.example.com" }] } }
    ];`;

    const { added, skipped, duplicates } = await importFromArchive(raw, []);
    expect(skipped).toBe(0);
    expect(duplicates).toHaveLength(0);
    expect(added).toHaveLength(2);
    expect(added.map((i) => i.id)).toEqual(['1', '2']);
  });

  test('dedupes against existing items by normalised URL', async () => {
    const raw = JSON.stringify([
      { id_str: '1', full_text: 'dup', entities: { urls: [{ expanded_url: 'https://example.com/x' }] } },
    ]);

    // The existing item shares the same canonical URL (www stripped) as the
    // parsed one. dedupeByUrl keeps the FIRST occurrence and flags the rest as
    // duplicates. Because importFromArchive concatenates parsed+existing in that
    // order, the parsed item is kept and the existing item is the duplicate.
    const existing = [
      { id: 'existing', url: 'https://www.example.com/x' },
    ];

    const { added, duplicates } = await importFromArchive(raw, existing);
    expect(added).toHaveLength(1);
    expect(added[0].id).toBe('1');
    expect(duplicates).toHaveLength(1);
    expect(duplicates[0].id).toBe('existing');
  });

  test('keeps distinct URLs from both archive and existing', async () => {
    const raw = JSON.stringify([
      { id_str: '1', full_text: 'a', entities: { urls: [{ expanded_url: 'https://a.com' }] } },
    ]);
    const existing = [
      { id: 'e', url: 'https://b.com' },
    ];
    const { added, duplicates } = await importFromArchive(raw, existing);
    expect(added).toHaveLength(2);
    expect(duplicates).toHaveLength(0);
  });

  test('reports skipped count from the parser', async () => {
    // One malformed entry (missing id+text) and one valid entry.
    const raw = JSON.stringify([
      { nope: 'not a tweet entry' },
      { id_str: 'keep', full_text: 'valid' },
    ]);
    const { skipped, added } = await importFromArchive(raw, []);
    expect(skipped).toBe(1);
    expect(added).toHaveLength(1);
  });

  test('deduplicates within the archive itself', async () => {
    const raw = JSON.stringify([
      { id_str: 'dup', full_text: 'first' },
      { id_str: 'dup', full_text: 'second' },
    ]);
    const { added, skipped } = await importFromArchive(raw, []);
    // parser dedupes internal dup, so added has 1, duplicates 0 (parser handles it)
    expect(added).toHaveLength(1);
    expect(skipped).toBe(0);
  });

  test('treats null existing as empty', async () => {
    const raw = JSON.stringify([
      { id_str: '1', full_text: 'solo' },
    ]);
    const result = await importFromArchive(raw, null);
    expect(result.added).toHaveLength(1);
  });
});
