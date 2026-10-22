// src/bookmarks/__tests__/xArchiveParser.test.js
import { parseXArchive } from '../xArchiveParser.js';

describe('parseXArchive', () => {
  test('returns empty for non-string / empty input', () => {
    expect(parseXArchive('')).toMatchObject({ items: [], skipped: 0, duplicates: 0 });
    expect(parseXArchive(null)).toMatchObject({ items: [], skipped: 0, duplicates: 0 });
    expect(parseXArchive(undefined)).toMatchObject({ items: [], skipped: 0, duplicates: 0 });
    expect(parseXArchive(42)).toMatchObject({ items: [], skipped: 0, duplicates: 0 });
  });

  test('returns empty for non-array JSON', () => {
    expect(parseXArchive('{"not": "an array"}')).toMatchObject({ items: [], skipped: 0, duplicates: 0 });
    expect(parseXArchive('"just a string"')).toMatchObject({ items: [], skipped: 0, duplicates: 0 });
    expect(parseXArchive('true')).toMatchObject({ items: [], skipped: 0, duplicates: 0 });
    expect(parseXArchive('null')).toMatchObject({ items: [], skipped: 0, duplicates: 0 });
  });

  test('returns empty for malformed JSON', () => {
    expect(parseXArchive('{ broken')).toMatchObject({ items: [], skipped: 0, duplicates: 0 });
    expect(parseXArchive('[1,')).toMatchObject({ items: [], skipped: 0, duplicates: 0 });
  });

  test('parses camelCase bookmarks.js shape', () => {
    const raw = `window.YTD.bookmarks.part0 = [
      {
        "id": "1234567890",
        "tweetText": "Learning about the web platform",
        "createdAt": "2024-01-02T03:04:05.000Z",
        "user": { "screenName": "devrel", "name": "Developer Relations" },
        "entities": {
          "urls": [{ "expandedUrl": "https://web.dev/articles" }]
        }
      }
    ];`;

    const { items, skipped, duplicates } = parseXArchive(raw);
    expect(skipped).toBe(0);
    expect(duplicates).toBe(0);
    expect(items).toHaveLength(1);
    const item = items[0];
    expect(item.id).toBe('1234567890');
    expect(item.text).toBe('Learning about the web platform');
    expect(item.authorHandle).toBe('devrel');
    expect(item.authorName).toBe('Developer Relations');
    expect(item.createdAt).toBe('2024-01-02T03:04:05.000Z');
    expect(item.url).toBe('https://web.dev/articles');
  });

  test('parses snake_case bookmarks.json (API) shape', () => {
    const raw = JSON.stringify([
      {
        id_str: '9876543210',
        full_text: 'Great article on state management',
        created_at: 'Tue Jan 02 03:04:05 +0000 2024',
        user: { screen_name: 'state_guy', name: 'State Guy' },
        entities: {
          urls: [{ expanded_url: 'https://example.com/state' }],
        },
      },
    ]);

    const { items } = parseXArchive(raw);
    expect(items).toHaveLength(1);
    const item = items[0];
    expect(item.id).toBe('9876543210');
    expect(item.text).toBe('Great article on state management');
    expect(item.authorHandle).toBe('state_guy');
    expect(item.authorName).toBe('State Guy');
    expect(item.url).toBe('https://example.com/state');
  });

  test('falls back to URL embedded in tweet text', () => {
    const raw = JSON.stringify([
      { id_str: '111', full_text: 'Check this out https://example.com/x and more' },
    ]);
    const { items } = parseXArchive(raw);
    expect(items[0].url).toBe('https://example.com/x');
  });

  test('extracts legacy photos array', () => {
    const raw = JSON.stringify([
      {
        id_str: '1',
        full_text: 'A photo post',
        photos: [{ media_url_https: 'https://pbs.twimg.com/media/abc.jpg' }],
      },
    ]);
    const { items } = parseXArchive(raw);
    expect(items[0].photos).toEqual(['https://pbs.twimg.com/media/abc.jpg']);
  });

  test('extracts entities.media photos (API shape)', () => {
    const raw = JSON.stringify([
      {
        id_str: '2',
        full_text: 'Media post',
        entities: {
          media: [{ type: 'photo', media_url_https: 'https://pbs.twimg.com/media/def.jpg' }],
        },
      },
    ]);
    const { items } = parseXArchive(raw);
    expect(items[0].photos).toEqual(['https://pbs.twimg.com/media/def.jpg']);
  });

  test('extracts extended_entities.media photos', () => {
    const raw = JSON.stringify([
      {
        id_str: '3',
        full_text: 'Extended media',
        entities: { extended_entities: { media: [{ media_url: 'https://img.example.com/ext.png' }] } },
      },
    ]);
    const { items } = parseXArchive(raw);
    expect(items[0].photos).toEqual(['https://img.example.com/ext.png']);
  });

  test('dedupes by id within a single parse pass', () => {
    const raw = JSON.stringify([
      { id_str: 'dup', full_text: 'first' },
      { id_str: 'dup', full_text: 'second' },
    ]);
    const { items, duplicates } = parseXArchive(raw);
    expect(items).toHaveLength(1);
    expect(items[0].text).toBe('first');
    expect(duplicates).toBe(1);
  });

  test('skips malformed entries but keeps good ones', () => {
    const raw = JSON.stringify([
      { id_str: 'good', full_text: 'valid entry' },
      null,
      'not-an-object',
      { full_text: 'missing id' }, // no id
      { id_str: '2', full_text: 'also valid' },
    ]);
    const { items, skipped } = parseXArchive(raw);
    expect(items).toHaveLength(2);
    expect(items.map((i) => i.id)).toEqual(['good', '2']);
    expect(skipped).toBe(3);
  });

  test('handles truncated JSON gracefully (returns empty)', () => {
    expect(parseXArchive('[{"id_str":"1","full_text":"x')).toMatchObject({ items: [], skipped: 0, duplicates: 0 });
  });
});
