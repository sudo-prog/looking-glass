// LOOKING GLASS — Zero-dependency test for schema.js
// Runs with: node --test tests/unit-node/

import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { 
  ITEM_TYPES, 
  FICHARIO_COLORS, 
  FICHARIO_COLOR_ORDER, 
  FICHARIO_PAGE_KINDS,
  createFicharioPage,
  getFicharioPageColors,
  FICHARIO_STYLE_DEFAULTS,
  getFicharioStyle,
  createItem,
  CANVAS_STATE_SCHEMA
} from '../../src/data/schema.js';

describe('ITEM_TYPES', () => {
  it('should contain all expected item types', () => {
    assert.equal(ITEM_TYPES.BOOKMARK, 'bookmark');
    assert.equal(ITEM_TYPES.WEB_CLIP, 'web_clip');
    assert.equal(ITEM_TYPES.NOTE, 'note');
    assert.equal(ITEM_TYPES.IMAGE, 'image');
    assert.equal(ITEM_TYPES.VIDEO, 'video');
    assert.equal(ITEM_TYPES.AUDIO, 'audio');
    assert.equal(ITEM_TYPES.PDF, 'pdf');
    assert.equal(ITEM_TYPES.WEB_CLIP_SCREENSHOT, 'web_clip_screenshot');
    assert.equal(ITEM_TYPES.GROUP, 'group');
    assert.equal(ITEM_TYPES.STACK, 'stack');
    assert.equal(ITEM_TYPES.FOLDER, 'folder');
    assert.equal(ITEM_TYPES.FICHARIO, 'fichario');
  });
});

describe('FICHARIO_COLORS', () => {
  it('should contain all expected colors', () => {
    assert.deepEqual(FICHARIO_COLORS.green, { bg: '#B8D9BA', text: '#17281A', muted: '#3E5C42' });
    assert.deepEqual(FICHARIO_COLORS.dark, { bg: '#1E1E1E', text: '#F2F2F2', muted: '#9A9A9A' });
    assert.deepEqual(FICHARIO_COLORS.navy, { bg: '#151B4D', text: '#F2F2F5', muted: '#9AA0C8' });
    assert.deepEqual(FICHARIO_COLORS.red, { bg: '#D71921', text: '#FFFFFF', muted: '#F3B8BB' });
    assert.deepEqual(FICHARIO_COLORS.cream, { bg: '#EFE3B8', text: '#2A2410', muted: '#6B5E33' });
    assert.deepEqual(FICHARIO_COLORS.purple, { bg: '#C7ACDE', text: '#241633', muted: '#5E4A73' });
    assert.deepEqual(FICHARIO_COLORS.teal, { bg: '#8FD0C4', text: '#0D2624', muted: '#33564F' });
    assert.deepEqual(FICHARIO_COLORS.orange, { bg: '#EAB07E', text: '#2E1A05', muted: '#6B4420' });
  });
});

describe('FICHARIO_COLOR_ORDER', () => {
  it('should contain the correct color order', () => {
    assert.deepEqual(FICHARIO_COLOR_ORDER, ['green', 'dark', 'navy', 'red', 'cream', 'purple', 'teal', 'orange']);
  });
});

describe('FICHARIO_PAGE_KINDS', () => {
  it('should contain all expected page kinds', () => {
    assert.equal(FICHARIO_PAGE_KINDS.REPORT, 'report');
    assert.equal(FICHARIO_PAGE_KINDS.STICKY, 'sticky');
    assert.equal(FICHARIO_PAGE_KINDS.TODO, 'todo');
    assert.equal(FICHARIO_PAGE_KINDS.IMAGE, 'image');
  });
});

