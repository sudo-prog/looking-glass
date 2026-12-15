// src/onboarding/__tests__/DemoCanvasLoader.test.js
/**
 * Pins the store-API seam: the loader must receive { getState, setState },
 * not a get() state snapshot (which has no getState and threw on load).
 * Items go through addItem (canvas_id stamp + IndexedDB persist) and come
 * back out through deleteItem, so they survive/reload correctly.
 */
import { describe, it, expect, vi } from 'vitest';
import { loadDemoCanvas, removeDemoCanvas } from '../DemoCanvasLoader.js';
import { buildDemoItems } from '../demoCanvasData.js';

function makeFakeStore(initialItems = []) {
  const state = { items: [...initialItems], canvasId: 'c-test' };
  const api = {
    getState: vi.fn(() => state),
    setState: vi.fn((partial) => Object.assign(state, partial)),
  };
  state.addItem = vi.fn(async (overrides) => {
    const item = { ...overrides, canvas_id: state.canvasId };
    state.items = [...state.items, item];
    return item;
  });
  state.deleteItem = vi.fn(async (id) => {
    state.items = state.items.filter((i) => i.id !== id);
  });
  return { api, state };
}

describe('DemoCanvasLoader', () => {
  it('loads demo items through addItem, stamped with the current canvas_id', async () => {
    const { api, state } = makeFakeStore();
    const added = await loadDemoCanvas(api);
    expect(added).toHaveLength(buildDemoItems().length);
    expect(state.addItem).toHaveBeenCalledTimes(buildDemoItems().length);
    expect(state.items).toHaveLength(buildDemoItems().length);
    expect(state.items.every((i) => i.canvas_id === 'c-test')).toBe(true);
  });

  it('is a no-op when demo items are already present', async () => {
    const { api, state } = makeFakeStore(buildDemoItems().map((i) => ({ ...i })));
    const added = await loadDemoCanvas(api);
    expect(added).toEqual([]);
    expect(state.addItem).not.toHaveBeenCalled();
  });

  it('only adds the missing demo items', async () => {
    const demo = buildDemoItems();
    const { api, state } = makeFakeStore([{ ...demo[0] }]);
    const added = await loadDemoCanvas(api);
    expect(added).toHaveLength(demo.length - 1);
    expect(state.items).toHaveLength(demo.length);
  });

  it('removes demo items through deleteItem (persisted removal)', async () => {
    const demo = buildDemoItems().map((i) => ({ ...i, canvas_id: 'c-test' }));
    const keep = { id: 'keep-me', canvas_id: 'c-test' };
    const { api, state } = makeFakeStore([...demo, keep]);
    const removed = await removeDemoCanvas(api);
    expect(removed).toHaveLength(demo.length);
    expect(state.deleteItem).toHaveBeenCalledTimes(demo.length);
    expect(state.items).toEqual([keep]);
  });

  it('remove is a no-op when no demo items are present', async () => {
    const { api, state } = makeFakeStore([{ id: 'x' }]);
    expect(await removeDemoCanvas(api)).toEqual([]);
    expect(state.deleteItem).not.toHaveBeenCalled();
    expect(state.items).toHaveLength(1);
  });

  it('rejects a state snapshot instead of throwing on .getState', async () => {
    // The old bug: useStore passed get() (a snapshot) where a store API
    // was expected, so store.getState() threw immediately.
    await expect(loadDemoCanvas({ items: [] })).rejects.toThrow(/getState/);
    await expect(removeDemoCanvas({ items: [] })).rejects.toThrow(/getState/);
    await expect(loadDemoCanvas(null)).rejects.toThrow(/getState/);
  });

  it('falls back to setState for minimal hosts without addItem/deleteItem', async () => {
    const state = { items: [], canvasId: null };
    const api = {
      getState: () => state,
      setState: vi.fn((partial) => Object.assign(state, partial)),
    };
    const added = await loadDemoCanvas(api);
    expect(added.length).toBeGreaterThan(0);
    expect(state.items).toHaveLength(added.length);

    const removed = await removeDemoCanvas(api);
    expect(removed.length).toBe(added.length);
    expect(state.items).toEqual([]);
  });
});
