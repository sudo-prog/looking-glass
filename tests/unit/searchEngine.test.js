import { SearchEngine } from '../../src/search/SearchEngine.js';

describe('SearchEngine', () => {
  let searchEngine;

  beforeEach(() => {
    searchEngine = new SearchEngine();
  });

  test('should initialize with empty state', () => {
    expect(searchEngine.fuse).toBeNull();
    expect(searchEngine.items).toEqual([]);
    expect(searchEngine.lastQuery).toBe('');
    expect(searchEngine.lastResults).toEqual([]);
  });

  test('should index items correctly', () => {
    const items = [
      {
        id: '1',
        content: {
          title: 'Test Item',
          description: 'A test description',
          url: 'https://example.com',
          text: 'Some content text'
        },
        meta: {
          tags: ['test', 'example'],
          domain: 'example.com'
        }
      }
    ];
    
    searchEngine.index(items);
    
    expect(searchEngine.items).toBe(items);
    expect(searchEngine.fuse).not.toBeNull();
  });

  test('should return empty results for empty query', () => {
    const items = [
      {
        id: '1',
        content: {
          title: 'Test Item',
          description: 'A test description',
          url: 'https://example.com',
          text: 'Some content text'
        },
        meta: {
          tags: ['test', 'example'],
          domain: 'example.com'
        }
      }
    ];
    
    searchEngine.index(items);
    
    const result = searchEngine.search('');
    expect(result.results).toEqual([]);
    expect(result.ids).toEqual(new Set());
    expect(result.count).toBe(0);
    expect(searchEngine.lastQuery).toBe('');
    expect(searchEngine.lastResults).toEqual([]);
  });

  test('should return empty results when no fuse instance', () => {
    const result = searchEngine.search('test query');
    expect(result.results).toEqual([]);
    expect(result.ids).toEqual(new Set());
    expect(result.count).toBe(0);
    expect(searchEngine.lastQuery).toBe('test query');
    expect(searchEngine.lastResults).toEqual([]);
  });

  test('should search for matching items', () => {
    const items = [
      {
        id: '1',
        content: {
          title: 'Test Item',
          description: 'A test description',
          url: 'https://example.com',
          text: 'Some content text'
        },
        meta: {
          tags: ['test', 'example'],
          domain: 'example.com'
        }
      },
      {
        id: '2',
        content: {
          title: 'Another Item',
          description: 'Different content',
          url: 'https://another.com',
          text: 'More content here'
        },
        meta: {
          tags: ['different'],
          domain: 'another.com'
        }
      }
    ];
    
    searchEngine.index(items);
    
    // Search for "test" - should match first item
    const result = searchEngine.search('test');
    expect(result.count).toBe(1);
    expect(result.results.length).toBe(1);
    expect(result.results[0].item.id).toBe('1');
    expect(result.ids.has('1')).toBeTruthy();
    expect(result.ids.has('2')).toBeFalsy();
    
    // Search for "another" - should match second item
    const result2 = searchEngine.search('another');
    expect(result2.count).toBe(1);
    expect(result2.results.length).toBe(1);
    expect(result2.results[0].item.id).toBe('2');
    expect(result2.ids.has('2')).toBeTruthy();
    expect(result2.ids.has('1')).toBeFalsy();
  });

  test('should return empty results for non-matching query', () => {
    const items = [
      {
        id: '1',
        content: {
          title: 'Test Item',
          description: 'A test description',
          url: 'https://example.com',
          text: 'Some content text'
        },
        meta: {
          tags: ['test', 'example'],
          domain: 'example.com'
        }
      }
    ];
    
    searchEngine.index(items);
    
    const result = searchEngine.search('nonexistent');
    expect(result.count).toBe(0);
    expect(result.results).toEqual([]);
    expect(result.ids).toEqual(new Set());
  });

  test('isMatch should return true for matched items', () => {
    const items = [
      {
        id: '1',
        content: {
          title: 'Test Item',
          description: 'A test description',
          url: 'https://example.com',
          text: 'Some content text'
        },
        meta: {
          tags: ['test', 'example'],
          domain: 'example.com'
        }
      }
    ];
    
    searchEngine.index(items);
    searchEngine.search('test');
    
    expect(searchEngine.isMatch('1')).toBeTruthy();
    expect(searchEngine.isMatch('2')).toBeFalsy(); // non-existent item
  });

  test('isMatch should return true when no query', () => {
    const items = [
      {
        id: '1',
        content: {
          title: 'Test Item',
          description: 'A test description',
          url: 'https://example.com',
          text: 'Some content text'
        },
        meta: {
          tags: ['test', 'example'],
          domain: 'example.com'
        }
      }
    ];
    
    searchEngine.index(items);
    // No search performed
    
    expect(searchEngine.isMatch('1')).toBeTruthy();
    expect(searchEngine.isMatch('2')).toBeTruthy(); // Should return true when no query
  });

  test('clear should reset search state', () => {
    const items = [
      {
        id: '1',
        content: {
          title: 'Test Item',
          description: 'A test description',
          url: 'https://example.com',
          text: 'Some content text'
        },
        meta: {
          tags: ['test', 'example'],
          domain: 'example.com'
        }
      }
    ];
    
    searchEngine.index(items);
    searchEngine.search('test');
    
    expect(searchEngine.lastQuery).toBe('test');
    expect(searchEngine.lastResults.length).toBe(1);
    
    searchEngine.clear();
    
    expect(searchEngine.lastQuery).toBe('');
    expect(searchEngine.lastResults).toEqual([]);
  });
});