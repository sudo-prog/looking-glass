import { describe, it, expect } from 'vitest';
import {
  parseSafariBookmarksHtml,
  parseSafariReadingListHtml,
  importSafariBookmarksHtml,
  importSafariReadingListHtml,
  countBookmarks,
} from '../safariImport.js';
import { ITEM_TYPES } from '../../data/schema.js';

const SAMPLE = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<HTML>
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DT><H3 id="BookmarksBar">Favourites</H3>
<DL><p>
	<DT><H3>DESIGN</H3>
	<DL><p>
		<DT><A HREF="https://example.com/a">Example A</A>
		<DT><A HREF="https://example.com/b">Example B</A>
	</DL><p>
	<DT><H3>TOOLS</H3>
	<DL><p>
		<DT><A HREF="https://tool.example.org/">Tool</A>
	</DL><p>
	<DT><A HREF="https://loose.example.net/">Loose link</A>
</DL><p>
<DT><H3 id="BookmarksMenu">Bookmarks Menu</H3>
<DL><p>
	<DT><A HREF="https://menu.example.com/">Menu item</A>
</DL><p>
</HTML>`;

describe('parseSafariBookmarksHtml', () => {
  it('parses the top-level folder tree', () => {
    const { folders } = parseSafariBookmarksHtml(SAMPLE);
    expect(folders.map((f) => f.name)).toEqual(['Favourites', 'Bookmarks Menu']);
  });

  it('keeps nested folders', () => {
    const { folders } = parseSafariBookmarksHtml(SAMPLE);
    const favourites = folders[0];
    expect(favourites.folders.map((f) => f.name)).toEqual(['DESIGN', 'TOOLS']);
    expect(favourites.folders[0].links).toHaveLength(2);
    expect(favourites.folders[0].links[0]).toMatchObject({
      url: 'https://example.com/a',
      title: 'Example A',
    });
  });

  it('collects links that live directly in a folder', () => {
    const { folders } = parseSafariBookmarksHtml(SAMPLE);
    expect(folders[0].links).toHaveLength(1);
    expect(folders[0].links[0].url).toBe('https://loose.example.net/');
  });

  it('reads the system id from the H3 id attribute', () => {
    const { folders } = parseSafariBookmarksHtml(SAMPLE);
    expect(folders[0].system).toBe('BookmarksBar');
  });

  it('ignores non-http links', () => {
    const html = '<DT><A HREF="javascript:void(0)">Bad</A><DT><A HREF="https://ok.example/">Good</A>';
    const { links } = parseSafariBookmarksHtml(html);
    expect(links).toHaveLength(1);
    expect(links[0].url).toBe('https://ok.example/');
  });

  it('survives malformed input', () => {
    expect(() => parseSafariBookmarksHtml('')).not.toThrow();
    expect(() => parseSafariBookmarksHtml('<DT><H3>unclosed')).not.toThrow();
  });
});

describe('parseSafariReadingListHtml', () => {
  it('flattens the reading list', () => {
    const html = '<DT><H3 id="com.apple.ReadingList">Reading List</H3><DL><p>'
      + '<DT><A HREF="https://read.example/1">One</A>'
      + '<DT><A HREF="https://read.example/2">Two</A>'
      + '</DL><p>';
    const links = parseSafariReadingListHtml(html);
    expect(links).toHaveLength(2);
    expect(links[1].url).toBe('https://read.example/2');
  });
});

describe('importSafariBookmarksHtml', () => {
  const { items } = importSafariBookmarksHtml(SAMPLE);

  it('creates one top-level folder per Safari folder', () => {
    expect(items).toHaveLength(2);
    expect(items[0].type).toBe(ITEM_TYPES.FOLDER);
    expect(items[0].content.title).toBe('Favourites');
  });

  it('nests sub-folders inside their parent folder', () => {
    const favourites = items[0];
    const childFolders = favourites.meta.child_items.filter((c) => c.type === ITEM_TYPES.FOLDER);
    expect(childFolders.map((c) => c.content.title)).toEqual(['DESIGN', 'TOOLS']);
  });

  it('stores bookmarks as bookmark items with the domain', () => {
    const design = items[0].meta.child_items.find((c) => c.content.title === 'DESIGN');
    const bookmarks = design.meta.child_items;
    expect(bookmarks).toHaveLength(2);
    expect(bookmarks[0].type).toBe(ITEM_TYPES.BOOKMARK);
    expect(bookmarks[0].meta.domain).toBe('example.com');
    expect(bookmarks[0].content.url).toBe('https://example.com/a');
  });

  it('tags bookmarks with their folder path', () => {
    const design = items[0].meta.child_items.find((c) => c.content.title === 'DESIGN');
    expect(design.meta.child_items[0].meta.tags).toEqual(['Favourites', 'DESIGN']);
  });

  it('gives every folder a glass folder style', () => {
    expect(items[0].style.folder.variant).toBe('glass');
    expect(items[0].style.folder.mode).toBe('book');
  });

  it('lays folders out on a grid with no overlaps', () => {
    const positions = items.map((i) => `${i.x},${i.y}`);
    expect(new Set(positions).size).toBe(items.length);
    expect(items[0].x).toBe(120);
    expect(items[0].y).toBe(120);
  });

  it('produces stable ids so a re-import does not duplicate', () => {
    const again = importSafariBookmarksHtml(SAMPLE).items;
    expect(again.map((i) => i.id)).toEqual(items.map((i) => i.id));
  });
});

describe('importSafariReadingListHtml', () => {
  it('wraps the reading list in a single folder', () => {
    const html = '<DT><H3 id="com.apple.ReadingList">Reading List</H3><DL><p>'
      + '<DT><A HREF="https://read.example/1">One</A></DL><p>';
    const { items } = importSafariReadingListHtml(html);
    expect(items).toHaveLength(1);
    expect(items[0].content.title).toBe('Reading List');
    expect(countBookmarks(items)).toBe(1);
  });
});

describe('countBookmarks', () => {
  it('counts bookmarks at every depth', () => {
    const { items } = importSafariBookmarksHtml(SAMPLE);
    // 2 (DESIGN) + 1 (TOOLS) + 1 (loose) + 1 (menu) = 5
    expect(countBookmarks(items)).toBe(5);
  });
});
