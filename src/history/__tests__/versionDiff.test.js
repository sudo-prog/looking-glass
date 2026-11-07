import { diffSnapshots, summariseDiff, collectChangedFields, toItems } from '../versionDiff.js';

describe('versionDiff.diffSnapshots', () => {
  test('reports an element present only in the newer snapshot as added', () => {
    const diff = diffSnapshots({ items: [{ id: 'a' }] }, { items: [{ id: 'a' }, { id: 'b' }] });
    expect(diff.added).toEqual(['b']);
    expect(diff.removed).toEqual([]);
    expect(diff.changed).toEqual([]);
  });

  test('reports an element present only in the older snapshot as removed', () => {
    const diff = diffSnapshots({ items: [{ id: 'a' }, { id: 'b' }] }, { items: [{ id: 'a' }] });
    expect(diff.removed).toEqual(['b']);
    expect(diff.added).toEqual([]);
  });

  test('reports a changed top-level field by name', () => {
    const before = { items: [{ id: 'a', x: 1, y: 2 }] };
    const after = { items: [{ id: 'a', x: 9, y: 2 }] };
    const diff = diffSnapshots(before, after);
    expect(diff.changed).toHaveLength(1);
    expect(diff.changed[0].id).toBe('a');
    expect(diff.changed[0].fields).toEqual(['x']);
  });

  test('recurses one level into props and reports the nested field name', () => {
    const before = { items: [{ id: 'a', props: { fontSize: 12, colour: 'red' } }] };
    const after = { items: [{ id: 'a', props: { fontSize: 18, colour: 'red' } }] };
    const diff = diffSnapshots(before, after);
    expect(diff.changed).toEqual([{ id: 'a', fields: ['props.fontSize'] }]);
  });

  test('identical snapshots produce no changes and a full unchanged count', () => {
    const snap = { items: [{ id: 'a', x: 1 }, { id: 'b', x: 2 }] };
    const diff = diffSnapshots(snap, JSON.parse(JSON.stringify(snap)));
    expect(diff.added).toEqual([]);
    expect(diff.removed).toEqual([]);
    expect(diff.changed).toEqual([]);
    expect(diff.unchangedCount).toBe(2);
  });

  test('a pure reorder reports no change', () => {
    const diff = diffSnapshots({ items: [{ id: 'a' }, { id: 'b' }] }, { items: [{ id: 'b' }, { id: 'a' }] });
    expect(diff.changed).toEqual([]);
    expect(diff.unchangedCount).toBe(2);
  });

  test('an empty "before" reports every element as added', () => {
    const diff = diffSnapshots({ items: [] }, { items: [{ id: 'a' }, { id: 'b' }] });
    expect(diff.added).toEqual(['a', 'b']);
    expect(diff.unchangedCount).toBe(0);
  });

  test('null and undefined snapshots do not throw', () => {
    expect(() => diffSnapshots(null, null)).not.toThrow();
    expect(() => diffSnapshots(undefined, { items: [] })).not.toThrow();
    expect(diffSnapshots(null, null)).toEqual({ added: [], removed: [], changed: [], unchangedCount: 0 });
  });

  test('accepts a bare items array as a snapshot', () => {
    const diff = diffSnapshots([{ id: 'a' }], [{ id: 'a' }, { id: 'b' }]);
    expect(diff.added).toEqual(['b']);
  });

  test('ignores records without an id', () => {
    const diff = diffSnapshots({ items: [{ id: 'a' }] }, { items: [{ id: 'a' }, { x: 1 }] });
    expect(diff.added).toEqual([]);
    expect(diff.unchangedCount).toBe(1);
  });
});

describe('versionDiff.summariseDiff', () => {
  test('formats counts compactly', () => {
    expect(summariseDiff({ added: ['a'], removed: ['b'], changed: [{ id: 'c' }] })).toBe('+1 \u22121 ~1');
  });

  test('reports no changes when everything is empty', () => {
    expect(summariseDiff({ added: [], removed: [], changed: [] })).toBe('no changes');
  });

  test('handles a missing diff object', () => {
    expect(summariseDiff(undefined)).toBe('no changes');
  });
});

describe('versionDiff helpers', () => {
  test('toItems normalises snapshots', () => {
    expect(toItems({ items: [{ id: 'a' }] })).toEqual([{ id: 'a' }]);
    expect(toItems([{ id: 'a' }])).toEqual([{ id: 'a' }]);
    expect(toItems(null)).toEqual([]);
    expect(toItems({})).toEqual([]);
  });

  test('collectChangedFields compares nested props keys', () => {
    const fields = collectChangedFields({ props: { a: 1, b: 2 } }, { props: { a: 1, b: 3 } });
    expect(fields).toEqual(['props.b']);
  });
});