describe('createFicharioPage', () => {
  it('should create a page with default values', () => {
    const page = createFicharioPage();
    assert.ok(page.id);
    assert.equal(page.kind, FICHARIO_PAGE_KINDS.REPORT);
    assert.equal(page.title, 'Untitled page');
    assert.equal(page.lane, 'Backlog');
    assert.equal(page.priority, 'P2');
    assert.equal(page.owner, '');
    assert.equal(page.description, '');
    assert.deepEqual(page.delivered, []);
    assert.equal(page.result, '');
    assert.deepEqual(page.log, []);
    assert.equal(page.color, FICHARIO_COLOR_ORDER[0]); // green
    assert.strictEqual(page.imageBlobId, null);
  });

  it('should override provided values', () => {
    const overrides = {
      title: 'Test Page',
      lane: 'Done',
      priority: 'P1',
      owner: 'tester',
      description: 'A test page',
      delivered: ['item1', 'item2'],
      result: 'Completed',
      log: ['log1', 'log2'],
      color: 'blue',
      imageBlobId: 'blob-123'
    };

    const page = createFicharioPage(overrides);
    assert.equal(page.title, 'Test Page');
    assert.equal(page.lane, 'Done');
    assert.equal(page.priority, 'P1');
    assert.equal(page.owner, 'tester');
    assert.equal(page.description, 'A test page');
    assert.deepEqual(page.delivered, ['item1', 'item2']);
    assert.equal(page.result, 'Completed');
    assert.deepEqual(page.log, ['log1', 'log2']);
    assert.equal(page.color, 'blue');
    assert.equal(page.imageBlobId, 'blob-123');
  });
});

describe('getFicharioPageColors', () => {
  it('should return colors for a valid page color', () => {
    const page = { color: 'red' };
    assert.deepEqual(getFicharioPageColors(page), FICHARIO_COLORS.red);
  });

  it('should return default colors for invalid page color', () => {
    const page = { color: 'invalid' };
    assert.deepEqual(getFicharioPageColors(page), FICHARIO_COLORS[FICHARIO_COLOR_ORDER[0]]); // green
  });

  it('should return default colors for null page color', () => {
    const page = { color: null };
    assert.deepEqual(getFicharioPageColors(page), FICHARIO_COLORS[FICHARIO_COLOR_ORDER[0]]); // green
  });

  it('should return default colors for undefined page', () => {
    assert.deepEqual(getFicharioPageColors(undefined), FICHARIO_COLORS[FICHARIO_COLOR_ORDER[0]]); // green
  });
});

describe('FICHARIO_STYLE_DEFAULTS', () => {
  it('should contain default style values', () => {
    assert.strictEqual(FICHARIO_STYLE_DEFAULTS.background, null);
    assert.equal(FICHARIO_STYLE_DEFAULTS.cornerRadius, 14);
    assert.equal(FICHARIO_STYLE_DEFAULTS.tabAccent, '#E8C468');
    assert.equal(FICHARIO_STYLE_DEFAULTS.heading.size, 18);
    assert.strictEqual(FICHARIO_STYLE_DEFAULTS.heading.color, null);
    assert.equal(FICHARIO_STYLE_DEFAULTS.heading.weight, 700);
    assert.equal(FICHARIO_STYLE_DEFAULTS.heading.uppercase, false);
    assert.equal(FICHARIO_STYLE_DEFAULTS.heading.italic, false);
    assert.equal(FICHARIO_STYLE_DEFAULTS.body.size, 13);
    assert.strictEqual(FICHARIO_STYLE_DEFAULTS.body.color, null);
    assert.equal(FICHARIO_STYLE_DEFAULTS.body.italic, false);
    assert.equal(FICHARIO_STYLE_DEFAULTS.tab.size, 10);
    assert.strictEqual(FICHARIO_STYLE_DEFAULTS.tab.color, null);
    assert.equal(FICHARIO_STYLE_DEFAULTS.tab.weight, 600);
    assert.equal(FICHARIO_STYLE_DEFAULTS.tab.uppercase, false);
  });
});

describe('getFicharioStyle', () => {
  it('should return default style when no overrides', () => {
    const item = { style: {} };
    const style = getFicharioStyle(item);
    assert.deepEqual(style, FICHARIO_STYLE_DEFAULTS);
  });

  it('should merge overrides with defaults', () => {
    const item = {
      style: {
        fichario: {
          background: '#ffffff',
          cornerRadius: 20,
          heading: { size: 24, color: '#000000' },
          body: { size: 16, italic: true }
        }
      }
    };

    const style = getFicharioStyle(item);
    assert.equal(style.background, '#ffffff');
    assert.equal(style.cornerRadius, 20);
    assert.equal(style.tabAccent, '#E8C468'); // from defaults
    assert.equal(style.heading.size, 24);
    assert.equal(style.heading.color, '#000000');
    assert.equal(style.heading.weight, 700); // from defaults
    assert.equal(style.body.size, 16);
    assert.equal(style.body.italic, true);
    assert.equal(style.tab.size, 10); // from defaults
    assert.strictEqual(style.tab.color, null); // from defaults
    assert.equal(style.tab.weight, 600); // from defaults
  });
});

