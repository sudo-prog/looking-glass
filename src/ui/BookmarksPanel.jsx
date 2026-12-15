/**
 * LOOKING GLASS — Bookmarks Panel
 * Displays saved bookmarks and provides Import Bookmarks feature.
 * Import sources: Twitter/X bookmarks (via URL), Browser bookmarks (HTML export),
 * GitHub stars (token fetch or JSON/HTML blob), X/Twitter data archive.
 */
import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  BookmarkSimple,
  X,
  Upload,
  FileHtml,
  LinkSimple,
  Trash,
  ArrowSquareOut,
  MagnifyingGlass,
  Globe,
  FolderOpen,
  GithubLogo,
  XLogo,
  FileText,
  Upload as UploadIcon,
  DotsNine,
} from '@phosphor-icons/react';
import { useStore } from '../store/useStore.js';
import { ITEM_TYPES } from '../data/schema.js';
import { fetchStars } from '../bookmarks/githubStarsImport.js';
import { parseXArchive } from '../bookmarks/xArchiveParser.js';
import { dedupeByUrl } from '../bookmarks/bookmarkDedupe.js';
import { reorderById, isValidDrop } from '../bookmarks/dndReorder.js';
import {
  importSafariBookmarksHtml, importSafariReadingListHtml, countBookmarks,
} from '../bookmarks/safariImport.js';

/**
 * Parse Netscape Bookmark File Format (browser bookmark HTML export).
 * Works with exports from Chrome, Firefox, Safari, Edge.
 */
function parseBrowserBookmarksHTML(html) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const bookmarks = [];

  function walk(element) {
    for (const child of element.children) {
      if (child.tagName === 'A' && child.hasAttribute('href')) {
        const href = child.getAttribute('href');
        if (href && (href.startsWith('http://') || href.startsWith('https://'))) {
          bookmarks.push({
            url: href,
            title: child.textContent?.trim() || href,
            addedDate: child.getAttribute('add_date')
              ? parseInt(child.getAttribute('add_date')) * 1000
              : Date.now(),
          });
        }
      }
      if (child.children.length > 0) {
        walk(child);
      }
    }
  }

  const dlElements = doc.querySelectorAll('dl');
  dlElements.forEach(dl => walk(dl));

  // Fallback: also check all <a> tags if no <dl> found
  if (bookmarks.length === 0) {
    const allLinks = doc.querySelectorAll('a[href]');
    allLinks.forEach(a => {
      const href = a.getAttribute('href');
      if (href && (href.startsWith('http://') || href.startsWith('https://'))) {
        bookmarks.push({
          url: href,
          title: a.textContent?.trim() || href,
          addedDate: Date.now(),
        });
      }
    });
  }

  return bookmarks;
}

