/**
 * LOOKING GLASS — Version diff
 *
 * Pure helpers for comparing two canvas snapshots element-by-element.
 * No DOM, no store access — safe to unit test in isolation.
 */

const NESTED_KEYS = ['props', 'style', 'content'];

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isEqual(a, b) {
  if (a === b) return true;
  if (a === null || b === null || a === undefined || b === undefined) return false;
  if (typeof a !== typeof b) return false;
  if (typeof a !== 'object') return false;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

/**
 * Snapshot payloads are either a bare items array or an object with an
 * `items` array. Anything else is treated as empty.
 * @param {Object|Array} snapshot
 * @returns {Array}
 */
export function toItems(snapshot) {
  if (Array.isArray(snapshot)) return snapshot;
  if (isPlainObject(snapshot) && Array.isArray(snapshot.items)) return snapshot.items;
  return [];
}

/**
 * Field names that differ between two element records. Recurses exactly one
 * level into props/style/content, reporting nested names as `props.fontSize`.
 * @param {Object} before
 * @param {Object} after
 * @returns {string[]}
 */
export function collectChangedFields(before, after) {
  const fields = [];
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);

  for (const key of keys) {
    const a = before ? before[key] : undefined;
    const b = after ? after[key] : undefined;
    if (isEqual(a, b)) continue;

    if (NESTED_KEYS.includes(key) && isPlainObject(a) && isPlainObject(b)) {
      const inner = collectChangedFields(a, b);
      if (inner.length === 0) {
        fields.push(key);
      } else {
        for (const name of inner) fields.push(`${key}.${name}`);
      }
      continue;
    }

    fields.push(key);
  }

  return fields;
}

/**
 * Diff two snapshots by element id.
 * @param {Object|Array} before
 * @param {Object|Array} after
 * @returns {{added: string[], removed: string[], changed: Array<{id: string, fields: string[]}>, unchangedCount: number}}
 */
export function diffSnapshots(before, after) {
  const beforeItems = toItems(before).filter((item) => item && item.id !== undefined);
  const afterItems = toItems(after).filter((item) => item && item.id !== undefined);

  const beforeById = new Map(beforeItems.map((item) => [item.id, item]));
  const added = [];
  const changed = [];
  let unchangedCount = 0;

  for (const item of afterItems) {
    const previous = beforeById.get(item.id);
    if (!previous) {
      added.push(item.id);
      continue;
    }
    const fields = collectChangedFields(previous, item);
    if (fields.length === 0) {
      unchangedCount += 1;
    } else {
      changed.push({ id: item.id, fields });
    }
  }

  const afterIds = new Set(afterItems.map((item) => item.id));
  const removed = beforeItems.filter((item) => !afterIds.has(item.id)).map((item) => item.id);

  return { added, removed, changed, unchangedCount };
}

/**
 * Short human-readable summary, e.g. `+2 −1 ~3`.
 * @param {{added?: Array, removed?: Array, changed?: Array}} diff
 * @returns {string}
 */
export function summariseDiff(diff) {
  const added = diff?.added?.length || 0;
  const removed = diff?.removed?.length || 0;
  const changed = diff?.changed?.length || 0;
  if (added === 0 && removed === 0 && changed === 0) return 'no changes';
  return `+${added} \u2212${removed} ~${changed}`;
}

export default diffSnapshots;
