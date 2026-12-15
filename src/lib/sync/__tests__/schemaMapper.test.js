// src/lib/sync/__tests__/schemaMapper.test.js
/**
 * Focused tests for the Supabase schema mapper. These pin the blocking
 * round-trip bugs: jsonb returned as a parsed object (not a string), the
 * layout fields (width/height/rotation/z_index/created_at) surviving
 * toSupabase -> fromSupabase, and invalid/missing updated_at never
 * becoming NaN.
 */
import { describe, it, expect, vi } from 'vitest';
import {
  toSupabase,
  fromSupabase,
  canvasToSupabase,
  canvasFromSupabase,
  parseJsonb,
} from '../schemaMapper.js';

const localItem = {
  id: 'i1',
  canvas_id: 'c1',
  user_id: undefined,
  type: 'note',
  x: 10,
  y: 20,
  width: 280,
  height: 180,
  rotation: 15,
  z_index: 7,
  created_at: 1700000000000,
  updated_at: 1700000001000,
  content: { title: 'Hi', text: 'body' },
  meta: { tags: ['a'], pinned: true },
  style: { opacity: 0.5 },
};

describe('schemaMapper item round-trip', () => {
  it('preserves width/height/rotation/z_index/created_at and content', () => {
    const row = toSupabase(localItem);
    // Layout fields ride inside the jsonb payload (no table columns for them).
    const payload = JSON.parse(row.payload);
    expect(payload.width).toBe(280);
    expect(payload.height).toBe(180);
    expect(payload.rotation).toBe(15);
    expect(payload.z_index).toBe(7);
    expect(payload.created_at).toBe(1700000000000);

    const back = fromSupabase(row);
    expect(back.width).toBe(280);
    expect(back.height).toBe(180);
    expect(back.rotation).toBe(15);
    expect(back.z_index).toBe(7);
    expect(back.created_at).toBe(1700000000000);
    expect(back.content.title).toBe('Hi');
    expect(back.meta.tags).toEqual(['a']);
    expect(back.style.opacity).toBe(0.5);
    expect(back.updated_at).toBe(localItem.updated_at);
  });

  it('accepts a jsonb payload returned as an object, not a string', () => {
    const row = {
      id: 'i2',
      canvas_id: 'c1',
      type: 'note',
      x: 1,
      y: 2,
      payload: {
        content: { title: 'Object payload' },
        meta: { tags: ['obj'] },
        style: {},
        width: 300,
        height: 200,
        rotation: 90,
        z_index: 3,
        created_at: 42,
      },
      updated_at: '2026-01-01T00:00:00.000Z',
    };
    const item = fromSupabase(row);
    expect(item.content.title).toBe('Object payload');
    expect(item.meta.tags).toEqual(['obj']);
    expect(item.width).toBe(300);
    expect(item.rotation).toBe(90);
    expect(item.z_index).toBe(3);
    expect(item.created_at).toBe(42);
    expect(item.updated_at).toBe(Date.parse('2026-01-01T00:00:00.000Z'));
  });

  it('still parses a JSON-string payload', () => {
    const item = fromSupabase({
      id: 'i3',
      canvas_id: 'c1',
      type: 'note',
      x: 0,
      y: 0,
      payload: JSON.stringify({
        content: { title: 'String payload' },
        width: 111,
      }),
      updated_at: 5,
    });
    expect(item.content.title).toBe('String payload');
    expect(item.width).toBe(111);
    expect(item.updated_at).toBe(5);
  });

  it('tolerates invalid/missing updated_at without producing NaN', () => {
    vi.spyOn(Date, 'now').mockReturnValue(999);
    try {
      for (const bad of [undefined, null, '', 'not-a-date', NaN]) {
        const item = fromSupabase({
          id: 'i4', canvas_id: 'c1', type: 'note', x: 0, y: 0, payload: {}, updated_at: bad,
        });
        expect(Number.isFinite(item.updated_at)).toBe(true);
        expect(item.updated_at).toBe(999);
      }
      const row = toSupabase({ ...localItem, updated_at: 'garbage' });
      expect(Number.isFinite(Date.parse(row.updated_at))).toBe(true);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it('tolerates a missing/invalid payload', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const item = fromSupabase({
        id: 'i5', canvas_id: 'c1', type: 'note', x: 0, y: 0, payload: '{nope', updated_at: 1,
      });
      expect(item.content.title).toBe('');
      expect(fromSupabase({ id: 'i6', payload: null, updated_at: 1 }).content.title).toBe('');
    } finally {
      warn.mockRestore();
    }
  });
});

describe('schemaMapper canvas round-trip', () => {
  it('accepts a jsonb viewport object and a string viewport', () => {
    const fromObject = canvasFromSupabase({
      id: 'c1', title: 'Obj', viewport: { x: 5, y: 6, scale: 2 }, updated_at: '2026-01-01T00:00:00.000Z',
    });
    expect(fromObject.name).toBe('Obj');
    expect(fromObject.viewport).toEqual({ x: 5, y: 6, scale: 2 });
    expect(fromObject.updated_at).toBe(Date.parse('2026-01-01T00:00:00.000Z'));

    const fromString = canvasFromSupabase({
      id: 'c1', title: 'Str', viewport: '{"x":1,"y":2,"scale":1}', updated_at: 7,
    });
    expect(fromString.viewport).toEqual({ x: 1, y: 2, scale: 1 });
    expect(fromString.updated_at).toBe(7);
  });

  it('tolerates invalid/missing viewport and updated_at', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const canvas = canvasFromSupabase({ id: 'c2', title: 'Bad', viewport: '{nope', updated_at: 'junk' });
      expect(canvas.viewport).toEqual({ x: 0, y: 0, scale: 1 });
      expect(Number.isFinite(canvas.updated_at)).toBe(true);
    } finally {
      warn.mockRestore();
    }
  });

  it('canvasToSupabase emits title + JSON viewport and a finite updated_at', () => {
    const row = canvasToSupabase({
      id: 'c3', name: 'Round', viewport: { x: 1, y: 1, scale: 1 }, updated_at: 5,
    });
    expect(row.title).toBe('Round');
    expect(JSON.parse(row.viewport)).toEqual({ x: 1, y: 1, scale: 1 });
    expect(Date.parse(row.updated_at)).toBe(5);
  });
});

