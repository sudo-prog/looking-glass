/**
 * LOOKING GLASS — Glass Folder Card
 *
 * A CSS/SVG re-implementation of the React Bits "Folder" component
 * (https://reactbits.dev/components/folder?preset=glass&variant=glass&content=photos&mode=book)
 * adapted for the Looking Glass canvas.
 *
 * Why a re-implementation rather than vendoring the upstream WebGL source:
 * upstream renders through a WebGL2 pipeline that captures the page backdrop
 * with html2canvas-style DOM painting. On an infinitely zoomable canvas that
 * backdrop capture is both expensive and visually wrong (it would sample the
 * card, not the space). This version keeps the upstream's visual language —
 * book-mode cover that swings open, glass front, tab label, photo pages
 * fanned out inside — using pure CSS transforms, so it scales cleanly with
 * the canvas zoom.
 *
 * The prop/setting surface is identical to upstream (see
 * FOLDER_STYLE_DEFAULTS in src/data/schema.js):
 *   mode, variant, layout, color, paperColor, label, tabPosition, openOn,
 *   size, frost, tilt, speed, bounce, peek, intro, draggable, zoomOnClick,
 *   theme, content
 */
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { getFolderStyle } from '../data/schema.js';

function hexToRgb(hex) {
  const value = String(hex || '#7aa7ff').replace('#', '');
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value;
  const int = parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(int)) return [122, 167, 255];
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}

