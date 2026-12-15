/**
 * LOOKING GLASS — Bookmarks Browser
 *
 * A browser-like surface for the bookmarks inside Looking Glass:
 *
 *   • every bookmark renders as a ROUNDED SQUARE thumbnail of the page
 *   • click a tile to highlight it (selection ring)
 *   • press SPACE on the focused tile to open a preview
 *   • the preview can open the live page in an in-app browser frame
 *     (iframe with a fallback to the captured thumbnail / "Open in tab")
 *
 * The panel reads the bookmarks out of the store, so anything imported from
 * Safari (or any other import path) shows up here automatically.
 */
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X, MagnifyingGlass, ArrowSquareOut, Globe, BookOpen, ArrowLeft, LinkSimple,
} from '@phosphor-icons/react';
import { ITEM_TYPES } from '../data/schema.js';

// ── Thumbnail resolution ───────────────────────────────────

/**
 * Best available image for a bookmark.
 * 1. the stored og:image / screenshot (content.image_url)
 * 2. the site's favicon (meta.favicon_url) — cheap, always exists
 * 3. null → the tile falls back to a generated monogram
 */
export function thumbnailFor(item) {
  return item?.content?.image_url || item?.meta?.favicon_url || null;
}

function monogram(item) {
  const title = (item?.content?.title || item?.content?.url || '?').trim();
  return title.slice(0, 2).toUpperCase();
}

function domainOf(item) {
  if (item?.meta?.domain) return item.meta.domain;
  try { return new URL(item.content.url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

/** Deterministic hue from the domain so a site keeps the same tile colour. */
function hueFor(item) {
  const domain = domainOf(item) || 'link';
  let hash = 0;
  for (let i = 0; i < domain.length; i += 1) hash = (hash * 31 + domain.charCodeAt(i)) >>> 0;
  return hash % 360;
}

// ── Bookmark tile ──────────────────────────────────────────

function BookmarkTile({ item, isSelected, onSelect, onOpen, index }) {
  const src = thumbnailFor(item);
  const hue = hueFor(item);

  return (
    <button
      type="button"
      className="lg-bm-tile"
      data-bookmark-id={item.id}
      aria-label={item.content.title || item.content.url}
      aria-pressed={isSelected}
      tabIndex={0}
      onClick={(e) => onSelect(item, e.ctrlKey || e.metaKey)}
      onDoubleClick={() => onOpen(item)}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          onOpen(item);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          onOpen(item);
        }
      }}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '8px',
        padding: '10px 8px 12px',
        borderRadius: '18px',
        border: '1px solid transparent',
        background: isSelected ? 'rgba(122,167,255,0.16)' : 'transparent',
        outline: isSelected ? '2px solid #7aa7ff' : 'none',
        outlineOffset: '-1px',
        cursor: 'pointer',
        fontFamily: 'var(--font-body)',
        minHeight: '44px',
        transition: 'background 0.14s ease, transform 0.14s ease',
        position: 'relative',
      }}
      onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = 'none'; }}
    >
      <span
        style={{
          width: '104px',
          height: '104px',
          borderRadius: '22px',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: src
            ? 'rgba(255,255,255,0.06)'
            : `linear-gradient(150deg, hsl(${hue} 62% 58%), hsl(${(hue + 40) % 360} 58% 42%))`,
          border: '1px solid rgba(255,255,255,0.18)',
          boxShadow: isSelected
            ? '0 0 0 3px rgba(122,167,255,0.45), 0 10px 26px rgba(0,0,0,0.45)'
            : '0 8px 20px rgba(0,0,0,0.38)',
          position: 'relative',
          flexShrink: 0,
        }}
      >
        {src ? (
          <img
            src={src}
            alt=""
            loading="lazy"
            draggable={false}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        ) : (
          <span style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: '30px',
            color: 'rgba(255,255,255,0.92)',
            letterSpacing: '0.02em',
            textShadow: '0 2px 8px rgba(0,0,0,0.4)',
          }}>
            {monogram(item)}
          </span>
        )}
        {isSelected && (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute', right: '6px', bottom: '6px',
              width: '22px', height: '22px', borderRadius: '50%',
              background: '#7aa7ff', color: '#08111f',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '12px', fontWeight: 800,
            }}
          >
            ✓
          </span>
        )}
      </span>
      <span style={{
        fontSize: '11px',
        lineHeight: 1.25,
        color: 'var(--text-primary)',
        textAlign: 'center',
        width: '104px',
        overflow: 'hidden',
        display: '-webkit-box',
        WebkitLineClamp: 2,
        WebkitBoxOrient: 'vertical',
        wordBreak: 'break-word',
      }}>
        {item.content.title || item.content.url}
      </span>
      <span style={{
        fontSize: '9px',
        color: 'var(--text-disabled)',
        width: '104px',
        textAlign: 'center',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}>
        {domainOf(item)}
      </span>
    </button>
  );
}

