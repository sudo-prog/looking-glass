// src/store/__tests__/useStore.test.js
/**
 * Tests for the Zustand useStore. We mock the IndexedDB-backed `data/store.js`
 * and the micro-sounds module so the store's pure state-mutation logic can be
 * exercised deterministically with a FRESH store per test.
 *
 * Each test re-imports useStore.js via vi.resetModules() + vi.doMock so the
 * `create()` call runs against a brand-new store instance.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const makeIdbMock = () => ({
  init: vi.fn().mockResolvedValue(undefined),
  listCanvases: vi.fn().mockResolvedValue([]),
  getCanvas: vi.fn().mockResolvedValue(null),
  saveCanvas: vi.fn().mockResolvedValue(undefined),
  deleteCanvas: vi.fn().mockResolvedValue(undefined),
  getItem: vi.fn().mockResolvedValue(null),
  upsertItem: vi.fn().mockResolvedValue(undefined),
  deleteItem: vi.fn().mockResolvedValue(undefined),
  bulkImport: vi.fn().mockResolvedValue(undefined),
  exportCanvas: vi.fn().mockResolvedValue([]),
  saveBlob: vi.fn().mockResolvedValue(undefined),
  getBlob: vi.fn().mockResolvedValue(null),
  deleteBlob: vi.fn().mockResolvedValue(undefined),
});

const fakeSpacesSlice = (set, get) => ({
  spaces: [],
  activeSpaceId: null,
  initSpaces: vi.fn(),
  switchSpace: vi.fn(),
  createSpace: vi.fn(),
  renameSpace: vi.fn(),
  deleteSpace: vi.fn(),
  refreshSpaceCount: vi.fn(),
});

describe('useStore (pure state mutations)', () => {
  let useStore;
  let idb;

  beforeEach(async () => {
    // jsdom provides window.localStorage, but the bare `localStorage` global
    // is read at module-eval time in useStore.js. Ensure it exists.
    vi.stubGlobal('localStorage', {
      _store: {},
      getItem(k) { return Object.prototype.hasOwnProperty.call(this._store, k) ? this._store[k] : null; },
      setItem(k, v) { this._store[k] = String(v); },
      removeItem(k) { delete this._store[k]; },
      clear() { this._store = {}; },
    });
    // Reset module registry so useStore.js re-runs `create(...)` against our mocks.
    vi.resetModules();
    idb = makeIdbMock();
    vi.doMock('../../data/store.js', () => ({ store: idb }));
    vi.doMock('../../utils/microSounds.js', () => ({ playSound: vi.fn(), isSoundEnabled: () => false }));
    vi.doMock('../../ui/spacesSlice.js', () => ({ spacesSlice: fakeSpacesSlice }));
    const mod = await import('../useStore.js');
    useStore = mod.useStore;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('addItem appends a new item to state and persists it', async () => {
    const { ITEM_TYPES } = await import('../../data/schema.js');
    const store = useStore.getState();
    const item = await store.addItem({ type: ITEM_TYPES.NOTE, x: 10, y: 20, content: { title: 'T1' } });
    expect(idb.upsertItem).toHaveBeenCalledWith(expect.objectContaining({ id: item.id, type: ITEM_TYPES.NOTE }));
    const state = useStore.getState();
    expect(state.items).toHaveLength(1);
    expect(state.items[0].id).toBe(item.id);
    expect(state.items[0].content.title).toBe('T1');
    expect(state.items[0].x).toBe(10);
  });

  test('deleteItem removes by id and clears it from selection', async () => {
    const { ITEM_TYPES } = await import('../../data/schema.js');
    const store = useStore.getState();
    const item = await store.addItem({ type: ITEM_TYPES.NOTE, content: { title: 'to remove' } });
    store.selectItem(item.id);
    expect(useStore.getState().selectedIds.has(item.id)).toBe(true);
    await store.deleteItem(item.id);
    const state = useStore.getState();
    expect(state.items).toHaveLength(0);
    expect(state.selectedIds.has(item.id)).toBe(false);
    expect(idb.deleteItem).toHaveBeenCalledWith(item.id);
  });

  test('selectItem without multi replaces the selection with the id', () => {
    const store = useStore.getState();
    store.selectItem('a');
    store.selectItem('id-1'); // multi=false: replaces prior selection
    const sel = useStore.getState().selectedIds;
    expect(sel.has('a')).toBe(false);
    expect(sel.has('id-1')).toBe(true);
    expect(sel.size).toBe(1);
  });

  test('selectItem with multi=true toggles an id in then out', () => {
    const store = useStore.getState();
    store.selectItem('id-1', true);
    expect(useStore.getState().selectedIds.has('id-1')).toBe(true);
    store.selectItem('id-1', true); // already present -> removed
    expect(useStore.getState().selectedIds.has('id-1')).toBe(false);
  });

  test('selectItem with multi=true keeps prior selections', () => {
    const store = useStore.getState();
    store.selectItem('a');
    store.selectItem('b', true);
    expect(useStore.getState().selectedIds.has('a')).toBe(true);
    expect(useStore.getState().selectedIds.has('b')).toBe(true);
  });

  test('setSelection replaces the whole selection set', () => {
    const store = useStore.getState();
    store.selectItem('a');
    store.setSelection(['c', 'd']);
    const sel = useStore.getState().selectedIds;
    expect(sel.has('a')).toBe(false);
    expect(sel.has('c')).toBe(true);
    expect(sel.has('d')).toBe(true);
  });

  test('addToSelection merges ids into the current selection', () => {
    const store = useStore.getState();
    store.selectItem('a');
    store.addToSelection(['b', 'c']);
    const sel = useStore.getState().selectedIds;
    expect(sel.has('a')).toBe(true);
    expect(sel.has('b')).toBe(true);
    expect(sel.has('c')).toBe(true);
  });

  test('clearSelection empties the set', () => {
    const store = useStore.getState();
    store.selectItem('a');
    store.selectItem('b');
    store.clearSelection();
    expect(useStore.getState().selectedIds.size).toBe(0);
  });

  test('getFilteredItems filters by activeFilters and tag filters', async () => {
    const { ITEM_TYPES } = await import('../../data/schema.js');
    const store = useStore.getState();
    await store.addItem({ type: ITEM_TYPES.BOOKMARK, content: { title: 'b1' }, meta: { tags: ['docs'] } });
    await store.addItem({ type: ITEM_TYPES.NOTE, content: { title: 'n1' }, meta: { tags: ['todo'] } });
    expect(useStore.getState().getFilteredItems()).toHaveLength(2);
    store.toggleFilter(ITEM_TYPES.BOOKMARK);
    expect(useStore.getState().getFilteredItems()).toHaveLength(1);
    expect(useStore.getState().getFilteredItems()[0].type).toBe(ITEM_TYPES.NOTE);
    store.toggleFilter(ITEM_TYPES.BOOKMARK);
    store.toggleTagFilter('docs');
    const filtered = useStore.getState().getFilteredItems();
    expect(filtered).toHaveLength(1);
    expect(filtered[0].type).toBe(ITEM_TYPES.BOOKMARK);
  });

  test('search filters items by title/content/url/text', async () => {
    const { ITEM_TYPES } = await import('../../data/schema.js');
    const store = useStore.getState();
    await store.addItem({ type: ITEM_TYPES.BOOKMARK, content: { title: 'React Patterns', url: 'https://react.dev/patterns' } });
    await store.addItem({ type: ITEM_TYPES.NOTE, content: { title: 'Meeting notes', text: 'discuss vitest' } });
    store.search('vitest');
    const results = useStore.getState().searchResults;
    expect(results).toHaveLength(1);
    expect(results[0].content.title).toBe('Meeting notes');
    store.clearSearch();
    expect(useStore.getState().searchResults).toBeNull();
    expect(useStore.getState().searchQuery).toBe('');
  });

  test('activeTagFilters is a Set supporting standard operations', () => {
    const store = useStore.getState();
    store.toggleTagFilter('x');
    const s = useStore.getState().activeTagFilters;
    expect(s).toBeInstanceOf(Set);
    expect(s.has('x')).toBe(true);
    expect(s.size).toBe(1);
  });

  test('toggleTagFilter and clearTagFilters manage the tag filter set', () => {
    const store = useStore.getState();
    store.toggleTagFilter('red');
    store.toggleTagFilter('blue');
    expect(useStore.getState().activeTagFilters).toEqual(new Set(['red', 'blue']));
    store.toggleTagFilter('red');
    expect(useStore.getState().activeTagFilters.size).toBe(1);
    store.clearTagFilters();
    expect(useStore.getState().activeTagFilters.size).toBe(0);
  });

  test('loadDemoCanvas/removeDemoCanvas go through the store API and persist', async () => {
    useStore.setState({ canvasId: 'canvas-demo', items: [] });
    const added = await useStore.getState().loadDemoCanvas();
    expect(added.length).toBeGreaterThan(0);
    expect(useStore.getState().items).toHaveLength(added.length);
    expect(useStore.getState().items.every((i) => i.canvas_id === 'canvas-demo')).toBe(true);
    const persistedIds = idb.upsertItem.mock.calls.map((c) => c[0]?.id);
    for (const item of added) expect(persistedIds).toContain(item.id);

    // Second load is a no-op.
    expect(await useStore.getState().loadDemoCanvas()).toEqual([]);

    const removed = await useStore.getState().removeDemoCanvas();
    expect(removed).toHaveLength(added.length);
    expect(useStore.getState().items).toEqual([]);
    expect(idb.deleteItem).toHaveBeenCalledWith(added[0].id);
  });
});
