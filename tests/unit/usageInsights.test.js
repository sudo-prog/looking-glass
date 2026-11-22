import { describe, it, expect } from 'vitest';
import {
  USAGE_EVENT_KINDS,
  EVENT_CAP,
  SESSION_GAP_MS,
  isValidEvent,
  appendEvent,
  summarize,
  formatDuration,
} from '../../src/lib/analytics/usageInsights.js';

describe('usageInsights', () => {
  it('exposes a frozen array of allowed kinds', () => {
    expect(Array.isArray(USAGE_EVENT_KINDS)).toBe(true);
    expect(() => USAGE_EVENT_KINDS.push('nope')).toThrow();
    expect(USAGE_EVENT_KINDS).toContain('animation_apply');
  });

  it('summarize([]) returns zeroed shape with empty lists', () => {
    const s = summarize([]);
    expect(s.totalEvents).toBe(0);
    expect(s.validEvents).toBe(0);
    expect(s.droppedEvents).toBe(0);
    expect(s.sessions).toBe(0);
    expect(s.totalTimeMs).toBe(0);
    expect(s.timeByKindMs).toEqual({});
    expect(s.firstSeen).toBeNull();
    expect(s.lastSeen).toBeNull();
    expect(s.mostUsedAnimations).toEqual([]);
    expect(s.mostUsedStyles).toEqual([]);
    expect(s.mostUsedBlockTypes).toEqual([]);
  });

  it.each([undefined, null, 42, 'hello', {}])('summarize handles non-array input %p without throwing', (input) => {
    expect(() => summarize(input)).not.toThrow();
    const s = summarize(input);
    expect(s.totalEvents).toBe(0);
    expect(s.validEvents).toBe(0);
    expect(s.sessions).toBe(0);
    expect(s.firstSeen).toBeNull();
  });

  it('drops entirely invalid events from an array', () => {
    const s = summarize([
      null, undefined, 7, 'x', {}, { ts: 1 }, { kind: 'animation_apply' }, { ts: NaN, kind: 'animation_apply' }
    ]);
    expect(s.totalEvents).toBe(8);
    expect(s.validEvents).toBe(0);
    expect(s.droppedEvents).toBe(8);
  });

  it('splits sessions at exactly SESSION_GAP_MS + 1 but not at SESSION_GAP_MS', () => {
    const base = 1000;
    const sameGap = summarize([
      { ts: base, kind: 'scene_open' },
      { ts: base + SESSION_GAP_MS, kind: 'scene_close' },
    ]);
    expect(sameGap.sessions).toBe(1);

    const newGap = summarize([
      { ts: base, kind: 'scene_open' },
      { ts: base + SESSION_GAP_MS + 1, kind: 'scene_close' },
    ]);
    expect(newGap.sessions).toBe(2);
  });

  it('appendEvent enforces ring-buffer cap and drops oldest', () => {
    let events = [];
    for (let i = 0; i < EVENT_CAP + 5; i++) {
      events = appendEvent(events, { ts: 1000 + i, kind: 'animation_apply' });
    }
    expect(events.length).toBe(EVENT_CAP);
    expect(events[0].ts).toBe(1000 + 5);
    expect(events[EVENT_CAP - 1].ts).toBe(1000 + EVENT_CAP + 4);
  });

  it('appendEvent never mutates the input array', () => {
    const input = [{ ts: 1, kind: 'scene_open' }];
    const snapshot = [...input];
    const out = appendEvent(input, { ts: 2, kind: 'scene_close' });
    expect(input).toEqual(snapshot);
    expect(out.length).toBe(2);
    expect(out[0].ts).toBe(1);
  });

  it('appendEvent ignores invalid events and returns a new array', () => {
    const input = [{ ts: 1, kind: 'scene_open' }];
    const out = appendEvent(input, { ts: NaN, kind: 'scene_open' });
    expect(out).toEqual(input);
    expect(out).not.toBe(input);
  });

  it('ranks most-used ids with count DESC then id ASC tie-break', () => {
    const events = [
      { ts: 1, kind: 'animation_apply', payload: { animationId: 'b' } },
      { ts: 2, kind: 'animation_apply', payload: { animationId: 'a' } },
      { ts: 3, kind: 'animation_apply', payload: { animationId: 'c' } },
      { ts: 4, kind: 'animation_apply', payload: { animationId: 'a' } },
      { ts: 5, kind: 'animation_apply', payload: { animationId: 'b' } },
      { ts: 6, kind: 'animation_apply', payload: { animationId: 'c' } },
    ];
    const s = summarize(events);
    // a,b,c all count 2 -> tie broken by id ascending
    expect(s.mostUsedAnimations.map(x => x.id)).toEqual(['a', 'b', 'c']);
  });

  it.each([
    [0, '0s'],
    [-5, '0s'],
    [NaN, '0s'],
    [30000, '30s'],
    [125000, '2m 05s'],
    [3723000, '1h 02m'],
  ])('formatDuration(%p) => %p', (ms, expected) => {
    expect(formatDuration(ms)).toBe(expected);
  });

  it('firstSeen/lastSeen are min/max of valid ts only', () => {
    const s = summarize([
      { ts: 500, kind: 'scene_open' },
      { ts: 100, kind: 'animation_apply', payload: { animationId: 'x' } },
      { ts: 'nope', kind: 'scene_close' },
      { ts: 900, kind: 'style_apply', payload: { styleId: 'y' } },
    ]);
    expect(s.firstSeen).toBe(100);
    expect(s.lastSeen).toBe(900);
  });

  it('drops unknown kinds and non-finite ts from validEvents', () => {
    const s = summarize([
      { ts: 1, kind: 'teleport' },
      { ts: Infinity, kind: 'scene_open' },
      { ts: 2, kind: 'scene_open' },
    ]);
    expect(s.validEvents).toBe(1);
    expect(s.droppedEvents).toBe(2);
  });

  it('totalTimeMs excludes the cross-session gap', () => {
    const events = [
      { ts: 0, kind: 'scene_open' },
      { ts: 1000, kind: 'animation_apply', payload: { animationId: 'a' } },
      { ts: 1000 + SESSION_GAP_MS + 5000, kind: 'scene_close' }, // new session
      { ts: 1000 + SESSION_GAP_MS + 6000, kind: 'scene_close' },
    ];
    const s = summarize(events);
    expect(s.sessions).toBe(2);
    // Within-session gaps: 1000-0=1000 and 6000-5000-offset... compute precisely:
    // session1: 0 -> 1000 (gap 1000)
    // session2: (1000+GAP+5000) -> (1000+GAP+6000) gap 1000
    expect(s.totalTimeMs).toBe(2000);
    // Gaps are attributed to the action that PRECEDED them:
    // session 1: scene_open -> animation_apply gives scene_open 1000ms.
    // session 2: scene_close -> scene_close gives scene_close 1000ms.
    expect(s.timeByKindMs['scene_open']).toBe(1000);
    expect(s.timeByKindMs['scene_close']).toBe(1000);
    expect(s.timeByKindMs['animation_apply']).toBeUndefined();
  });

  it('attributes each within-session gap to the earlier event kind', () => {
    const s = summarize([
      { ts: 0, kind: 'scene_open' },
      { ts: 500, kind: 'animation_apply' },
      { ts: 1200, kind: 'export' },
    ]);
    expect(s.totalTimeMs).toBe(1200);
    expect(s.timeByKindMs['scene_open']).toBe(500);
    expect(s.timeByKindMs['animation_apply']).toBe(700);
    expect(s.timeByKindMs['export']).toBeUndefined();
  });
});
