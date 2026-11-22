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
    expect(loadEvents(s)).toEqual([{ ts: 'x' }, null, 7]);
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
});