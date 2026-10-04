// LOOKING GLASS — Zero-dependency test for JSON Export
// Runs with: node --test tests/unit-node/

import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import {
  JSON_EXPORT_VERSION,
  exportToJSON,
  validateImportJSON,
  migrateV01ToV03
} from '../../src/utils/export/jsonExport.js';

describe('JSON Export', () => {
  it('should export a single canvas to JSON', () => {
    const canvas = {
      id: 'canvas-1',
      name: 'Test Canvas',
      created_at: 1000,
      updated_at: 2000,
      viewport: { x: 0, y: 0, scale: 1 },
      items: [
        {
          id: 'item-1',
          type: 'note',
          created_at: 1500,
          updated_at: 1600,
          x: 10,
          y: 20,
          width: 100,
          height: 50,
          rotation: 0,
          z_index: 0,
          content: { title: 'Test Note', description: 'A test note' },
          meta: { source: 'manual', tags: ['test'] },
          style: { background: '#fff', text_color: '#000' }
        }
      ]
    };

    const json = exportToJSON(canvas, [canvas]);
    const parsed = JSON.parse(json);
    
    assert.equal(parsed.version, JSON_EXPORT_VERSION);
    assert.equal(parsed.name, 'looking-glass-export');
    assert.equal(parsed.active_canvas_id, 'canvas-1');
    assert.equal(parsed.canvases.length, 1);
    
    const exportedCanvas = parsed.canvases[0];
    assert.equal(exportedCanvas.id, 'canvas-1');
    assert.equal(exportedCanvas.name, 'Test Canvas');
    assert.equal(exportedCanvas.items.length, 1);
    
    const item = exportedCanvas.items[0];
    assert.equal(item.id, 'item-1');
    assert.equal(item.type, 'note');
    assert.equal(item.content.title, 'Test Note');
    assert.equal(item.meta.tags.length, 1);
    assert.equal(item.meta.tags[0], 'test');
  });

  it('should validate a valid JSON import', () => {
    const validJson = `{
      "version": "0.3.0",
      "exported_at": "2023-01-01T00:00:00.000Z",
      "name": "test",
      "active_canvas_id": "canvas-1",
      "canvases": [{
        "id": "canvas-1",
        "name": "Test Canvas",
        "created_at": 1000,
        "updated_at": 2000,
        "viewport": { "x": 0, "y": 0, "scale": 1 },
        "items": []
      }]
    }`;
    
    const result = validateImportJSON(validJson);
    assert.equal(result.ok, true);
    assert.equal(result.data.version, '0.3.0');
  });

  it('should reject invalid JSON', () => {
    const result = validateImportJSON('not json');
    assert.equal(result.ok, false);
    assert.equal(result.error, 'Invalid JSON');
  });

   it('should reject non-object JSON', () => {
     const result = validateImportJSON('[1,2,3]');
     assert.equal(result.ok, false);
     assert.equal(result.error, 'Unsupported export version: unknown');
   });

  it('should migrate v0.1 to v0.3 format', () => {
    const v01Data = {
      version: '0.1.0',
      name: 'Old Export',
      id: 'old-canvas',
      created_at: 1000,
      updated_at: 2000,
      viewport: { x: 0, y: 0, scale: 1 },
      items: [
        {
          id: 'item-1',
          type: 'note',
          created_at: 1500,
          updated_at: 1600,
          x: 10,
          y: 20,
          width: 100,
          height: 50,
          rotation: 0,
          z_index: 0,
          content: { title: 'Test Note' },
          meta: { source: 'manual' },
          style: null
        }
      ]
    };
    
    const migrated = migrateV01ToV03(v01Data);
    
    assert.equal(migrated.version, JSON_EXPORT_VERSION);
    assert.equal(migrated.name, 'Old Export');
    assert.equal(migrated.active_canvas_id, 'old-canvas');
    assert.equal(migrated.canvases.length, 1);
    
    const canvas = migrated.canvases[0];
    assert.equal(canvas.id, 'old-canvas');
    assert.equal(canvas.name, 'Old Export');
    assert.equal(canvas.items.length, 1);
    
    const item = canvas.items[0];
    assert.equal(item.id, 'item-1');
    assert.equal(item.content.title, 'Test Note');
  });

   it('should handle export with options', () => {
     const canvas = {
       id: 'canvas-1',
       name: 'Test Canvas',
       created_at: 1000,
       updated_at: 2000,
       viewport: { x: 0, y: 0, scale: 1 },
       items: []
     };
     
     const json = exportToJSON(canvas, [canvas], { 
       name: 'custom-name',
       pretty: false 
     });
     
     // Should contain custom name
     assert.equal(JSON.parse(json).name, 'custom-name');
   });
});