// ── Preview overlay ────────────────────────────────────────

function BookmarkPreview({ item, onClose }) {
  const [mode, setMode] = useState('page');
  const [blocked, setBlocked] = useState(false);
  const url = item?.content?.url || '';
  const src = thumbnailFor(item);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-label="Bookmark preview"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: 'fixed', inset: 0, zIndex: 'calc(var(--z-toolbar) + 4)',
        background: 'rgba(0,0,0,0.62)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div style={{
        width: 'min(1040px, 96vw)',
        height: 'min(720px, 92dvh)',
        display: 'flex', flexDirection: 'column',
        borderRadius: '20px',
        overflow: 'hidden',
        background: 'rgba(18,18,20,0.96)',
        border: '1px solid rgba(255,255,255,0.12)',
        boxShadow: '0 32px 90px rgba(0,0,0,0.72)',
      }}>
        {/* Title bar */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: '10px',
          padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.10)',
          flexShrink: 0,
        }}>
          <button
            onClick={onClose}
            aria-label="Close preview"
            style={{
              width: '44px', height: '44px', minWidth: '44px', minHeight: '44px',
              borderRadius: '10px', border: 'none',
              background: 'rgba(255,255,255,0.08)', color: '#fff',
              display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{
              fontFamily: 'var(--font-body)', fontSize: '13px', fontWeight: 600,
              color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {item.content.title || 'Untitled'}
            </div>
            <div style={{
              fontFamily: 'var(--font-mono)', fontSize: '10px',
              color: 'rgba(255,255,255,0.52)', overflow: 'hidden',
              textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {url}
            </div>
          </div>
          <button
            onClick={() => setMode((m) => (m === 'page' ? 'thumb' : 'page'))}
            title={mode === 'page' ? 'Show thumbnail' : 'Show live page'}
            style={{
              height: '44px', minHeight: '44px', padding: '0 12px',
              borderRadius: '10px', border: '1px solid rgba(255,255,255,0.14)',
              background: 'transparent', color: 'rgba(255,255,255,0.78)',
              display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer',
              fontFamily: 'var(--font-ui)', fontSize: '11px',
            }}
          >
            {mode === 'page' ? <BookOpen size={14} /> : <Globe size={14} />}
            {mode === 'page' ? 'Thumbnail' : 'Live page'}
          </button>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              height: '44px', minHeight: '44px', padding: '0 12px',
              borderRadius: '10px', border: '1px solid rgba(255,255,255,0.14)',
              background: 'rgba(122,167,255,0.18)', color: '#cfe0ff',
              display: 'flex', alignItems: 'center', gap: '6px',
              fontFamily: 'var(--font-ui)', fontSize: '11px', textDecoration: 'none',
            }}
          >
            <ArrowSquareOut size={14} />
            Open in tab
          </a>
        </div>

        {/* Body */}
        <div style={{ flex: 1, minHeight: 0, position: 'relative', background: '#0b0b0d' }}>
          {mode === 'page' ? (
            <>
              <iframe
                src={url}
                title={item.content.title || 'Preview'}
                sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                referrerPolicy="no-referrer"
                onLoad={() => setBlocked(false)}
                style={{
                  position: 'absolute', inset: 0, width: '100%', height: '100%',
                  border: 'none', background: '#fff',
                }}
              />
              <div
                style={{
                  position: 'absolute', left: 0, right: 0, bottom: 0,
                  padding: '10px 14px',
                  display: 'flex', alignItems: 'center', gap: '10px',
                  background: 'linear-gradient(0deg, rgba(0,0,0,0.75), transparent)',
                  color: 'rgba(255,255,255,0.78)',
                  fontFamily: 'var(--font-ui)', fontSize: '10px',
                  pointerEvents: 'none',
                }}
              >
                <LinkSimple size={12} />
                Many sites refuse to load inside a frame — use “Open in tab” if this stays blank.
              </div>
            </>
          ) : (
            <div style={{
              position: 'absolute', inset: 0, display: 'flex',
              alignItems: 'center', justifyContent: 'center', padding: '24px',
            }}>
              {src ? (
                <img
                  src={src}
                  alt=""
                  style={{
                    maxWidth: '100%', maxHeight: '100%', objectFit: 'contain',
                    borderRadius: '18px', boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
                  }}
                />
              ) : (
                <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.6)' }}>
                  <Globe size={34} style={{ marginBottom: '10px' }} />
                  <div style={{ fontFamily: 'var(--font-body)', fontSize: '13px' }}>
                    No preview image captured for this bookmark yet.
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Browser panel ──────────────────────────────────────────

/**
 * @param {object} props
 * @param {boolean} props.isOpen
 * @param {Function} props.onClose
 * @param {Array} props.items       All canvas items (bookmarks are filtered out)
 * @param {Function} props.onSelectItem
 * @param {Function} props.onAddToCanvas
 */
export function BookmarksBrowser({
  isOpen,
  onClose,
  items = [],
  selectedIds = new Set(),
  onSelectItem,
  onAddToCanvas,
}) {
  const [query, setQuery] = useState('');
  const [previewItem, setPreviewItem] = useState(null);
  const [activeFolder, setActiveFolder] = useState(null);
  const searchRef = useRef(null);

  const bookmarks = useMemo(
    () => items.filter((i) => i.type === ITEM_TYPES.BOOKMARK),
    [items],
  );

  /** Folder tree built from the FOLDER items in the current space. */
  const folders = useMemo(() => {
    const roots = [];
    items.filter((i) => i.type === ITEM_TYPES.FOLDER).forEach((folder) => {
      const children = folder.meta?.child_items || [];
      roots.push({
        id: folder.id,
        title: folder.content?.title || 'Folder',
        count: children.length,
        bookmarkIds: children.filter((c) => c.type === ITEM_TYPES.BOOKMARK).map((c) => c.id),
      });
    });
    return roots;
  }, [items]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = bookmarks;
    if (activeFolder) {
      const folder = folders.find((f) => f.id === activeFolder);
      if (folder) list = list.filter((b) => folder.bookmarkIds.includes(b.id));
    }
    if (!q) return list;
    return list.filter((b) => {
      const title = (b.content?.title || '').toLowerCase();
      const url = (b.content?.url || '').toLowerCase();
      const domain = (b.meta?.domain || '').toLowerCase();
      return title.includes(q) || url.includes(q) || domain.includes(q);
    });
  }, [bookmarks, folders, query, activeFolder]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (previewItem) setPreviewItem(null);
        else onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    searchRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, previewItem]);

  const handleSelect = useCallback((item, multi) => {
    onSelectItem?.(item.id, multi);
  }, [onSelectItem]);

  if (!isOpen) return null;

  return createPortal(
    <>
      <div
        onClick={onClose}
        style={{ position: 'fixed', inset: 0, zIndex: 'calc(var(--z-toolbar) + 2)', background: 'rgba(0,0,0,0.35)' }}
      />
      <div
        role="dialog"
        aria-label="Bookmarks"
        style={{
          position: 'fixed',
          top: 'max(12px, env(safe-area-inset-top))',
          right: 'max(12px, env(safe-area-inset-right))',
          bottom: 'max(12px, env(safe-area-inset-bottom))',
          width: 'min(1080px, 94vw)',
          zIndex: 'calc(var(--z-toolbar) + 3)',
          display: 'flex', flexDirection: 'column',
          borderRadius: '22px',
          overflow: 'hidden',
          background: 'rgba(16,16,18,0.94)',
          backdropFilter: 'blur(30px) saturate(130%)',
          WebkitBackdropFilter: 'blur(30px) saturate(130%)',
          border: '1px solid rgba(255,255,255,0.12)',
          boxShadow: '0 30px 90px rgba(0,0,0,0.68)',
        }}
      >
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: '10px',
          padding: '12px 14px', borderBottom: '1px solid rgba(255,255,255,0.10)',
          flexShrink: 0, flexWrap: 'wrap',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            <Globe size={18} weight="regular" style={{ color: '#7aa7ff' }} />
            <span style={{
              fontFamily: 'var(--font-ui)', fontSize: '12px', fontWeight: 700,
              letterSpacing: '0.14em', color: '#fff',
            }}>
              BOOKMARKS
            </span>
          </div>

          <div style={{
            flex: 1, minWidth: '180px', display: 'flex', alignItems: 'center', gap: '8px',
            padding: '0 12px', height: '44px', borderRadius: '12px',
            background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)',
          }}>
            <MagnifyingGlass size={14} style={{ color: 'rgba(255,255,255,0.55)' }} />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search bookmarks…"
              style={{
                flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none',
                color: '#fff', fontFamily: 'var(--font-body)', fontSize: '13px',
              }}
            />
          </div>

          <span style={{
            fontFamily: 'var(--font-ui)', fontSize: '10px', color: 'rgba(255,255,255,0.5)',
            whiteSpace: 'nowrap',
          }}>
            {visible.length} shown · SPACE previews
          </span>

          <button
            onClick={onClose}
            aria-label="Close bookmarks"
            style={{
              width: '44px', height: '44px', minWidth: '44px', minHeight: '44px',
              borderRadius: '10px', border: 'none', background: 'rgba(255,255,255,0.08)',
              color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Folder rail */}
        {folders.length > 0 && (
          <div style={{
            display: 'flex', gap: '8px', padding: '10px 14px', flexWrap: 'wrap',
            borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0,
          }}>
            <button
              onClick={() => setActiveFolder(null)}
              style={{
                height: '32px', padding: '0 12px', borderRadius: '999px',
                border: '1px solid rgba(255,255,255,0.14)',
                background: activeFolder === null ? 'rgba(122,167,255,0.24)' : 'transparent',
                color: '#dfe8ff', fontFamily: 'var(--font-ui)', fontSize: '11px', cursor: 'pointer',
              }}
            >
              All ({bookmarks.length})
            </button>
            {folders.map((f) => (
              <button
                key={f.id}
                onClick={() => setActiveFolder(activeFolder === f.id ? null : f.id)}
                style={{
                  height: '32px', padding: '0 12px', borderRadius: '999px',
                  border: '1px solid rgba(255,255,255,0.14)',
                  background: activeFolder === f.id ? 'rgba(122,167,255,0.24)' : 'transparent',
                  color: '#dfe8ff', fontFamily: 'var(--font-ui)', fontSize: '11px', cursor: 'pointer',
                }}
              >
                {f.title} ({f.count})
              </button>
            ))}
          </div>
        )}

        {/* Grid */}
        <div style={{
          flex: 1, overflowY: 'auto', padding: '16px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(128px, 1fr))',
          gap: '8px',
          alignContent: 'start',
        }}>
          {visible.length === 0 && (
            <div style={{
              gridColumn: '1 / -1', textAlign: 'center', padding: '48px 16px',
              color: 'rgba(255,255,255,0.55)', fontFamily: 'var(--font-body)', fontSize: '13px',
            }}>
              {bookmarks.length === 0
                ? 'No bookmarks yet — import a Safari export from the Bookmarks panel.'
                : 'No bookmarks match that search.'}
            </div>
          )}
          {visible.map((item, index) => (
            <BookmarkTile
              key={item.id}
              item={item}
              index={index}
              isSelected={selectedIds?.has?.(item.id)}
              onSelect={handleSelect}
              onOpen={setPreviewItem}
            />
          ))}
        </div>
      </div>

      {previewItem && (
        <BookmarkPreview item={previewItem} onClose={() => setPreviewItem(null)} />
      )}
    </>,
    document.body,
  );
}

export default BookmarksBrowser;
