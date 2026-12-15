// LOOKING GLASS — Demo Canvas Loader
// Loads demo items into the Zustand store, or removes them again.
// It is a no-op if demo content is already present (load) or absent (remove).
//
// The loader takes the Zustand store *API* ({ getState, setState }), not a
// state snapshot: state alone has no getState/setState, and the actions
// (addItem / deleteItem) live on the state it returns. Passing get() here
// used to throw on the first line. Callers inside the store creator pass
// { getState: get, setState: set } — no circular useStore import needed.

import { buildDemoItems } from './demoCanvasData.js';

function requireStoreApi(store) {
  if (!store || typeof store.getState !== 'function') {
    throw new TypeError(
      'DemoCanvasLoader requires a Zustand store API with getState()/setState(), '
      + 'not a state snapshot. Pass { getState: get, setState: set } from the store creator.',
    );
  }
  return store;
}

/**
 * Loads demo items into the store if they are not already present.
 * Each item goes through the store's addItem action, so it is stamped with
 * the current canvas_id and persisted to IndexedDB.
 * @param {{ getState: Function, setState: Function }} store - The Zustand store API.
 * @returns {Promise<Array>} The items added (empty when already present).
 */
export async function loadDemoCanvas(store) {
  const api = requireStoreApi(store);
  const state = api.getState();
  const existingIds = new Set((state.items || []).map((item) => item.id));
  const missing = buildDemoItems().filter((item) => !existingIds.has(item.id));
  if (missing.length === 0) return [];

  if (typeof state.addItem === 'function') {
    const added = [];
    for (const item of missing) {
      added.push(await state.addItem({ ...item }));
    }
    return added;
  }

  // Minimal hosts without an addItem action: append via setState.
  const items = [...(state.items || []), ...missing.map((item) => ({ ...item }))];
  api.setState({ items });
  return missing;
}

/**
 * Removes demo items from the store and from IndexedDB (via the store's
 * deleteItem action when available), so they do not reappear on reload.
 * @param {{ getState: Function, setState: Function }} store - The Zustand store API.
 * @returns {Promise<Array>} The items removed (empty when none were present).
 */
export async function removeDemoCanvas(store) {
  const api = requireStoreApi(store);
  const state = api.getState();
  const demoItemIds = new Set(buildDemoItems().map((item) => item.id));
  const targets = (state.items || []).filter((item) => demoItemIds.has(item.id));
  if (targets.length === 0) return [];

  if (typeof state.deleteItem === 'function') {
    for (const item of targets) {
      await state.deleteItem(item.id);
    }
    return targets;
  }

  if (typeof api.setState !== 'function') {
    throw new TypeError('removeDemoCanvas requires setState() when the store has no deleteItem action.');
  }
  api.setState({ items: (state.items || []).filter((item) => !demoItemIds.has(item.id)) });
  return targets;
}
