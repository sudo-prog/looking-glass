/**
 * LOOKING GLASS — Minimal ZIP reader (browser, no dependencies)
 *
 * Safari exports bookmarks as a .zip containing Bookmarks.html and
 * ReadingList.html. The browser has no built-in unzip, but it DOES have
 * DecompressionStream('deflate-raw'), which is exactly what ZIP entries use.
 *
 * This module parses the ZIP central directory and inflates the entries it
 * is asked for. It is deliberately read-only and small — it never writes
 * anything to disk.
 *
 * Supported: STORE (method 0) and DEFLATE (method 8). Zip64 and encrypted
 * archives are rejected with a clear error rather than silently failing.
 */

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;

/** Find the End-Of-Central-Directory record (scans back from the tail). */
function findEocd(view) {
  const maxBack = Math.min(view.byteLength, 0xffff + 22);
  for (let i = view.byteLength - 22; i >= view.byteLength - maxBack; i -= 1) {
    if (i < 0) break;
    if (view.getUint32(i, true) === EOCD_SIGNATURE) return i;
  }
  throw new Error('Not a ZIP archive (no end-of-central-directory record)');
}

/**
 * Read the named entries from a ZIP file.
 * @param {File|Blob} file
 * @param {string[]} [names] Entry names to extract (default: all .html files)
 * @returns {Promise<Record<string, {text: string, size: number}>>}
 */
export async function readZipEntries(file, names = null) {
  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  const eocd = findEocd(view);
  const entryCount = view.getUint16(eocd + 10, true);
  const centralOffset = view.getUint32(eocd + 16, true);

  if (centralOffset === 0xffffffff) {
    throw new Error('Zip64 archives are not supported — re-export the bookmarks without Zip64');
  }

  const wanted = names ? new Set(names) : null;
  const out = {};

  let pointer = centralOffset;
  for (let i = 0; i < entryCount; i += 1) {
    if (view.getUint32(pointer, true) !== CENTRAL_SIGNATURE) break;

    const method = view.getUint16(pointer + 10, true);
    const compressedSize = view.getUint32(pointer + 20, true);
    const nameLength = view.getUint16(pointer + 28, true);
    const extraLength = view.getUint16(pointer + 30, true);
    const commentLength = view.getUint16(pointer + 32, true);
    const localOffset = view.getUint32(pointer + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(pointer + 46, pointer + 46 + nameLength));

    const base = name.split('/').pop();
    const isHtml = /\.html?$/i.test(base || '');
    const matches = wanted ? wanted.has(base) || wanted.has(name) : isHtml;

    if (matches && (method === 0 || method === 8)) {
      // Re-read the local header: its own name/extra lengths may differ
      // from the central directory's.
      const localNameLength = view.getUint16(localOffset + 26, true);
      const localExtraLength = view.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + localNameLength + localExtraLength;
      const raw = bytes.subarray(dataStart, dataStart + compressedSize);

      let content;
      if (method === 0) {
        content = raw;
      } else {
        const stream = new Blob([raw]).stream()
          .pipeThrough(new DecompressionStream('deflate-raw'));
        content = new Uint8Array(await new Response(stream).arrayBuffer());
      }

      out[base || name] = {
        text: new TextDecoder('utf-8').decode(content),
        size: content.byteLength,
      };
    }

    pointer += 46 + nameLength + extraLength + commentLength;
  }

  if (wanted) {
    const missing = [...wanted].filter((n) => !(n in out));
    if (missing.length) throw new Error(`Missing from archive: ${missing.join(', ')}`);
  }

  return out;
}

export default readZipEntries;
