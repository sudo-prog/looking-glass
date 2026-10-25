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
  test('should contain all expected item types', () => {
    expect(ITEM_TYPES.BOOKMARK).toBe('bookmark');
    expect(ITEM_TYPES.WEB_CLIP).toBe('web_clip');
    expect(ITEM_TYPES.NOTE).toBe('note');
    expect(ITEM_TYPES.IMAGE).toBe('image');
    expect(ITEM_TYPES.VIDEO).toBe('video');
    expect(ITEM_TYPES.AUDIO).toBe('audio');
    expect(ITEM_TYPES.PDF).toBe('pdf');
    expect(ITEM_TYPES.WEB_CLIP_SCREENSHOT).toBe('web_clip_screenshot');
    expect(ITEM_TYPES.GROUP).toBe('group');
    expect(ITEM_TYPES.STACK).toBe('stack');
    expect(ITEM_TYPES.FOLDER).toBe('folder');
    expect(ITEM_TYPES.FICHARIO).toBe('fichario');
  });
});

describe('FICHARIO_COLORS', () => {
  test('should contain all expected colors', () => {
    expect(FICHARIO_COLORS.green).toEqual({ bg: '#B8D9BA', text: '#17281A', muted: '#3E5C42' });
    expect(FICHARIO_COLORS.dark).toEqual({ bg: '#1E1E1E', text: '#F2F2F2', muted: '#9A9A9A' });
    expect(FICHARIO_COLORS.navy).toEqual({ bg: '#151B4D', text: '#F2F2F5', muted: '#9AA0C8' });
    expect(FICHARIO_COLORS.red).toEqual({ bg: '#D71921', text: '#FFFFFF', muted: '#F3B8BB' });
    expect(FICHARIO_COLORS.cream).toEqual({ bg: '#EFE3B8', text: '#2A2410', muted: '#6B5E33' });
    expect(FICHARIO_COLORS.purple).toEqual({ bg: '#C7ACDE', text: '#241633', muted: '#5E4A73' });
    expect(FICHARIO_COLORS.teal).toEqual({ bg: '#8FD0C4', text: '#0D2624', muted: '#33564F' });
    expect(FICHARIO_COLORS.orange).toEqual({ bg: '#EAB07E', text: '#2E1A05', muted: '#6B4420' });
  });
});

describe('FICHARIO_COLOR_ORDER', () => {
  test('should contain the correct color order', () => {
    expect(FICHARIO_COLOR_ORDER).toEqual(['green', 'dark', 'navy', 'red', 'cream', 'purple', 'teal', 'orange']);
  });
});

describe('FICHARIO_PAGE_KINDS', () => {
  test('should contain all expected page kinds', () => {
    expect(FICHARIO_PAGE_KINDS.REPORT).toBe('report');
    expect(FICHARIO_PAGE_KINDS.STICKY).toBe('sticky');
    expect(FICHARIO_PAGE_KINDS.TODO).toBe('todo');
    expect(FICHARIO_PAGE_KINDS.IMAGE).toBe('image');
  });
});

describe('createFicharioPage', () => {
  test('should create a page with default values', () => {
    const page = createFicharioPage();
    expect(page.id).toBeDefined();
    expect(page.kind).toBe(FICHARIO_PAGE_KINDS.REPORT);
    expect(page.title).toBe('Untitled page');
    expect(page.lane).toBe('Backlog');
    expect(page.priority).toBe('P2');
    expect(page.owner).toBe('');
    expect(page.description).toBe('');
    expect(page.delivered).toEqual([]);
    expect(page.result).toBe('');
    expect(page.log).toEqual([]);
    expect(page.color).toBe(FICHARIO_COLOR_ORDER[0]); // green
    expect(page.imageBlobId).toBeNull();
  });

  test('should override provided values', () => {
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
    expect(page.title).toBe('Test Page');
    expect(page.lane).toBe('Done');
    expect(page.priority).toBe('P1');
    expect(page.owner).toBe('tester');
    expect(page.description).toBe('A test page');
    expect(page.delivered).toEqual(['item1', 'item2']);
    expect(page.result).toBe('Completed');
    expect(page.log).toEqual(['log1', 'log2']);
    expect(page.color).toBe('blue');
    expect(page.imageBlobId).toBe('blob-123');
  });
});

describe('getFicharioPageColors', () => {
  test('should return colors for a valid page color', () => {
    const page = { color: 'red' };
    expect(getFicharioPageColors(page)).toEqual(FICHARIO_COLORS.red);
  });

  test('should return default colors for invalid page color', () => {
    const page = { color: 'invalid' };
    expect(getFicharioPageColors(page)).toEqual(FICHARIO_COLORS[FICHARIO_COLOR_ORDER[0]]); // green
  });

  test('should return default colors for null page color', () => {
    const page = { color: null };
    expect(getFicharioPageColors(page)).toEqual(FICHARIO_COLORS[FICHARIO_COLOR_ORDER[0]]); // green
  });

  test('should return default colors for undefined page', () => {
    expect(getFicharioPageColors(undefined)).toEqual(FICHARIO_COLORS[FICHARIO_COLOR_ORDER[0]]); // green
  });
});

