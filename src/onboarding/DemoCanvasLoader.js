// LOOKING GLASS — Demo Canvas Loader
// Pure function to load demo items into the Zustand store.
// It is a no-op if demo content is already present.
// It also provides a removal function to clean up demo items.

import { buildDemoItems } from './demoCanvasData.js';

/**
 * Loads demo items into the store if they are not already present.
 * @param {import('../store/useStore.js').StoreApi<import('../store/useStore.js').State>} store - The Zustand store instance.
 */
export function loadDemoCanvas(store) {
  const state = store.getState();
  const existingIds = new Set(state.items.map(item => item.id));
  const demoItems = buildDemoItems();

  // Check if any demo item is already present
  const hasDemo = demoItems.some(item => existingIds.has(item.id));
  if (hasDemo) {
    return; // already present, do nothing
  }

  // Add each demo item using the store's addItem action
  demoItems.forEach(item => {
    store.addItem(item);
  });
}

/**
 * Removes demo items from the store.
 * @param {import('../store/useStore.js').StoreApi<import('../store/useStore.js').State>} store - The Zustand store instance.
 */
export function removeDemoCanvas(store) {
  const state = store.getState();
  const demoItemIds = new Set(buildDemoItems().map(item => item.id));
  const filteredItems = state.items.filter(item => !demoItemIds.has(item.id));
  if (filteredItems.length === state.items.length) {
    return; // no demo items to remove
  }
  // Replace items array with filtered one
  store.setState({ items: filteredItems });
}