export function BookmarksPanel({ isOpen, onClose }) {
  const { items, addItem, canvasId, viewport } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [twitterUrl, setTwitterUrl] = useState('');
  const [githubToken, setGithubToken] = useState('');
  const [githubUsername, setGithubUsername] = useState('');
  const [githubBlobRaw, setGithubBlobRaw] = useState('');
  const [xArchiveRaw, setXArchiveRaw] = useState('');
  const fileInputRef = useRef(null);
  const xFileInputRef = useRef(null);
  const safariInputRef = useRef(null);
  const bookmarksRef = useRef([]);
  const [reorderKey, setReorderKey] = useState(0);

  // Get all bookmark items
  const bookmarks = items.filter(
    i => i.type === ITEM_TYPES.BOOKMARK || i.type === ITEM_TYPES.WEB_CLIP || i.type === ITEM_TYPES.WEB_CLIP_SCREENSHOT
  );

  // Filter by search
  const filtered = searchQuery
    ? bookmarks.filter(b =>
        (b.content?.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.content?.url || '').toLowerCase().includes(searchQuery.toLowerCase())
      )
    : bookmarks;

  // Keep a ref of the currently-rendered (filtered) bookmarks for reorder.
  bookmarksRef.current = filtered;

  // Helper: append bookmark cards (mapped to the existing card shape) via
  // bookmarkDedupe.js so re-importing the same URL does not duplicate cards.
  const addBookmarkCards = useCallback(async (cards, sourceLabel) => {
    const { unique, duplicates } = dedupeByUrl(cards);
    const existingUrls = new Set(
      useStore.getState().items.map(i => i.content?.url).filter(Boolean)
    );
    const vp = useStore.getState().viewport;
    let imported = 0;
    for (const card of unique) {
      if (existingUrls.has(card.url)) {
        continue;
      }
      await addItem({
        type: ITEM_TYPES.BOOKMARK,
        x: (-vp.x + 200 + Math.random() * 600) / vp.scale,
        y: (-vp.y + 200 + Math.random() * 400) / vp.scale,
        width: 280,
        content: {
          title: card.title,
          url: card.url,
          description: card.description || '',
          image_url: card.thumbnail || null,
        },
        meta: {
          source: sourceLabel,
          tags: card.tags || card.tag ? [card.tag].filter(Boolean) : [],
          imported_at: Date.now(),
        },
      });
      imported++;
    }
    // Count skipped as both in-batch duplicates and pre-existing URLs
    const skipped = duplicates.length + (unique.length - imported);
    setImportResult({
      success: true,
      message: `Imported ${imported} · ${skipped} duplicates`,
    });
  }, [addItem]);

  // Import from browser HTML file
  const handleBrowserImport = useCallback(async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setImportResult(null);

    try {
      const text = await file.text();
      const parsed = parseBrowserBookmarksHTML(text);

      if (parsed.length === 0) {
        setImportResult({ success: false, message: 'No bookmarks found in file. Make sure it\'s a browser bookmark export (HTML format).' });
        setImporting(false);
        return;
      }

      let imported = 0;
      const vp = useStore.getState().viewport;
      const existingUrls = new Set(
        useStore.getState().items.map(i => i.content?.url).filter(Boolean)
      );

      for (const bm of parsed) {
        if (existingUrls.has(bm.url)) continue; // Skip duplicates

        await addItem({
          type: ITEM_TYPES.BOOKMARK,
          x: (-vp.x + 200 + Math.random() * 600) / vp.scale,
          y: (-vp.y + 200 + Math.random() * 400) / vp.scale,
          width: 280,
          content: {
            title: bm.title,
            url: bm.url,
            description: '',
            image_url: null,
          },
          meta: {
            source: 'browser_import',
            tags: [],
            imported_at: Date.now(),
          },
        });
        imported++;
      }

      setImportResult({
        success: true,
        message: `Imported ${imported} bookmarks from ${parsed.length} found (${parsed.length - imported} duplicates skipped).`,
      });
    } catch (err) {
      setImportResult({ success: false, message: `Import failed: ${err.message}` });
    }

    setImporting(false);
    // Reset file input
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [addItem]);

  // Import Twitter/X bookmark URL
  const handleTwitterImport = useCallback(async () => {
    if (!twitterUrl.trim()) return;

    setImporting(true);
    setImportResult(null);

    try {
      // Normalize Twitter URL
      let url = twitterUrl.trim();
      if (!url.startsWith('http')) {
        url = 'https://x.com' + (url.startsWith('/') ? url : '/' + url);
      }

      // Add it as a web clip / bookmark card
      const vp = useStore.getState().viewport;
      await addItem({
        type: ITEM_TYPES.BOOKMARK,
        x: (-vp.x + 400) / vp.scale,
        y: (-vp.y + 300) / vp.scale,
        width: 280,
        content: {
          title: url.includes('x.com') ? 'X/Twitter Bookmark' : 'Twitter Bookmark',
          url: url,
          description: 'Imported from Twitter/X',
          image_url: null,
        },
        meta: {
          source: 'twitter_import',
          tags: ['twitter'],
          imported_at: Date.now(),
        },
      });

      setImportResult({ success: true, message: 'Twitter bookmark link added. Open it in browser to view and save individual tweets.' });
      setTwitterUrl('');
    } catch (err) {
      setImportResult({ success: false, message: `Import failed: ${err.message}` });
    }

    setImporting(false);
  }, [twitterUrl, addItem]);

  // Add bookmark manually (paste URL)
  const handleAddManual = useCallback(async (url) => {
    if (!url.trim()) return;
    let finalUrl = url.trim();
    if (!finalUrl.startsWith('http')) finalUrl = 'https://' + finalUrl;

    const vp = useStore.getState().viewport;
    await addItem({
      type: ITEM_TYPES.BOOKMARK,
      x: (-vp.x + 400 + Math.random() * 200) / vp.scale,
      y: (-vp.y + 300 + Math.random() * 200) / vp.scale,
      width: 280,
      content: {
        title: finalUrl,
        url: finalUrl,
        description: '',
        image_url: null,
      },
      meta: { source: 'manual', tags: [] },
    });
  }, [addItem]);

  // Delete a bookmark
  const handleDelete = useCallback(async (id) => {
    await useStore.getState().deleteItem(id);
  }, []);

  // Import a Safari export (Bookmarks.html / ReadingList.html, or a .zip
  // containing both). Unlike the flat browser import, this PRESERVES the
  // Safari folder tree as Looking Glass glass folders.
  const handleSafariImport = useCallback(async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setImportResult(null);

    try {
      const name = file.name.toLowerCase();
      let bookmarksHtml = '';
      let readingListHtml = '';

      if (name.endsWith('.zip')) {
        // Unzip in the browser with the platform DecompressionStream —
        // no dependency, works in Chromium/Safari/Firefox.
        const { readZipEntries } = await import('../bookmarks/zipReader.js');
        const entries = await readZipEntries(file);
        // The reader keys entries by their file name — Safari's export puts
        // them inside a folder, so the key is the bare file name.
        for (const [name, entry] of Object.entries(entries)) {
          if (/^bookmarks\.html?$/i.test(name)) bookmarksHtml = entry.text;
          else if (/^readinglist\.html?$/i.test(name)) readingListHtml = entry.text;
        }
        if (!bookmarksHtml && !readingListHtml) {
          throw new Error(
            `No Bookmarks.html or ReadingList.html inside the archive (found: ${Object.keys(entries).join(', ') || 'nothing'})`,
          );
        }
      } else {
        const text = await file.text();
        if (/reading\s*list/i.test(text.slice(0, 400))) readingListHtml = text;
        else bookmarksHtml = text;
      }

      const state = useStore.getState();
      const imported = [];

      if (bookmarksHtml) {
        const { items } = importSafariBookmarksHtml(bookmarksHtml, { spaceName: 'Safari Bookmarks' });
        imported.push(...items);
      }
      if (readingListHtml) {
        const { items } = importSafariReadingListHtml(readingListHtml);
        imported.push(...items);
      }

      // Place the imported folders on a grid in the current canvas.
      const COLS = 5;
      const GAP_X = 300;
      const GAP_Y = 320;
      imported.forEach((item, index) => {
        item.x = 120 + (index % COLS) * GAP_X;
        item.y = 120 + Math.floor(index / COLS) * GAP_Y;
      });

      for (const item of imported) {
        await state.addItem(item);
      }

      const total = countBookmarks(imported);
      setImportResult({
        success: true,
        message: `Imported ${imported.length} folder${imported.length === 1 ? '' : 's'} · ${total} bookmarks`,
      });
    } catch (err) {
      setImportResult({ success: false, message: `Safari import failed: ${err.message}` });
    }

    setImporting(false);
    if (safariInputRef.current) safariInputRef.current.value = '';
  }, []);

  // Import from GitHub stars — fetch path using a personal access token.
  // The token lives ONLY in component state; it is never written to git,
  // localStorage, or a file. Only the username is persisted to localStorage.
  const handleGithubFetchImport = useCallback(async () => {
    if (!githubToken.trim()) {
      setImportResult({ success: false, message: 'Please enter a GitHub personal access token.' });
      return;
    }
    setImporting(true);
    setImportResult(null);
    try {
      if (githubUsername.trim()) {
        localStorage.setItem('lg_github_username', githubUsername.trim());
      }
      let page = 1;
      let all = [];
      const perPage = 100;
      for (;;) {
        const batch = await fetchStars({ token: githubToken, page, perPage });
        if (!batch || batch.length === 0) break;
        all = all.concat(batch);
        if (batch.length < perPage) break;
        page += 1;
      }
      if (all.length === 0) {
        setImportResult({ success: false, message: 'No starred repositories found for this token.' });
        return;
      }
      await addBookmarkCards(all, 'github_import');
    } catch (err) {
      const msg = err.message || '';
      if (/401|Bad credentials|invalid/i.test(msg)) {
        setImportResult({ success: false, message: 'Invalid GitHub token (401). Check your personal access token and permissions.' });
      } else {
        setImportResult({ success: false, message: `Import failed: ${msg}` });
      }
    }
    setImporting(false);
    setGithubToken('');
  }, [githubToken, githubUsername, addBookmarkCards]);

  // Import from GitHub stars — blob path (pasted/exported JSON or HTML).
  const handleGithubBlobImport = useCallback(async (raw) => {
    if (!raw || !raw.trim()) return;
    setImporting(true);
    setImportResult(null);
    try {
      let parsed = [];
      const trimmed = raw.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        const json = JSON.parse(trimmed);
        const arr = Array.isArray(json) ? json : (json.items || json.repositories || []);
        parsed = arr.map(s => ({
          title: s.full_name || s.name || s.repo || s.html_url || 'repo',
          url: s.html_url || s.url || '',
          description: s.description || '',
          thumbnail: s.owner?.avatar_url || null,
          tag: s.language || null,
        }));
      } else {
        // HTML blob of starred repos (Netscape-style) — reuse browser parser helpers
        const parsedHtml = parseBrowserBookmarksHTML(trimmed);
        parsed = parsedHtml.map(b => ({
          title: b.title,
          url: b.url,
          description: b.description || '',
          thumbnail: b.thumbnail || null,
          tag: b.tag || null,
        }));
      }
      if (parsed.length === 0) {
        setImportResult({ success: false, message: 'No GitHub stars found in the pasted data.' });
        return;
      }
      await addBookmarkCards(parsed, 'github_import');
    } catch (err) {
      setImportResult({ success: false, message: `Import failed: ${err.message}` });
    }
    setImporting(false);
  }, [addBookmarkCards]);

  // Import from X/Twitter data archive (bookmarks.js or bookmarks.json).
  const handleXArchiveImport = useCallback(async (e) => {
    const file = e?.target?.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    try {
      const text = await file.text();
      const { items: parsed, skipped } = parseXArchive(text);
      if (parsed.length === 0) {
        setImportResult({ success: false, message: `No bookmarks found in archive (${skipped} skipped).` });
        return;
      }
      const cards = parsed.map(p => ({
        title: p.text || (p.authorName ? `@${p.authorHandle}` : 'X bookmark'),
        url: p.url || `https://twitter.com/status/${p.id}`,
        description: p.text || '',
        thumbnail: (p.photos || [])[0] || null,
        tag: null,
      }));
      await addBookmarkCards(cards, 'x_archive_import');
    } catch (err) {
      setImportResult({ success: false, message: `Import failed: ${err.message}` });
    }
    setImporting(false);
    if (xFileInputRef.current) xFileInputRef.current.value = '';
  }, [addBookmarkCards]);

  // Drag-and-drop reorder of bookmark cards using dndReorder.js.
  // Persists the new order via useStore.updateItem (writes to IndexedDB via
  // idbStore.upsertItem). The store exposes no bulk-reorder action, so each
  // card's new position is persisted as meta.sort_order through the existing
  // updateItem action. A store-level bulk action would be cleaner but the store
  // is orchestrator-owned — NOT modified here.
  const handleReorder = useCallback(async (fromId, toId) => {
    if (!isValidDrop(bookmarksRef.current, fromId, toId)) return;
    const reordered = reorderById(bookmarksRef.current, fromId, toId);
    for (let i = 0; i < reordered.length; i++) {
      await useStore.getState().updateItem(reordered[i].id, { meta: { sort_order: i } });
    }
    setReorderKey(k => k + 1);
  }, []);

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0,
          zIndex: 'calc(var(--z-dropdown) - 1)',
          background: 'rgba(0,0,0,0.40)',
          animation: 'ctx-appear 0.15s ease both',
        }}
      />

      <style>{`@keyframes lg-bookmarks-slide { from { transform: translateX(-100%); } to { transform: translateX(0); } }`}</style>

      {/* Panel */}
      <div
        role="dialog"
        aria-label="Bookmarks"
        style={{
          position: 'fixed',
          top: 0, left: 0, height: '100dvh',
          width: 'min(420px, 90vw)',
          zIndex: 'var(--z-dropdown)',
          background: 'var(--glass-frost)',
          backdropFilter: 'blur(32px) saturate(120%)',
          WebkitBackdropFilter: 'blur(32px) saturate(120%)',
          borderRight: '1px solid var(--color-border)',
          boxShadow: '8px 0 48px var(--glass-cast-shadow)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          animation: 'lg-bookmarks-slide 0.25s cubic-bezier(0.32,0.72,0,1) both',
        }}
      >
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap',
          padding: '16px 20px',
          paddingTop: 'max(16px, env(safe-area-inset-top))',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <BookmarkSimple size={18} weight="regular" style={{ color: 'var(--text-primary)' }} />
            <span style={{
              fontFamily: 'var(--font-ui)', fontSize: '13px', fontWeight: 600,
              color: 'var(--text-primary)', letterSpacing: '0.08em',
            }}>BOOKMARKS</span>
            <span style={{
              fontFamily: 'var(--font-ui)', fontSize: '11px',
              color: 'var(--text-disabled)',
              background: 'rgba(255,255,255,0.06)',
              padding: '2px 8px', borderRadius: '10px',
            }}>{bookmarks.length}</span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close bookmarks"
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: '44px', height: '44px', borderRadius: '8px',
              border: 'none', background: 'transparent',
              color: 'var(--text-secondary)', cursor: 'pointer',
            }}
          >
            <X size={16} weight="regular" />
          </button>
        </div>

        {/* Import Section */}
        <div style={{
          padding: '12px 20px',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          flexShrink: 0,
        }}>
          <div style={{
            fontFamily: 'var(--font-ui)', fontSize: '10px', fontWeight: 600,
            color: 'var(--text-disabled)', letterSpacing: '0.12em',
            marginBottom: '8px',
          }}>IMPORT BOOKMARKS</div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {/* Browser bookmarks import */}
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
              style={{
                display: 'flex', alignItems: 'center', gap: '10px',
                padding: '10px 14px', minHeight: '44px', borderRadius: '10px',
                border: '1px dashed rgba(139,92,246,0.30)',
                background: 'rgba(139,92,246,0.06)',
                color: 'var(--text-primary)',
                cursor: importing ? 'wait' : 'pointer',
                fontFamily: 'var(--font-ui)', fontSize: '12px',
                textAlign: 'left',
                transition: 'all 0.15s ease',
              }}
            >
              <FolderOpen size={18} weight="regular" style={{ color: '#8B5CF6', flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 500 }}>Browser Bookmarks</div>
                <div style={{ fontSize: '10px', color: 'var(--text-disabled)', marginTop: '2px' }}>
                  Import from Chrome, Firefox, Safari, Edge (HTML export)
                </div>
              </div>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".html,.htm"
              onChange={handleBrowserImport}
              style={{ display: 'none' }}
            />

            {/* Safari export import — preserves the folder tree */}
            <button
              onClick={() => safariInputRef.current?.click()}
              disabled={importing}
              style={{
                display: 'flex', alignItems: 'center', gap: '10px',
                padding: '10px 14px', minHeight: '44px', borderRadius: '10px',
                border: '1px solid rgba(122,167,255,0.35)',
                background: 'rgba(122,167,255,0.08)',
                color: 'var(--text-primary)',
                cursor: importing ? 'wait' : 'pointer',
                fontFamily: 'var(--font-ui)', fontSize: '12px',
                textAlign: 'left',
                transition: 'all 0.15s ease',
              }}
            >
              <FolderOpen size={18} weight="regular" style={{ color: '#7aa7ff', flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 500 }}>Safari Export</div>
                <div style={{ fontSize: '10px', color: 'var(--text-disabled)', marginTop: '2px' }}>
                  Keeps your Safari folders as glass folders (.html or .zip)
                </div>
              </div>
            </button>
            <input
              ref={safariInputRef}
              type="file"
              accept=".html,.htm,.zip"
              onChange={handleSafariImport}
              style={{ display: 'none' }}
            />

            {/* Twitter bookmark import */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <div style={{
                flex: 1, display: 'flex', alignItems: 'center', gap: '8px',
                padding: '8px 12px', borderRadius: '10px',
                border: '1px solid rgba(255,255,255,0.08)',
                background: 'rgba(255,255,255,0.03)',
              }}>
                <Globe size={14} style={{ color: '#1DA1F2', flexShrink: 0 }} />
                <input
                  type="text"
                  value={twitterUrl}
                  onChange={e => setTwitterUrl(e.target.value)}
                  placeholder="Paste X/Twitter bookmark URL..."
                  onKeyDown={e => e.key === 'Enter' && handleTwitterImport()}
                  style={{
                    flex: 1, minWidth: 0, minHeight: '44px', border: 'none', background: 'transparent',
                    color: 'var(--text-primary)',
                    fontFamily: 'var(--font-ui)', fontSize: '12px',
                    outline: 'none',
                  }}
                />
              </div>
              <button
                onClick={handleTwitterImport}
                disabled={importing || !twitterUrl.trim()}
                style={{
                  padding: '8px 14px', minHeight: '44px', borderRadius: '10px',
                  border: 'none',
                  background: twitterUrl.trim() ? 'var(--color-accent, #8B5CF6)' : 'rgba(255,255,255,0.06)',
                  color: twitterUrl.trim() ? '#fff' : 'var(--text-disabled)',
                  cursor: twitterUrl.trim() ? 'pointer' : 'default',
                  fontFamily: 'var(--font-ui)', fontSize: '11px', fontWeight: 600,
                  letterSpacing: '0.04em',
                }}
              >
                ADD
              </button>
            </div>

            {/* Import from GitHub */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap',
              }}>
                <GithubLogo size={16} weight="regular" style={{ color: '#8B5CF6', flexShrink: 0 }} />
                <label
                  htmlFor="lg-github-token"
                  style={{
                    fontFamily: 'var(--font-ui)', fontSize: '11px', fontWeight: 600,
                    color: 'var(--text-primary)',
                  }}
                >
                  GitHub token
                </label>
              </div>
              <div style={{
                display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap',
              }}>
                <input
                  id="lg-github-token"
                  type="password"
                  value={githubToken}
                  onChange={e => setGithubToken(e.target.value)}
                  placeholder="ghp_..."
                  onKeyDown={e => e.key === 'Enter' && handleGithubFetchImport()}
                  disabled={importing}
                  style={{
                    flex: 1, minWidth: 0, minHeight: '44px', border: '1px solid rgba(255,255,255,0.08)',
                    background: 'rgba(255,255,255,0.03)', borderRadius: '10px',
                    color: 'var(--text-primary)',
                    fontFamily: 'var(--font-ui)', fontSize: '12px', padding: '8px 12px',
                    outline: 'none',
                  }}
                />
                <input
                  type="text"
                  value={githubUsername}
                  onChange={e => setGithubUsername(e.target.value)}
                  placeholder="username (optional)"
                  disabled={importing || !githubToken.trim()}
                  style={{
                    flex: 1, minWidth: 0, minHeight: '44px', border: '1px solid rgba(255,255,255,0.08)',
                    background: 'rgba(255,255,255,0.03)', borderRadius: '10px',
                    color: 'var(--text-primary)',
                    fontFamily: 'var(--font-ui)', fontSize: '12px', padding: '8px 12px',
                    outline: 'none',
                  }}
                />
                <button
                  onClick={handleGithubFetchImport}
                  disabled={importing || !githubToken.trim()}
                  aria-label="Import from GitHub"
                  style={{
                    minWidth: '44px', minHeight: '44px', width: '44px', borderRadius: '10px',
                    border: 'none',
                    background: githubToken.trim() ? '#238636' : 'rgba(255,255,255,0.06)',
                    color: githubToken.trim() ? '#fff' : 'var(--text-disabled)',
                    cursor: githubToken.trim() ? 'pointer' : 'default',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  <GithubLogo size={18} />
                </button>
              </div>
              <div style={{
                fontFamily: 'var(--font-ui)', fontSize: '10px', color: 'var(--text-disabled)',
              }}>
                Paste exported JSON/HTML below instead of using a token.
              </div>
              <textarea
                value={githubBlobRaw}
                onChange={e => setGithubBlobRaw(e.target.value)}
                placeholder="Pasted GitHub stars JSON or HTML"
                disabled={importing}
                rows={3}
                style={{
                  width: '100%', minHeight: '44px', border: '1px solid rgba(255,255,255,0.08)',
                  background: 'rgba(255,255,255,0.03)', borderRadius: '10px',
                  color: 'var(--text-primary)',
                  fontFamily: 'var(--font-ui)', fontSize: '11px', padding: '8px 12px',
                  outline: 'none', resize: 'vertical', boxSizing: 'border-box',
                }}
              />
              <button
                onClick={() => handleGithubBlobImport(githubBlobRaw)}
                disabled={importing || !githubBlobRaw.trim()}
                style={{
                  padding: '10px 14px', minHeight: '44px', borderRadius: '10px',
                  border: 'none',
                  background: githubBlobRaw.trim() ? 'var(--color-accent, #8B5CF6)' : 'rgba(255,255,255,0.06)',
                  color: githubBlobRaw.trim() ? '#fff' : 'var(--text-disabled)',
                  cursor: githubBlobRaw.trim() ? 'pointer' : 'default',
                  fontFamily: 'var(--font-ui)', fontSize: '11px', fontWeight: 600,
                }}
              >
                Import from GitHub
              </button>
            </div>

            {/* Import X archive */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <input
                ref={xFileInputRef}
                type="file"
                accept=".js,.json,.txt"
                onChange={handleXArchiveImport}
                style={{ display: 'none' }}
              />
              <button
                onClick={() => xFileInputRef.current?.click()}
                disabled={importing}
                style={{
                  flex: 1, display: 'flex', alignItems: 'center', gap: '10px',
                  padding: '10px 14px', minHeight: '44px', borderRadius: '10px',
                  border: '1px dashed rgba(139,92,246,0.30)',
                  background: 'rgba(139,92,246,0.06)',
                  color: 'var(--text-primary)',
                  cursor: importing ? 'wait' : 'pointer',
                  fontFamily: 'var(--font-ui)', fontSize: '12px',
                  textAlign: 'left',
                }}
              >
                <XLogo size={18} weight="regular" style={{ color: '#1DA1F2', flexShrink: 0 }} />
                <div>
                  <div style={{ fontWeight: 500 }}>Import X archive</div>
                  <div style={{ fontSize: '10px', color: 'var(--text-disabled)', marginTop: '2px' }}>
                    Choose export file (bookmarks.js or bookmarks.json)
                  </div>
                </div>
              </button>
            </div>

            {/* Import result message */}
            {importResult && (
              <div style={{
                padding: '8px 12px', borderRadius: '8px',
                background: importResult.success ? 'rgba(34,197,94,0.10)' : 'rgba(239,68,68,0.10)',
                border: `1px solid ${importResult.success ? 'rgba(34,197,94,0.20)' : 'rgba(239,68,68,0.20)'}`,
                fontFamily: 'var(--font-ui)', fontSize: '11px',
                color: importResult.success ? '#22c55e' : '#ef4444',
              }}>
                {importResult.message}
              </div>
            )}

            {importing && (
              <div style={{
                fontFamily: 'var(--font-ui)', fontSize: '11px',
                color: 'var(--text-disabled)', textAlign: 'center',
                padding: '4px',
              }}>
                Importing...
              </div>
            )}
          </div>
        </div>

        {/* Search */}
        <div style={{
          padding: '10px 20px',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          flexShrink: 0,
        }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            padding: '8px 12px', borderRadius: '10px',
            border: '1px solid rgba(255,255,255,0.08)',
            background: 'rgba(255,255,255,0.03)',
          }}>
            <MagnifyingGlass size={14} style={{ color: 'var(--text-disabled)', flexShrink: 0 }} />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search bookmarks..."
              style={{
                flex: 1, minWidth: 0, minHeight: '44px', border: 'none', background: 'transparent',
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-ui)', fontSize: '12px',
                outline: 'none',
              }}
            />
          </div>
        </div>

        {/* Bookmarks List */}
        <div style={{
          flex: 1, overflowY: 'auto', overflowX: 'auto', padding: '8px 12px',
          paddingBottom: 'calc(8px + env(safe-area-inset-bottom))',
        }}>
          {filtered.length === 0 ? (
            <div style={{
              display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center',
              padding: '40px 20px', textAlign: 'center',
            }}>
              <BookmarkSimple size={32} style={{ color: 'var(--text-disabled)', marginBottom: '12px' }} />
              <div style={{
                fontFamily: 'var(--font-ui)', fontSize: '13px',
                color: 'var(--text-secondary)', marginBottom: '4px',
              }}>
                {searchQuery ? 'No matching bookmarks' : 'No bookmarks yet'}
              </div>
              <div style={{
                fontFamily: 'var(--font-ui)', fontSize: '11px',
                color: 'var(--text-disabled)',
              }}>
                {searchQuery ? 'Try a different search' : 'Import bookmarks or paste a URL above'}
              </div>
            </div>
          ) : (
            filtered.map(bm => (
              <div
                key={bm.id}
                data-bookmark-id={bm.id}
                data-reorder-key={reorderKey}
                style={{
                  display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap',
                  padding: '10px 12px', borderRadius: '10px',
                  marginBottom: '4px',
                  transition: 'background 0.1s ease',
                  cursor: 'grab',
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.04)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                onPointerDown={e => {
                  if (e.button !== 0) return;
                  e.currentTarget.dataset.dragFrom = bm.id;
                }}
                onPointerUp={e => {
                  const from = e.currentTarget.dataset.dragFrom;
                  const to = bm.id;
                  delete e.currentTarget.dataset.dragFrom;
                  if (from && to && from !== to) {
                    void handleReorder(from, to);
                  }
                }}
              >
                <div
                  aria-label="Drag to reorder"
                  title="Drag to reorder"
                  style={{
                    flexShrink: 0,
                    minWidth: '44px', width: '44px', height: '44px', borderRadius: '8px',
                    border: '1px dashed rgba(255,255,255,0.08)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    cursor: 'grab', color: 'var(--text-disabled)',
                    touchAction: 'none',
                  }}
                >
                  <DotsNine size={16} weight="regular" />
                </div>
                <BookmarkSimple size={14} style={{ color: '#8B5CF6', flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontFamily: 'var(--font-ui)', fontSize: '12px',
                    color: 'var(--text-primary)',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {bm.content?.title || 'Untitled'}
                  </div>
                  <div style={{
                    fontFamily: 'var(--font-ui)', fontSize: '10px',
                    color: 'var(--text-disabled)',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {bm.content?.url || ''}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                  {bm.content?.url && (
                    <button
                      onClick={() => window.open(bm.content.url, '_blank')}
                      title="Open link"
                      style={{
                        width: '44px', height: '44px', borderRadius: '6px',
                        border: 'none', background: 'transparent',
                        color: 'var(--text-secondary)', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}
                    >
                      <ArrowSquareOut size={12} />
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(bm.id)}
                    title="Remove bookmark"
                    style={{
                      width: '44px', height: '44px', borderRadius: '6px',
                      border: 'none', background: 'transparent',
                      color: 'var(--text-disabled)', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    <Trash size={12} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