describe('FICHARIO_STYLE_DEFAULTS', () => {
  test('should contain default style values', () => {
    expect(FICHARIO_STYLE_DEFAULTS.background).toBeNull();
    expect(FICHARIO_STYLE_DEFAULTS.cornerRadius).toBe(14);
    expect(FICHARIO_STYLE_DEFAULTS.tabAccent).toBe('#E8C468');
    expect(FICHARIO_STYLE_DEFAULTS.heading.size).toBe(18);
    expect(FICHARIO_STYLE_DEFAULTS.heading.color).toBeNull();
    expect(FICHARIO_STYLE_DEFAULTS.heading.weight).toBe(700);
    expect(FICHARIO_STYLE_DEFAULTS.heading.uppercase).toBeFalsy();
    expect(FICHARIO_STYLE_DEFAULTS.heading.italic).toBeFalsy();
    expect(FICHARIO_STYLE_DEFAULTS.body.size).toBe(13);
    expect(FICHARIO_STYLE_DEFAULTS.body.color).toBeNull();
    expect(FICHARIO_STYLE_DEFAULTS.body.italic).toBeFalsy();
    expect(FICHARIO_STYLE_DEFAULTS.tab.size).toBe(10);
    expect(FICHARIO_STYLE_DEFAULTS.tab.color).toBeNull();
    expect(FICHARIO_STYLE_DEFAULTS.tab.weight).toBe(600);
    expect(FICHARIO_STYLE_DEFAULTS.tab.uppercase).toBeFalsy();
  });
});

describe('getFicharioStyle', () => {
  test('should return default style when no overrides', () => {
    const item = { style: {} };
    const style = getFicharioStyle(item);
    expect(style).toEqual(FICHARIO_STYLE_DEFAULTS);
  });

  test('should merge overrides with defaults', () => {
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
    expect(style.background).toBe('#ffffff');
    expect(style.cornerRadius).toBe(20);
    expect(style.tabAccent).toBe('#E8C468'); // from defaults
    expect(style.heading.size).toBe(24);
    expect(style.heading.color).toBe('#000000');
    expect(style.heading.weight).toBe(700); // from defaults
    expect(style.body.size).toBe(16);
    expect(style.body.italic).toBeTruthy();
    expect(style.tab.size).toBe(10); // from defaults
    expect(style.tab.color).toBeNull(); // from defaults
    expect(style.tab.weight).toBe(600); // from defaults
  });
});

describe('createItem', () => {
  test('should create a web clip item with default values', () => {
    const item = createItem();
    expect(item.id).toBeDefined();
    expect(item.type).toBe(ITEM_TYPES.WEB_CLIP);
    expect(item.canvas_id).toBeNull();
    expect(item.created_at).toBeDefined();
    expect(item.updated_at).toBeDefined();
    expect(item.x).toBe(0);
    expect(item.y).toBe(0);
    expect(item.width).toBe(320);
    expect(item.height).toBeNull();
    expect(item.rotation).toBe(0);
    expect(item.z_index).toBe(0);
    expect(item.content.title).toBe('');
    expect(item.content.description).toBe('');
    expect(item.content.url).toBeNull();
    expect(item.content.image_url).toBeNull();
    expect(item.content.text).toBeNull();
    expect(item.content.file_path).toBeNull();
    expect(item.content.embed_html).toBeNull();
    expect(item.meta.source).toBe('manual');
    expect(item.meta.tags).toEqual([]);
    expect(item.meta.color).toBeNull();
    expect(item.meta.pinned).toBeFalsy();
    expect(item.meta.archived).toBeFalsy();
    expect(item.meta.group_id).toBeNull();
    expect(item.meta.twitter_id).toBeNull();
    expect(item.meta.domain).toBeNull();
    expect(item.meta.read_at).toBeNull();
    expect(item.meta.fetch_status).toBe('pending');
    expect(item.style.background).toBeNull();
    expect(item.style.text_color).toBeNull();
    expect(item.style.font_size).toBeNull();
    expect(item.style.opacity).toBe(1);
  });

  test('should merge provided overrides', () => {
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
    expect(item.id).toBe('test-id');
    expect(item.type).toBe(ITEM_TYPES.NOTE);
    expect(item.x).toBe(100);
    expect(item.y).toBe(200);
    expect(item.width).toBe(400);
    expect(item.height).toBe(300);
    expect(item.rotation).toBe(45);
    expect(item.z_index).toBe(10);
    expect(item.content.title).toBe('Test Note');
    expect(item.content.description).toBe('A test note');
    expect(item.content.url).toBe('https://example.com');
    expect(item.content.image_url).toBeNull();
    expect(item.content.text).toBe('Note content');
    expect(item.content.file_path).toBeNull();
    expect(item.content.embed_html).toBeNull();
    expect(item.meta.source).toBe('web');
    expect(item.meta.tags).toEqual(['important', 'test']);
    expect(item.meta.color).toBe('#ff0000');
    expect(item.meta.pinned).toBeTruthy();
    expect(item.meta.archived).toBeFalsy();
    expect(item.style.background).toBe('#ffffff');
    expect(item.style.text_color).toBe('#000000');
    expect(item.style.font_size).toBe(16);
    expect(item.style.opacity).toBe(0.8);
  });
});

describe('CANVAS_STATE_SCHEMA', () => {
  test('should contain expected canvas state properties', () => {
    expect(CANVAS_STATE_SCHEMA.version).toBe('0.4.0');
    expect(CANVAS_STATE_SCHEMA.id).toBe('');
    expect(CANVAS_STATE_SCHEMA.name).toBe('My Canvas');
    expect(CANVAS_STATE_SCHEMA.created_at).toBeDefined();
    expect(CANVAS_STATE_SCHEMA.updated_at).toBeDefined();
    expect(CANVAS_STATE_SCHEMA.viewport).toEqual({ x: 0, y: 0, scale: 1 });
    expect(CANVAS_STATE_SCHEMA.items).toEqual([]);
  });
});