function rgba(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const PAGE_TILT = [-7, 4, -3, 8, -5, 3];
const PAGE_RISE = [0, 9, 17, 24, 30, 35];

function FolderPage({ item, index, open, style, scale, zoomed }) {
  const title = item?.content?.title || 'Untitled';
  const image = item?.content?.image_url || item?.meta?.favicon_url || null;
  const isPhoto = style.content === 'photos';

  return (
    <div
      className="lg-folder-page"
      style={{
        width: 108 * scale,
        height: 138 * scale,
        borderRadius: 8 * scale,
        background: style.variant === 'glass'
          ? `linear-gradient(160deg, rgba(255,255,255,0.22), rgba(255,255,255,0.04)), ${rgba(style.paperColor, 0.14)}`
          : style.paperColor,
        border: '1px solid rgba(255,255,255,0.28)',
        boxShadow: open
          ? `0 ${12 * scale}px ${26 * scale}px rgba(0,0,0,${0.45 * scale})`
          : `0 ${4 * scale}px ${10 * scale}px rgba(0,0,0,0.35)`,
        transform: open
          ? `translateY(${-PAGE_RISE[index % PAGE_RISE.length] * scale}px) rotate(${PAGE_TILT[index % PAGE_TILT.length]}deg) scale(${zoomed ? 1.28 : 1})`
          : `translateY(${index * 1.5 * scale}px) rotate(${PAGE_TILT[index % PAGE_TILT.length] * 0.25}deg)`,
        transformOrigin: 'bottom center',
        transition: `transform ${0.42 / Math.max(0.2, style.speed)}s cubic-bezier(0.22,1,0.36,1) ${index * 0.04}s, box-shadow 0.3s ease`,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 10 + index,
      }}
    >
      {isPhoto && image ? (
        <img
          src={image}
          alt=""
          loading="lazy"
          style={{ width: '100%', height: '68%', objectFit: 'cover', display: 'block', pointerEvents: 'none' }}
        />
      ) : (
        <div style={{ padding: `${10 * scale}px ${11 * scale}px`, display: 'flex', flexDirection: 'column', gap: `${5 * scale}px` }}>
          <span style={{
            fontFamily: 'var(--font-body)', fontSize: `${11 * scale}px`, fontWeight: 600,
            color: style.variant === 'glass' ? 'rgba(255,255,255,0.95)' : '#1c1c1e',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {title}
          </span>
          <span style={{ width: '62%', height: `${5 * scale}px`, borderRadius: 999, background: style.variant === 'glass' ? 'rgba(255,255,255,0.42)' : 'rgba(0,0,0,0.16)' }} />
          <span style={{ width: '88%', height: `${4 * scale}px`, borderRadius: 999, background: style.variant === 'glass' ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.10)' }} />
          <span style={{ width: '74%', height: `${4 * scale}px`, borderRadius: 999, background: style.variant === 'glass' ? 'rgba(255,255,255,0.24)' : 'rgba(0,0,0,0.08)' }} />
        </div>
      )}
    </div>
  );
}

/**
 * @param {object} props
 * @param {object} props.item       The LG FOLDER item
 * @param {boolean} props.isSelected
 * @param {Function} props.onSelect
 * @param {Function} props.onDragStart
 * @param {Function} props.onOpen    Open the folder's full contents
 * @param {number} props.scale       Canvas zoom scale
 */
export function GlassFolderCard({ item, isSelected, onSelect, onDragStart, onOpen, scale = 1 }) {
  const style = getFolderStyle(item?.style?.folder);
  const children = item?.meta?.child_items || [];
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [zoomedIndex, setZoomedIndex] = useState(null);
  const timer = useRef(null);

  const label = style.label || item?.content?.title || 'Folder';
  const size = Math.max(0.6, Math.min(1.6, style.size || 1));
  const cardW = 220 * size;
  const cardH = 176 * size;
  const tabH = 26 * size;

  useEffect(() => () => clearTimeout(timer.current), []);

  const openFolder = useCallback(() => {
    setOpen((v) => !v);
    setZoomedIndex(null);
  }, []);

  // openOn: 'hover' opens on pointer-enter; 'click' waits for a click.
  const handleEnter = useCallback(() => {
    setHovered(true);
    if (style.openOn === 'hover') {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setOpen(true), 120);
    }
  }, [style.openOn]);

  const handleLeave = useCallback(() => {
    setHovered(false);
    clearTimeout(timer.current);
    if (style.openOn === 'hover') setOpen(false);
  }, [style.openOn]);

  const visibleChildren = children.slice(0, 6);
  const restCount = Math.max(0, children.length - visibleChildren.length);

  const tabStyle = {
    position: 'absolute',
    top: 0,
    height: tabH,
    borderRadius: `${10 * size}px ${10 * size}px 0 0`,
    background: style.variant === 'glass'
      ? `linear-gradient(180deg, rgba(255,255,255,0.34), rgba(255,255,255,0.10)), ${rgba(style.color, 0.55)}`
      : style.color,
    border: '1px solid rgba(255,255,255,0.30)',
    borderBottom: 'none',
    display: 'flex',
    alignItems: 'center',
    padding: `0 ${10 * size}px`,
    fontFamily: 'var(--font-ui)',
    fontSize: `${11 * size}px`,
    fontWeight: 600,
    color: style.variant === 'glass' ? '#fff' : 'rgba(0,0,0,0.75)',
    letterSpacing: '0.02em',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    pointerEvents: 'none',
  };

  const tabLeft = style.tabPosition === 'left'
    ? 8 * size
    : style.tabPosition === 'center'
      ? '50%'
      : 'auto';
  const tabRight = style.tabPosition === 'right' ? 8 * size : 'auto';
  const tabTransform = style.tabPosition === 'center' ? 'translateX(-50%)' : 'none';

  return (
    <div
      className={`canvas-card lg-glass-folder${isSelected ? ' selected' : ''}`}
      data-id={item.id}
      data-type={item.type}
      style={{
        left: item.x,
        top: item.y,
        width: cardW,
        height: cardH + tabH,
        position: 'absolute',
      }}
      onPointerDown={onDragStart}
      onClick={(e) => onSelect(e.ctrlKey || e.metaKey)}
      onDoubleClick={(e) => { e.stopPropagation(); onOpen?.(item.id); }}
      onPointerEnter={handleEnter}
      onPointerLeave={handleLeave}
      onContextMenu={(e) => { e.stopPropagation(); }}
    >
      {/* Pages fanned out of the folder */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          gap: `${-34 * size}px`,
          paddingBottom: `${18 * size}px`,
          pointerEvents: 'none',
          zIndex: 1,
        }}
      >
        {visibleChildren.map((child, index) => (
          <div
            key={child.id}
            style={{
              pointerEvents: open ? 'auto' : 'none',
              cursor: 'pointer',
              zIndex: 10 + index,
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (!open) return;
              if (style.zoomOnClick) {
                setZoomedIndex(zoomedIndex === index ? null : index);
              }
              onOpen?.(item.id, child.id);
            }}
          >
            <FolderPage
              item={child}
              index={index}
              open={open}
              style={style}
              scale={size}
              zoomed={zoomedIndex === index}
            />
          </div>
        ))}
      </div>

      {/* Front cover — swings open in book mode */}
      <div
        onClick={(e) => { e.stopPropagation(); openFolder(); }}
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          width: cardW,
          height: cardH,
          borderRadius: `${14 * size}px ${14 * size}px ${14 * size}px ${3 * size}px`,
          transformOrigin: 'left bottom',
          transform: open
            ? (style.mode === 'book' ? 'rotateY(-64deg)' : 'rotateX(-22deg)')
            : 'none',
          transition: `transform ${0.45 / Math.max(0.2, style.speed)}s cubic-bezier(0.22,1,0.36,1)`,
          background: style.variant === 'glass'
            ? `linear-gradient(155deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.08) 46%, rgba(255,255,255,0.16) 100%), ${rgba(style.color, 0.24)}`
            : style.variant === 'matte'
              ? `linear-gradient(160deg, ${rgba(style.color, 0.95)}, ${rgba(style.color, 0.78)})`
              : `linear-gradient(160deg, ${rgba(style.color, 0.98)}, ${rgba(style.color, 0.72)})`,
          backdropFilter: style.variant === 'glass'
            ? `blur(${1.5 + style.frost * 10}px) saturate(1.8)`
            : undefined,
          WebkitBackdropFilter: style.variant === 'glass'
            ? `blur(${1.5 + style.frost * 10}px) saturate(1.8)`
            : undefined,
          border: '1px solid rgba(255,255,255,0.34)',
          boxShadow: isSelected
            ? `0 0 0 2px ${rgba(style.color, 0.45)}, 0 14px 34px rgba(0,0,0,0.5)`
            : '0 10px 26px rgba(0,0,0,0.45)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: `${14 * size}px ${16 * size}px`,
          cursor: 'pointer',
          zIndex: 30,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span style={{
            fontFamily: 'var(--font-ui)', fontSize: `${10 * size}px`,
            letterSpacing: '0.14em', textTransform: 'uppercase',
            color: style.variant === 'glass' ? 'rgba(255,255,255,0.86)' : 'rgba(0,0,0,0.62)',
          }}>
            {children.length} item{children.length === 1 ? '' : 's'}
          </span>
          {restCount > 0 && (
            <span style={{
              fontFamily: 'var(--font-ui)', fontSize: `${9 * size}px`,
              color: style.variant === 'glass' ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.5)',
            }}>
              +{restCount}
            </span>
          )}
        </div>
        <div>
          <div style={{
            fontFamily: 'var(--font-body)', fontSize: `${14 * size}px`, fontWeight: 700,
            color: style.variant === 'glass' ? '#fff' : 'rgba(0,0,0,0.82)',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            textShadow: style.variant === 'glass' ? '0 1px 6px rgba(0,0,0,0.45)' : 'none',
          }}>
            {label}
          </div>
          {item?.content?.description && (
            <div style={{
              fontFamily: 'var(--font-body)', fontSize: `${11 * size}px`, marginTop: `${3 * size}px`,
              color: style.variant === 'glass' ? 'rgba(255,255,255,0.78)' : 'rgba(0,0,0,0.55)',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {item.content.description}
            </div>
          )}
        </div>
      </div>

      {/* Tab label */}
      <div style={{ ...tabStyle, left: tabLeft, right: tabRight, transform: tabTransform, zIndex: 40 }}>
        {label}
      </div>
    </div>
  );
}

export default GlassFolderCard;
