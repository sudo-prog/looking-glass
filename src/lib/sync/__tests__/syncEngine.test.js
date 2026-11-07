import { SyncEngine } from '../syncEngine.js';
import { offlineQueue } from '../offlineQueue.js';
import * as storeModule from '../../../data/store.js';

vi.mock('../../../data/store.js', () => ({
  store: {
    upsertItem: vi.fn().mockResolvedValue(undefined),
    deleteItem: vi.fn().mockResolvedValue(undefined),
  },
}));

function makeRemote(state) {
  return {
    fetchRemoteState: vi.fn().mockResolvedValue(state),
    pushLocalState: vi.fn().mockResolvedValue({ pushed: 0 }),
  };
}

describe('SyncEngine', () => {
  test('applies a newer remote record (last-write-wins)', async () => {
    const applyRemoteState = vi.fn().mockResolvedValue(undefined);
    const newer = { id: 'a', updated_at: 200 };
    const engine = new SyncEngine({
      getLocalState: vi.fn().mockResolvedValue({ canvases: [], items: [{ id: 'a', updated_at: 100 }] }),
      applyRemoteState,
      remote: makeRemote({ canvases: [], items: [newer] }),
    });

    const totals = await engine._pullChanges();

    expect(totals.updated).toBe(1);
    expect(totals.added).toBe(0);
    expect(applyRemoteState).toHaveBeenCalledTimes(1);
    expect(applyRemoteState).toHaveBeenCalledWith({ canvases: [], items: [newer] });
  });

  test('skips an older remote record and does not apply it', async () => {
    const applyRemoteState = vi.fn().mockResolvedValue(undefined);
    const engine = new SyncEngine({
      getLocalState: vi.fn().mockResolvedValue({ canvases: [], items: [{ id: 'a', updated_at: 100 }] }),
      applyRemoteState,
      remote: makeRemote({ canvases: [], items: [{ id: 'a', updated_at: 50 }] }),
    });

    const totals = await engine._pullChanges();

    expect(totals.skipped).toBe(1);
    expect(totals.updated).toBe(0);
    expect(applyRemoteState).not.toHaveBeenCalled();
  });

  test('counts remote-only records as added', async () => {
    const applyRemoteState = vi.fn().mockResolvedValue(undefined);
    const engine = new SyncEngine({
      getLocalState: vi.fn().mockResolvedValue({ canvases: [], items: [] }),
      applyRemoteState,
      remote: makeRemote({ canvases: [{ id: 'z', updated_at: 1 }], items: [] }),
    });

    const totals = await engine._pullChanges();

    expect(totals.added).toBe(1);
    expect(applyRemoteState).toHaveBeenCalledWith({ canvases: [{ id: 'z', updated_at: 1 }], items: [] });
  });

  test('never drops local-only records', async () => {
    const applyRemoteState = vi.fn().mockResolvedValue(undefined);
    const engine = new SyncEngine({
      getLocalState: vi.fn().mockResolvedValue({ canvases: [{ id: 'local-only', updated_at: 1 }], items: [] }),
      applyRemoteState,
      remote: makeRemote({ canvases: [{ id: 'remote', updated_at: 5 }], items: [] }),
    });

    await engine._pullChanges();

    const appliedPayload = applyRemoteState.mock.calls[0][0];
    const appliedIds = [...appliedPayload.canvases, ...appliedPayload.items].map((r) => r.id);
    expect(appliedIds).toContain('remote');
    expect(appliedIds).not.toContain('local-only');
  });

  test('does nothing when no remote adapter is attached', async () => {
    const applyRemoteState = vi.fn();
    const engine = new SyncEngine({
      getLocalState: vi.fn().mockResolvedValue({ canvases: [], items: [] }),
      applyRemoteState,
    });

    await expect(engine.pullChanges()).resolves.toEqual({ added: 0, updated: 0, skipped: 0 });
    expect(applyRemoteState).not.toHaveBeenCalled();
  });

  test('pushChanges reaches remote.pushLocalState', async () => {
    const fakeRemote = makeRemote({ canvases: [], items: [] });
    const engine = new SyncEngine({
      getLocalState: vi.fn().mockResolvedValue({ canvases: [{ id: 'c1', updated_at: 5 }], items: [] }),
      applyRemoteState: vi.fn(),
      remote: fakeRemote,
    });

    await engine._pushChanges();

    expect(fakeRemote.pushLocalState).toHaveBeenCalledWith({ canvases: [{ id: 'c1', updated_at: 5 }], items: [] });
  });

  test('startSync resolves without hanging', async () => {
    const engine = new SyncEngine({
      getLocalState: vi.fn().mockResolvedValue({ canvases: [], items: [] }),
      applyRemoteState: vi.fn(),
      remote: makeRemote({ canvases: [], items: [] }),
    });

    const raced = await Promise.race([
      engine.startSync().then(() => 'resolved'),
      new Promise((resolve) => setTimeout(() => resolve('timeout'), 500)),
    ]);

    expect(raced).toBe('resolved');
    engine.stopSync();
  });

  test('stopSync halts the loop', async () => {
    const engine = new SyncEngine({
      getLocalState: vi.fn().mockResolvedValue({ canvases: [], items: [] }),
      applyRemoteState: vi.fn(),
      remote: makeRemote({ canvases: [], items: [] }),
    });

    await engine.startSync();
    expect(engine.getStatus().syncing).toBe(true);
    engine.stopSync();
    expect(engine.getStatus().syncing).toBe(false);
  });

  test('drains the offline queue on success', async () => {
    await offlineQueue.clear();
    const payload = { id: 'q1', updated_at: 1 };
    offlineQueue.enqueue({ type: 'INSERT_ITEM', payload });

    const engine = new SyncEngine({
      getLocalState: vi.fn().mockResolvedValue({ canvases: [], items: [] }),
      applyRemoteState: vi.fn(),
      remote: makeRemote({ canvases: [], items: [] }),
    });

    await engine._pushChanges();

    expect(await offlineQueue.getCount()).toBe(0);
    expect(storeModule.store.upsertItem).toHaveBeenCalledWith(payload);
    expect(engine.getStatus().offlineChanges).toBe(0);

    await offlineQueue.clear();
  });

  test('keeps a mutation queued when applying it fails', async () => {
    await offlineQueue.clear();
    storeModule.store.upsertItem.mockRejectedValueOnce(new Error('idb down'));
    offlineQueue.enqueue({ type: 'INSERT_ITEM', payload: { id: 'q2', updated_at: 2 } });

    const engine = new SyncEngine({
      getLocalState: vi.fn().mockResolvedValue({ canvases: [], items: [] }),
      applyRemoteState: vi.fn(),
      remote: makeRemote({ canvases: [], items: [] }),
    });

    await engine._pushChanges();

    expect(await offlineQueue.getCount()).toBe(1);
    await offlineQueue.clear();
  });
});