describe('parseJsonb', () => {
  it('passes objects through and parses strings', () => {
    expect(parseJsonb({ a: 1 })).toEqual({ a: 1 });
    expect(parseJsonb('{"a":1}')).toEqual({ a: 1 });
    expect(parseJsonb(null)).toEqual({});
    expect(parseJsonb(undefined)).toEqual({});
    expect(parseJsonb('')).toEqual({});
  });

  it('yields {} for non-object primitives (strict-null guard included)', () => {
    for (const bad of [0, false, 42, true]) {
      expect(parseJsonb(bad)).toEqual({});
    }
    expect(parseJsonb('42')).toEqual({});
    expect(parseJsonb('"str"')).toEqual({});
    expect(parseJsonb('null')).toEqual({});
  });
});

describe('schemaMapper shared-default isolation', () => {
  it('gives every item a fresh tags array, never the shared default', () => {
    const a = fromSupabase({ id: 't1', type: 'note', x: 0, y: 0, payload: {}, updated_at: 1 });
    const b = fromSupabase({ id: 't2', type: 'note', x: 0, y: 0, payload: {}, updated_at: 1 });
    expect(a.meta.tags).toEqual([]);
    expect(b.meta.tags).toEqual([]);
    expect(a.meta.tags).not.toBe(b.meta.tags);
    a.meta.tags.push('leaked');
    expect(b.meta.tags).toEqual([]);
    // A later default-built item must not observe the mutation either.
    const c = fromSupabase({ id: 't3', type: 'note', x: 0, y: 0, payload: null, updated_at: 1 });
    expect(c.meta.tags).toEqual([]);
  });

  it('copies a provided tags array instead of aliasing the row array', () => {
    const rowTags = ['x', 'y'];
    const item = fromSupabase({
      id: 't4', type: 'note', x: 0, y: 0,
      payload: { meta: { tags: rowTags } }, updated_at: 1,
    });
    expect(item.meta.tags).toEqual(['x', 'y']);
    expect(item.meta.tags).not.toBe(rowTags);
    item.meta.tags.push('z');
    expect(rowTags).toEqual(['x', 'y']);
  });

  it('falls back to a fresh [] when payload tags is not an array', () => {
    for (const badTags of ['nope', 5, null, { a: 1 }]) {
      const item = fromSupabase({
        id: 't5', type: 'note', x: 0, y: 0,
        payload: { meta: { tags: badTags } }, updated_at: 1,
      });
      expect(item.meta.tags).toEqual([]);
    }
  });
});

