import { createAutosave, snapshotKey } from '../versionAutosave.js';

describe('versionAutosave.snapshotKey', () => {
  test('is stable for structurally equal snapshots', () => {
    expect(snapshotKey({ items: [{ id: 'a' }] })).toBe(snapshotKey({ items: [{ id: 'a' }] }));
  });

  test('differs when the content differs', () => {
    expect(snapshotKey({ items: [{ id: 'a' }] })).not.toBe(snapshotKey({ items: [{ id: 'b' }] }));
  });

  test('handles undefined', () => {
    expect(snapshotKey(undefined)).toBe('null');
  });
});

describe('versionAutosave.createAutosave', () => {
  test('requires a canvasId', () => {
    expect(() => createAutosave({ getSnapshot: () => ({}), save: () => Promise.resolve() })).toThrow(/canvasId/);
  });

  test('requires getSnapshot and save', () => {
    expect(() => createAutosave({ canvasId: 'c1' })).toThrow(/getSnapshot/);
  });

  test('capture saves once, then deduplicates an identical snapshot', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const autosave = createAutosave({ canvasId: 'c1', getSnapshot: () => ({ items: [{ id: 'a' }] }), save });

    await expect(autosave.capture()).resolves.toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('c1', { items: [{ id: 'a' }] });

    await expect(autosave.capture()).resolves.toBe(false);
    expect(save).toHaveBeenCalledTimes(1);
    expect(autosave.savedCount).toBe(1);
  });

  test('capture skips null snapshots', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const autosave = createAutosave({ canvasId: 'c1', getSnapshot: () => null, save });
    await expect(autosave.capture()).resolves.toBe(false);
    expect(save).not.toHaveBeenCalled();
  });

  test('capture runs prune after a successful save', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const prune = vi.fn().mockResolvedValue(undefined);
    const autosave = createAutosave({ canvasId: 'c1', getSnapshot: () => ({ items: [] }), save, prune });
    await autosave.capture();
    expect(prune).toHaveBeenCalledTimes(1);
  });

  test('start captures immediately, then stop clears the interval', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const autosave = createAutosave({
      canvasId: 'c1',
      getSnapshot: () => ({ items: [{ id: 'a' }] }),
      save,
      intervalMs: 100000,
    });

    expect(autosave.isRunning()).toBe(false);
    autosave.start();
    expect(autosave.isRunning()).toBe(true);

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(save).toHaveBeenCalledTimes(1);

    autosave.stop();
    expect(autosave.isRunning()).toBe(false);
  });

  test('a changed snapshot is saved on the next capture', async () => {
    let items = [{ id: 'a' }];
    const save = vi.fn().mockResolvedValue(undefined);
    const autosave = createAutosave({ canvasId: 'c1', getSnapshot: () => ({ items }), save });

    await autosave.capture();
    items = [{ id: 'a' }, { id: 'b' }];
    await expect(autosave.capture()).resolves.toBe(true);
    expect(save).toHaveBeenCalledTimes(2);
  });

  test('dispose stops the interval and blocks further captures', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const autosave = createAutosave({
      canvasId: 'c1',
      getSnapshot: () => ({ items: [] }),
      save,
      intervalMs: 100000,
    });

    autosave.start();
    autosave.dispose();
    expect(autosave.isRunning()).toBe(false);
    await expect(autosave.capture()).resolves.toBe(false);
  });
});
