import { describe, it, expect } from 'vitest';
import { loadEvents, saveEvents, recordEvent, clearEvents, USAGE_KEY } from '../../src/lib/analytics/usageStore.js';

function makeStorage(initial = {}) {
  const store = { ...initial };
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
    clear: () => { for (const k of Object.keys(store)) delete store[k]; },
  };
}

describe('usageStore guards', () => {
  it('exposes the exact storage key', () => {
    expect(USAGE_KEY).toBe('lg_usage_events');
  });

  it('loadEvents returns [] when storage is undefined', () => {
    expect(loadEvents(undefined)).toEqual([]);
  });

  it('loadEvents returns [] when getItem returns null', () => {
    const s = makeStorage();
    expect(loadEvents(s)).toEqual([]);
  });

  it('loadEvents returns [] when stored value is not valid JSON', () => {
    const s = makeStorage({ 'lg_usage_events': 'not-json{' });
    expect(loadEvents(s)).toEqual([]);
  });

  it('loadEvents returns [] when stored value is JSON but not an array', () => {
    const s = makeStorage({ 'lg_usage_events': JSON.stringify({ nope: 1 }) });
    expect(loadEvents(s)).toEqual([]);
  });

  it('loadEvents returns [] when stored value is a JSON array of garbage', () => {
    const s = makeStorage({ 'lg_usage_events': JSON.stringify([{ ts: 'x' }, null, 7]) });
    expect(loadEvents(s)).toEqual([]);
  });

  it('loadEvents keeps only the valid entries from a partially valid array', () => {
    const valid = [
      { ts: 1, kind: 'scene_open' },
      { ts: 2, kind: 'animation_apply', payload: { animationId: 'a' } },
    ];
    const s = makeStorage({
      'lg_usage_events': JSON.stringify([
        { ts: 'x' },
        valid[0],
        null,
        { kind: 'scene_close' },
        valid[1],
        7,
        { ts: Infinity, kind: 'scene_open' },
      ]),
    });
    expect(loadEvents(s)).toEqual(valid);
  });

  it('saveEvents never stores more than EVENT_CAP entries', () => {
    const s = makeStorage();
    const events = Array.from({ length: 3000 }, (_, i) => ({ ts: i, kind: 'animation_apply' }));
    saveEvents(events, s);
    const parsed = JSON.parse(s.getItem(USAGE_KEY));
    expect(parsed.length).toBe(2000);
    expect(parsed[0].ts).toBe(1000);
  });

  it('saveEvents is safe with undefined storage', () => {
    expect(() => saveEvents([{ ts: 1, kind: 'scene_open' }], undefined)).not.toThrow();
  });

  it('recordEvent appends a valid event and stores it', () => {
    const s = makeStorage();
    recordEvent({ ts: 100, kind: 'scene_open' }, s);
    expect(JSON.parse(s.getItem(USAGE_KEY))).toEqual([{ ts: 100, kind: 'scene_open' }]);
  });

  it('recordEvent ignores invalid events', () => {
    const s = makeStorage();
    recordEvent({ ts: NaN, kind: 'scene_open' }, s);
    expect(JSON.parse(s.getItem(USAGE_KEY))).toEqual([]);
  });

  it('clearEvents removes the stored array', () => {
    const s = makeStorage({ 'lg_usage_events': JSON.stringify([{ ts: 1, kind: 'scene_open' }]) });
    clearEvents(s);
    expect(s.getItem(USAGE_KEY)).toBe('[]');
  });

  it('clearEvents is safe with undefined storage', () => {
    expect(() => clearEvents(undefined)).not.toThrow();
  });

  it('never throws when the storage methods themselves throw', () => {
    const hostile = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
    };
    expect(() => loadEvents(hostile)).not.toThrow();
    expect(() => saveEvents([], hostile)).not.toThrow();
    expect(() => recordEvent({ ts: 1, kind: 'scene_open' }, hostile)).not.toThrow();
    expect(() => clearEvents(hostile)).not.toThrow();
  });

  it('recordEvent does not re-read storage on every call', () => {
    let getItemCalls = 0;
    const backing = {};
    const spy = {
      getItem: (k) => {
        getItemCalls += 1;
        return k in backing ? backing[k] : null;
      },
      setItem: (k, v) => { backing[k] = String(v); },
      removeItem: (k) => { delete backing[k]; },
      clear: () => { for (const k of Object.keys(backing)) delete backing[k]; },
    };

    for (let i = 0; i < 50; i += 1) {
      recordEvent({ ts: i + 1, kind: 'animation_apply' }, spy);
    }

    // One read to hydrate the cache, then zero reads for the remaining events.
    expect(getItemCalls).toBe(1);
    expect(getItemCalls).toBeLessThan(50);
    expect(JSON.parse(spy.getItem(USAGE_KEY)).length).toBe(50);
  });
});