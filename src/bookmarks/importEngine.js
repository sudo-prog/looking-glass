// src/bookmarks/importEngine.js
// Very small orchestrator – just demonstrates the intended API.
import { parseXArchive } from './xArchiveParser.js';
import { dedupeByUrl } from './bookmarkDedupe.js';

export async function importFromArchive(raw, existing) {
  const { items: parsed, skipped } = parseXArchive(raw);
  const { unique, duplicates } = dedupeByUrl(parsed.concat(existing || []));
  return { added: unique, skipped, duplicates };
}
