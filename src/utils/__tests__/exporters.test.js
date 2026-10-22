// src/utils/__tests__/exporters.test.js
import {
  JSON_EXPORT_VERSION,
  exportToJSON,
  validateImportJSON,
  migrateV01ToV03,
} from '../export/jsonExport.js';

describe('JSON Export round-trip', () => {
  test('exportToJSON produces version + name + canvases payload', () => {
    const canvas = {
      id: 'c-1',
      name: 'Canvas One',
      created_at: 1000,
      updated_at: 2000,
      viewport: { x: 0, y: 0, scale: 1 },
      items: [{
        id: 'i-1', type: 'note', created_at: 1500, updated_at: 1600,
        x: 10, y: 20, width: 320, height: 200, rotation: 0, z_index: 0,
        content: { title: 'T', description: 'D', url: 'https://x.com' },
        meta: { tags: ['a'] },
        style: { background: '#fff' },
      }],
    };
    const json = exportToJSON(canvas, [canvas]);
    const parsed = JSON.parse(json);
    expect(parsed.version).toBe(JSON_EXPORT_VERSION);
    expect(parsed.name).toBe('looking-glass-export');
    expect(parsed.active_canvas_id).toBe('c-1');
    expect(parsed.canvases).toHaveLength(1);
    expect(parsed.canvases[0].items[0].content.title).toBe('T');
  });

  test('pretty=false produces compact JSON', () => {
    const canvas = { id: 'c', name: 'n', created_at: 1, updated_at: 1, viewport: { x: 0, y: 0, scale: 1 }, items: [] };
    const json = exportToJSON(canvas, [canvas], { name: 'n', pretty: false });
    expect(json).not.toContain('\n  ');
    expect(JSON.parse(json).name).toBe('n');
  });

  test('accepts custom name option', () => {
    const canvas = { id: 'c', name: 'n', created_at: 1, updated_at: 1, viewport: { x: 0, y: 0, scale: 1 }, items: [] };
    const json = exportToJSON(canvas, [canvas], { name: 'custom' });
    expect(JSON.parse(json).name).toBe('custom');
  });

  test('defaults allCanvases to [canvas] when omitted', () => {
    const canvas = { id: 'c', name: 'n', created_at: 1, updated_at: 1, viewport: { x: 0, y: 0, scale: 1 }, items: [] };
    const json = exportToJSON(canvas);
    expect(JSON.parse(json).canvases).toHaveLength(1);
  });

  test('clamps rotation and z_index fallbacks during export', () => {
    const canvas = {
      id: 'c', name: 'n', created_at: 1, updated_at: 1, viewport: {}, items: [
        { id: 'i', type: 'note', created_at: 1, updated_at: 1, content: {}, meta: {}, style: null },
      ],
    };
    const json = exportToJSON(canvas, [canvas]);
    const item = JSON.parse(json).canvases[0].items[0];
    expect(item.rotation).toBe(0);
    expect(item.z_index).toBe(0);
  });
});

describe('validateImportJSON', () => {
  test('accepts a valid v0.3 multi-canvas payload', () => {
    const json = JSON.stringify({
      version: '0.3.0', name: 'x', active_canvas_id: 'c-1', canvases: [{ id: 'c-1', name: 'n', viewport: {}, items: [] }],
    });
    const result = validateImportJSON(json);
    expect(result.ok).toBe(true);
    expect(result.data.version).toBe('0.3.0');
  });

  test('accepts a valid v0.1 single-canvas payload', () => {
    const json = JSON.stringify({
      version: '0.1.0', name: 'old', id: 'c-1', viewport: {}, items: [],
    });
    const result = validateImportJSON(json);
    expect(result.ok).toBe(true);
  });

  test('rejects invalid JSON', () => {
    expect(validateImportJSON('nope').ok).toBe(false);
    expect(validateImportJSON('nope').error).toBe('Invalid JSON');
  });

  test('rejects non-object JSON roots', () => {
    const result = validateImportJSON('[1,2,3]');
    expect(result.ok).toBe(false);
    expect(result.error).toBe('Unsupported export version: unknown');
  });

  test('rejects unsupported versions', () => {
    const json = JSON.stringify({ version: '9.9.9', items: [] });
    const result = validateImportJSON(json);
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/Unsupported export version/);
  });
});

describe('migrateV01ToV03', () => {
  test('converts single-canvas to multi-canvas shape', () => {
    const v01 = {
      version: '0.1.0', name: 'Old', id: 'c-1', created_at: 1000, updated_at: 2000,
      viewport: { x: 0, y: 0, scale: 1 }, items: [{ id: 'i-1', type: 'note' }],
    };
    const migrated = migrateV01ToV03(v01);
    expect(migrated.version).toBe(JSON_EXPORT_VERSION);
    expect(migrated.name).toBe('Old');
    expect(migrated.active_canvas_id).toBe('c-1');
    expect(migrated.canvases).toHaveLength(1);
    expect(migrated.canvases[0].items).toHaveLength(1);
    expect(migrated.canvases[0].items[0].id).toBe('i-1');
  });

  test('defaults missing canvas name and viewport', () => {
    const migrated = migrateV01ToV03({ version: '0.1.0', id: 'c', items: [] });
    expect(migrated.name).toBe('migrated-export');
    expect(migrated.canvases[0].name).toBe('My Canvas');
    expect(migrated.canvases[0].viewport).toEqual({ x: 0, y: 0, scale: 1 });
  });

  test('round-trips: migrate -> validateImportJSON succeeds', () => {
    const v01 = { version: '0.1.0', id: 'c', name: 'N', items: [] };
    const migrated = migrateV01ToV03(v01);
    const json = JSON.stringify(migrated);
    const result = validateImportJSON(json);
    expect(result.ok).toBe(true);
    expect(result.data.canvases).toHaveLength(1);
  });
});
