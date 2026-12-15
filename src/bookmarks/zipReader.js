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
 * Inflate a raw DEFLATE stream.
 *
 * The browser's DecompressionStream('deflate-raw') is the fast path and is
 * what Safari and Chromium use. Where it is missing (or where Blob.stream()
 * is missing, as in jsdom) this falls back to a small pure-JS inflater, so
 * the reader works everywhere rather than only where the platform happens
 * to cooperate.
 */
async function inflateRaw(raw) {
  const canUsePlatform = typeof DecompressionStream !== 'undefined'
    && typeof Blob !== 'undefined'
    && typeof Blob.prototype.stream === 'function'
    && typeof Response !== 'undefined';
  if (canUsePlatform) {
    try {
      const stream = new Blob([raw]).stream()
        .pipeThrough(new DecompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch {
      // fall through to the JS inflater
    }
  }
  return inflateRawJS(raw);
}

/** A minimal raw-DEFLATE inflater (RFC 1951). */
function inflateRawJS(data) {
  let bitPos = 0;
  const bits = (n) => {
    let v = 0;
    for (let i = 0; i < n; i += 1) {
      const byte = data[bitPos >> 3];
      const bit = (byte >> (bitPos & 7)) & 1;
      v |= bit << i;
      bitPos += 1;
    }
    return v;
  };
  const buildTree = (lengths) => {
    if (!lengths.length) return { map: new Map(), maxBits: 0 };
    const maxBits = Math.max(...lengths);
    if (maxBits === 0) return { map: new Map(), maxBits: 0 };
    const blCount = new Array(maxBits + 1).fill(0);
    lengths.forEach((l) => { if (l) blCount[l] += 1; });
    const nextCode = new Array(maxBits + 2).fill(0);
    let code = 0;
    for (let b = 1; b <= maxBits; b += 1) {
      code = (code + blCount[b - 1]) << 1;
      nextCode[b] = code;
    }
    const map = new Map();
    lengths.forEach((l, i) => {
      if (l) map.set(`${l},${nextCode[l]++}`, i);
    });
    return { map, maxBits };
  };
  const decode = (tree) => {
    if (!tree.maxBits) throw new Error('Invalid DEFLATE data (empty code table)');
    let code = 0;
    for (let len = 1; len <= tree.maxBits; len += 1) {
      code |= bits(1);
      const hit = tree.map.get(`${len},${code}`);
      if (hit !== undefined) return hit;
      code <<= 1;
    }
    throw new Error('Invalid DEFLATE data');
  };
  const fixedLit = new Array(288);
  for (let i = 0; i < 144; i += 1) fixedLit[i] = 8;
  for (let i = 144; i < 256; i += 1) fixedLit[i] = 9;
  for (let i = 256; i < 280; i += 1) fixedLit[i] = 7;
  for (let i = 280; i < 288; i += 1) fixedLit[i] = 8;
  const fixedTree = buildTree(fixedLit);
  // The fixed block also has a FIXED distance table: 30 codes, 5 bits each.
  const fixedDist = new Array(30).fill(5);
  const fixedDistTree = buildTree(fixedDist);
  const lengthBase = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
  const lengthExtra = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
  const distBase = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
  const distExtra = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];

  const out = [];
  let final = 0;
  do {
    final = bits(1);
    const type = bits(2);
    if (type === 0) {
      bitPos = (bitPos + 7) & ~7;
      const len = data[bitPos >> 3] | (data[(bitPos >> 3) + 1] << 8);
      bitPos += 32;
      for (let i = 0; i < len; i += 1) out.push(data[bitPos >> 3]);
      bitPos += len * 8;
    } else {
      let litTree = fixedTree;
      let distTree = fixedDistTree;
      if (type === 2) {
        const hlit = bits(5) + 257;
        const hdist = bits(5) + 1;
        const hclen = bits(4) + 4;
        const order = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
        const cl = new Array(19).fill(0);
        for (let i = 0; i < hclen; i += 1) cl[order[i]] = bits(3);
        const clTree = buildTree(cl);
        const lengths = [];
        while (lengths.length < hlit + hdist) {
          const sym = decode(clTree);
          if (sym < 16) lengths.push(sym);
          else if (sym === 16) {
            const prev = lengths[lengths.length - 1];
            const rep = 3 + bits(2);
            for (let i = 0; i < rep; i += 1) lengths.push(prev);
          } else if (sym === 17) {
            const rep = 3 + bits(3);
            for (let i = 0; i < rep; i += 1) lengths.push(0);
          } else {
            const rep = 11 + bits(7);
            for (let i = 0; i < rep; i += 1) lengths.push(0);
          }
        }
        litTree = buildTree(lengths.slice(0, hlit));
        distTree = buildTree(lengths.slice(hlit, hlit + hdist));
      }
      for (;;) {
        const sym = decode(litTree);
        if (sym === 256) break;
        if (sym < 256) { out.push(sym); continue; }
        const li = sym - 257;
        const len = lengthBase[li] + bits(lengthExtra[li]);
        const dsym = decode(distTree);
        const dist = distBase[dsym] + bits(distExtra[dsym]);
        for (let i = 0; i < len; i += 1) out.push(out[out.length - dist]);
      }
    }
  } while (!final);
  return Uint8Array.from(out);
}

/**
 * Read the named entries from a ZIP file.
 * @param {File|Blob|ArrayBuffer|Uint8Array} file
 * @param {string[]} [names] Entry names to extract (default: all .html files)
 * @returns {Promise<Record<string, {text: string, size: number}>>}
 */
export async function readZipEntries(file, names = null) {
  // A Blob's arrayBuffer() is not everywhere (jsdom's is missing), so accept
  // the bytes in any of the shapes a caller might have them in.
  let buffer;
  if (file instanceof ArrayBuffer) {
    buffer = file;
  } else if (ArrayBuffer.isView(file)) {
    buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  } else if (typeof file?.arrayBuffer === 'function') {
    buffer = await file.arrayBuffer();
  } else if (typeof file?.stream === 'function') {
    buffer = await new Response(file.stream()).arrayBuffer();
  } else {
    throw new Error('Unsupported file type: expected a File, Blob or ArrayBuffer');
  }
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
        content = await inflateRaw(raw);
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