describe('schemaMapper invalid mapper input', () => {
  const badInputs = [null, undefined, 42, 'str', true, [], () => {}];

  it('fromSupabase never throws on null/primitive/array input', () => {
    vi.spyOn(Date, 'now').mockReturnValue(999);
    try {
      for (const bad of badInputs) {
        let item;
        expect(() => { item = fromSupabase(bad); }).not.toThrow();
        expect(item.id).toBeUndefined();
        expect(item.content.title).toBe('');
        expect(item.meta.tags).toEqual([]);
        expect(Number.isFinite(item.updated_at)).toBe(true);
        expect(item.updated_at).toBe(999);
      }
    } finally {
      vi.restoreAllMocks();
    }
  });

  it('canvasFromSupabase never throws on null/primitive/array input', () => {
    vi.spyOn(Date, 'now').mockReturnValue(999);
    try {
      for (const bad of badInputs) {
        let canvas;
        expect(() => { canvas = canvasFromSupabase(bad); }).not.toThrow();
        expect(canvas.viewport).toEqual({ x: 0, y: 0, scale: 1 });
        expect(Number.isFinite(canvas.updated_at)).toBe(true);
      }
    } finally {
      vi.restoreAllMocks();
    }
  });

  it('toSupabase never throws on null/primitive/array input', () => {
    for (const bad of badInputs) {
      let row;
      expect(() => { row = toSupabase(bad); }).not.toThrow();
      expect(row.id).toBeUndefined();
      expect(Number.isFinite(Date.parse(row.updated_at))).toBe(true);
      const payload = JSON.parse(row.payload);
      expect(payload).toEqual(expect.objectContaining({}));
      expect(Object.keys(payload)).not.toContain('0');
    }
  });

  it('canvasToSupabase never throws on null/primitive/array input', () => {
    for (const bad of badInputs) {
      let row;
      expect(() => { row = canvasToSupabase(bad); }).not.toThrow();
      expect(row.id).toBeUndefined();
      expect(JSON.parse(row.viewport)).toEqual({ x: 0, y: 0, scale: 1 });
      expect(Number.isFinite(Date.parse(row.updated_at))).toBe(true);
    }
  });

  it('tolerates an array payload / primitive nested fields', () => {
    let item;
    expect(() => {
      item = fromSupabase({
        id: 'n1', type: 'note', x: 0, y: 0,
        payload: [1, 2, 3], updated_at: 1,
      });
    }).not.toThrow();
    expect(item.content.title).toBe('');

    expect(() => {
      item = fromSupabase({
        id: 'n2', type: 'note', x: 0, y: 0,
        payload: { content: 'str', meta: 7, style: null }, updated_at: 1,
      });
    }).not.toThrow();
    expect(item.content.title).toBe('');
    expect(item.meta.tags).toEqual([]);
    expect(item.style.opacity).toBe(1);

    expect(() => {
      canvasFromSupabase({ id: 'n3', title: 'T', viewport: [1, 2], updated_at: 1 });
    }).not.toThrow();
  });
});