describe('createItem', () => {
  it('should create a web clip item with default values', () => {
    const item = createItem();
    assert.ok(item.id);
    assert.equal(item.type, ITEM_TYPES.WEB_CLIP);
    assert.strictEqual(item.canvas_id, null);
    assert.ok(item.created_at);
    assert.ok(item.updated_at);
    assert.equal(item.x, 0);
    assert.equal(item.y, 0);
    assert.equal(item.width, 320);
    assert.strictEqual(item.height, null);
    assert.equal(item.rotation, 0);
    assert.equal(item.z_index, 0);
    assert.equal(item.content.title, '');
    assert.equal(item.content.description, '');
    assert.strictEqual(item.content.url, null);
    assert.strictEqual(item.content.image_url, null);
    assert.strictEqual(item.content.text, null);
    assert.strictEqual(item.content.file_path, null);
    assert.strictEqual(item.content.embed_html, null);
    assert.equal(item.meta.source, 'manual');
    assert.deepEqual(item.meta.tags, []);
    assert.strictEqual(item.meta.color, null);
    assert.equal(item.meta.pinned, false);
    assert.equal(item.meta.archived, false);
    assert.strictEqual(item.meta.group_id, null);
    assert.strictEqual(item.meta.twitter_id, null);
    assert.strictEqual(item.meta.domain, null);
    assert.strictEqual(item.meta.read_at, null);
    assert.equal(item.meta.fetch_status, 'pending');
    assert.strictEqual(item.style.background, null);
    assert.strictEqual(item.style.text_color, null);
    assert.strictEqual(item.style.font_size, null);
    assert.equal(item.style.opacity, 1);
  });

  it('should merge provided overrides', () => {
    const overrides = {
      id: 'test-id',
      type: ITEM_TYPES.NOTE,
      x: 100,
      y: 200,
      width: 400,
      height: 300,
      rotation: 45,
      z_index: 10,
      content: {
        title: 'Test Note',
        description: 'A test note',
        url: 'https://example.com',
        text: 'Note content'
      },
      meta: {
        source: 'web',
        tags: ['important', 'test'],
        color: '#ff0000',
        pinned: true,
        archived: false
      },
      style: {
        background: '#ffffff',
        text_color: '#000000',
        font_size: 16,
        opacity: 0.8
      }
    };

    const item = createItem(overrides);
    assert.equal(item.id, 'test-id');
    assert.equal(item.type, ITEM_TYPES.NOTE);
    assert.equal(item.x, 100);
    assert.equal(item.y, 200);
    assert.equal(item.width, 400);
    assert.equal(item.height, 300);
    assert.equal(item.rotation, 45);
    assert.equal(item.z_index, 10);
    assert.equal(item.content.title, 'Test Note');
    assert.equal(item.content.description, 'A test note');
    assert.equal(item.content.url, 'https://example.com');
    assert.strictEqual(item.content.image_url, null);
    assert.equal(item.content.text, 'Note content');
    assert.strictEqual(item.content.file_path, null);
    assert.strictEqual(item.content.embed_html, null);
    assert.equal(item.meta.source, 'web');
    assert.deepEqual(item.meta.tags, ['important', 'test']);
    assert.equal(item.meta.color, '#ff0000');
    assert.equal(item.meta.pinned, true);
    assert.equal(item.meta.archived, false);
    assert.equal(item.style.background, '#ffffff');
    assert.equal(item.style.text_color, '#000000');
    assert.equal(item.style.font_size, 16);
    assert.equal(item.style.opacity, 0.8);
  });
});

describe('CANVAS_STATE_SCHEMA', () => {
  it('should contain expected canvas state properties', () => {
    assert.equal(CANVAS_STATE_SCHEMA.version, '0.4.0');
    assert.equal(CANVAS_STATE_SCHEMA.id, '');
    assert.equal(CANVAS_STATE_SCHEMA.name, 'My Canvas');
    assert.ok(CANVAS_STATE_SCHEMA.created_at);
    assert.ok(CANVAS_STATE_SCHEMA.updated_at);
    assert.deepEqual(CANVAS_STATE_SCHEMA.viewport, { x: 0, y: 0, scale: 1 });
    assert.deepEqual(CANVAS_STATE_SCHEMA.items, []);
  });
});