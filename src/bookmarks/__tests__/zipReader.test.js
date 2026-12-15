import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readZipEntries } from '../zipReader.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURE = join(HERE, 'fixtures', 'deflated.zip');

/**
 * Build a ZIP in memory. Safari's export is DEFLATE with the entries
 * inside a folder, which is exactly the shape that broke the import.
 */
async function makeZip(entries, compressedMap = {}) {
  const enc = new TextEncoder();
  const chunks = [];
  const central = [];
  let offset = 0;

  for (const [name, text] of Object.entries(entries)) {
    const nameBytes = enc.encode(name);
    const data = enc.encode(text);
    const crc = 0; // the reader does not verify CRCs
    const compressed = compressedMap[name] || data;
    const method = compressedMap[name] ? 8 : 0;

    const local = new Uint8Array(30 + nameBytes.length + compressed.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);        // version needed
    lv.setUint16(6, 0, true);         // flags
    lv.setUint16(8, method, true);    // method: 0 = STORE, 8 = DEFLATE
    lv.setUint16(10, 0, true);        // time
    lv.setUint16(12, 0, true);        // date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, compressed.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);        // extra length
    local.set(nameBytes, 30);
    local.set(compressed, 30 + nameBytes.length);

    chunks.push(local);

    const cd = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, method, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, compressed.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cd.set(nameBytes, 46);
    central.push(cd);

    offset += local.length;
  }

  const centralSize = central.reduce((n, c) => n + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, Object.keys(entries).length, true);
  ev.setUint16(10, Object.keys(entries).length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const all = new Uint8Array(offset + centralSize + 22);
  let p = 0;
  for (const c of chunks) { all.set(c, p); p += c.length; }
  for (const c of central) { all.set(c, p); p += c.length; }
  all.set(eocd, p);
  return all;   // a Uint8Array — accepted directly by the reader
}

describe('zipReader', () => {
  it('keys entries by their bare file name, not the folder path', async () => {
    // Safari puts its files inside a dated folder.
    const zip = await makeZip({
      'Safari Export 2026-12-15/Bookmarks.html': '<DT><A HREF="https://a.test/">A</A>',
      'Safari Export 2026-12-15/ReadingList.html': '<DT><A HREF="https://r.test/">R</A>',
    });
    const entries = await readZipEntries(zip);
    expect(Object.keys(entries).sort()).toEqual(['Bookmarks.html', 'ReadingList.html']);
    expect(entries['Bookmarks.html'].text).toContain('a.test');
  });

  it('finds the entries by name, the way the import does', async () => {
    const zip = await makeZip({
      'Safari Export 2026-12-15/Bookmarks.html': '<DT><A HREF="https://a.test/">A</A>',
      'Safari Export 2026-12-15/ReadingList.html': '<DT><A HREF="https://r.test/">R</A>',
    });
    const entries = await readZipEntries(zip);
    let bookmarksHtml = '';
    let readingListHtml = '';
    for (const [name, entry] of Object.entries(entries)) {
      if (/^bookmarks\.html?$/i.test(name)) bookmarksHtml = entry.text;
      else if (/^readinglist\.html?$/i.test(name)) readingListHtml = entry.text;
    }
    expect(bookmarksHtml).toContain('a.test');
    expect(readingListHtml).toContain('r.test');
  });

  it('reads a named subset and reports what is missing', async () => {
    const zip = await makeZip({ 'x/Bookmarks.html': 'hi' });
    await expect(readZipEntries(zip, ['Bookmarks.html'])).resolves.toBeTruthy();
    await expect(readZipEntries(zip, ['ReadingList.html'])).rejects.toThrow(/Missing from archive/);
  });

  it('inflates a DEFLATE entry', async () => {
    // A real ZIP built by the system `zip`, so the inflate path runs against
    // genuine DEFLATE data rather than something assembled by hand.
    const bytes = readFileSync(FIXTURE);
    const entries = await readZipEntries(bytes);
    expect(Object.keys(entries).sort()).toEqual(['Bookmarks.html', 'ReadingList.html']);
    expect(entries['Bookmarks.html'].text).toContain('DEFLATED BOOKMARKS CONTENT');
  });

  it('rejects a file that is not a ZIP', async () => {
    await expect(readZipEntries(new TextEncoder().encode('not a zip at all')))
      .rejects.toThrow(/Not a ZIP archive/);
  });
});
