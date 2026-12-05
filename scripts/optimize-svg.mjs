// scripts/optimize-svg.mjs

import { readFile, writeFile } from 'fs/promises';
import { resolve } from 'path';
import { optimizeSvgMarkup } from '../src/lib/scenes/svgOptimizer.js';

const textEncoder = new TextEncoder();

function byteLength(value) {
  if (typeof value !== 'string') return 0;
  return textEncoder.encode(value).length;
}

async function processFile(filePath, write = false) {
  const originalContent = await readFile(filePath, 'utf8');
  const optimizedContent = optimizeSvgMarkup(originalContent);

  let valid = true;
  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(optimizedContent, 'image/svg+xml');
    valid = doc.querySelector('parsererror') === null;
  } else {
    valid = optimizedContent.trim().length > 0;
  }

  if (!valid) {
    console.error(`File: ${filePath}`);
    console.error('Optimized output failed XML re-parse - refusing to write.');
    return;
  }

  const originalBytes = byteLength(originalContent);
  const optimizedBytes = byteLength(optimizedContent);
  const savedBytes = originalBytes - optimizedBytes;
  const savedPercent = originalBytes > 0 ? Math.round((savedBytes / originalBytes) * 100) : 0;

  console.log(`File: ${filePath}`);
  console.log(`Original: ${originalBytes} bytes`);
  console.log(`Optimized: ${optimizedBytes} bytes`);
  console.log(`Saved: ${savedBytes} bytes (${savedPercent}%)`);
  console.log('---');

  if (write) {
    await writeFile(filePath, optimizedContent, 'utf8');
    console.log(`Wrote ${filePath}`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error('Usage: node scripts/optimize-svg.mjs <file.svg> [more.svg ...]');
    console.error('   or: node scripts/optimize-svg.mjs --write <file.svg> ...');
    process.exit(1);
  }

  const writeFlag = args.includes('--write');
  const files = writeFlag ? args.slice(1) : args;

  for (const file of files) {
    const filePath = resolve(file);
    await processFile(filePath, writeFlag);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
