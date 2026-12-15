/**
 * LOOKING GLASS — Supabase remote adapter
 *
 * Wraps a Supabase REST client into the push/pull surface SyncEngine expects.
 * Pure and dependency-injected: pass a fake client in tests, no network needed.
 */
import {
  toSupabase,
  fromSupabase,
  canvasToSupabase,
  canvasFromSupabase,
} from './schemaMapper.js';

const DEFAULT_TABLES = { canvases: 'canvases', items: 'items' };

/**
 * Normalise a wire row so both snake_case and camelCase variants are present,
 * matching the local IndexedDB shape (canvas_id / updated_at).
 * @param {Object} row
 * @returns {Object}
 */
function normaliseRow(row) {
  if (!row || typeof row !== 'object') return row;
  const out = { ...row };
  const updated = row.updated_at !== undefined ? row.updated_at : row.updatedAt;
  if (updated !== undefined) {
    out.updated_at = updated;
    out.updatedAt = updated;
  }
  const canvasRef = row.canvas_id !== undefined ? row.canvas_id : row.canvasId;
  if (canvasRef !== undefined) {
    out.canvas_id = canvasRef;
    out.canvasId = canvasRef;
  }
  return out;
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

/**
 * Build a remote adapter bound to a client.
 * @param {{client: {rest: Function}, tables?: {canvases: string, items: string}}} opts
 * @returns {{fetchRemoteState: Function, pushLocalState: Function}}
 */
export function createRemoteAdapter({ client, tables = DEFAULT_TABLES } = {}) {
  if (!client || typeof client.rest !== 'function') {
    throw new Error('createRemoteAdapter requires a client with a rest() method');
  }

  return {
    /**
     * Fetch the full remote state.
     * @returns {Promise<{canvases: Array, items: Array}>}
     */
    async fetchRemoteState() {
      const [canvases, items] = await Promise.all([
        client.rest(`/${tables.canvases}?select=*`),
        client.rest(`/${tables.items}?select=*`),
      ]);
      return {
        canvases: asArray(canvases).map(normaliseRow).map(canvasFromSupabase),
        items: asArray(items).map(normaliseRow).map(fromSupabase),
      };
    },

    /**
     * Upsert the local state into the remote (PostgREST merge-duplicates).
     * @param {{canvases?: Array, items?: Array}} state
     * @returns {Promise<{pushed: number}>}
     */
    async pushLocalState(state = {}) {
      const canvases = asArray(state.canvases);
      const items = asArray(state.items);
      let pushed = 0;

      if (canvases.length > 0) {
        // The items table stores content/meta/style as a JSON `payload`
        // column; the local shape has them as separate fields.
        const rows = canvases.map(canvasToSupabase);
        await client.rest(`/${tables.canvases}`, { method: 'POST', body: rows });
        pushed += rows.length;
      }
      if (items.length > 0) {
        const rows = items.map(toSupabase);
        await client.rest(`/${tables.items}`, { method: 'POST', body: rows });
        pushed += rows.length;
      }

      return { pushed };
    },
  };
}

export default createRemoteAdapter;