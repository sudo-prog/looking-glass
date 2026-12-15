/**
 * LOOKING GLASS — Canvas Context Menu (empty canvas)
 *
 * The right-click menu that appears when you right-click EMPTY canvas
 * (right-clicking a card still opens the card menu). Actions:
 *
 *   • New Folder  — creates an empty glass folder at the cursor
 *   • New Note
 *   • Add URL
 *   • Select All
 *
 * Styled to match the card ContextMenu (same glass + shadow treatment).
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  FolderSimple, NotePencil, Globe, CheckSquare, X,
} from '@phosphor-icons/react';

const MENU_WIDTH = 210;
const MENU_HEIGHT = 260;

function MenuItem({ icon: Icon, label, kbd, onClick }) {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      role="menuitem"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: '10px',
        width: '100%', minHeight: '44px', padding: '0 14px',
        border: 'none',
        background: hovered ? 'var(--state-hover)' : 'transparent',
        color: 'var(--text-primary)',
        fontFamily: 'var(--font-body)', fontSize: '13px',
        cursor: 'pointer', textAlign: 'left',
      }}
    >
      {Icon && <Icon size={15} weight="regular" style={{ flexShrink: 0, color: 'inherit' }} />}
      <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {label}
      </span>
      {kbd && (
        <span style={{
          fontFamily: 'var(--font-ui)', fontSize: '9px', letterSpacing: '0.04em',
          color: 'var(--text-disabled)',
        }}>
          {kbd}
        </span>
      )}
    </button>
  );
}

function Divider() {
  return <div style={{ height: '1px', margin: '4px 0', background: 'var(--color-border)' }} />;
}

/**
 * @param {object} props
 * @param {number} props.x     Client X of the click
 * @param {number} props.y     Client Y of the click
 * @param {Function} props.onClose
 * @param {Function} props.onAction  (action: string) => void
 */
export function CanvasContextMenu({ x, y, onClose, onAction }) {
  const menuRef = useRef(null);
  const [pos, setPos] = useState({ x, y });

  useEffect(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setPos({
      x: Math.min(x, vw - MENU_WIDTH - 8),
      y: Math.min(y, vh - MENU_HEIGHT - 8),
    });
  }, [x, y]);

  useEffect(() => {
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) onClose();
    };
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const act = (action) => { onAction?.(action); onClose(); };

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Canvas actions"
      style={{
        position: 'fixed', left: pos.x, top: pos.y,
        width: `${MENU_WIDTH}px`, maxWidth: 'calc(100vw - 16px)',
        zIndex: 'var(--z-dropdown)',
        borderRadius: '12px',
        background: 'rgba(16,16,16,0.96)',
        backdropFilter: 'blur(32px) saturate(120%)',
        WebkitBackdropFilter: 'blur(32px) saturate(120%)',
        border: '1px solid rgba(255,255,255,0.10)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.10), 0 16px 48px rgba(0,0,0,0.75), 0 4px 12px rgba(0,0,0,0.40)',
        display: 'flex', flexDirection: 'column',
        overflowX: 'hidden', overflowY: 'auto',
        maxHeight: 'calc(100dvh - 16px)',
        animation: 'ctx-appear 0.15s cubic-bezier(0.34,1.56,0.64,1) both',
      }}
    >
      <style>{`
        @keyframes ctx-appear {
          from { opacity: 0; transform: scale(0.94) translateY(-4px); }
          to   { opacity: 1; transform: scale(1)    translateY(0);    }
        }
      `}</style>

      <div style={{ paddingTop: '4px' }}>
        <MenuItem icon={FolderSimple} label="New Folder" kbd="⌥F" onClick={() => act('new-folder')} />
        <MenuItem icon={NotePencil} label="New Note" kbd="N" onClick={() => act('new-note')} />
        <MenuItem icon={Globe} label="Add URL" onClick={() => act('add-url')} />
      </div>

      <Divider />

      <div style={{ paddingBottom: '4px' }}>
        <MenuItem icon={CheckSquare} label="Select All" onClick={() => act('select-all')} />
      </div>
    </div>
  );
}

/**
 * The small menu that appears after a RIGHT-DRAG marquee selection, in the
 * macOS / iOS idiom: drag with the right button to lasso a group of cards,
 * release, and pick an action for the selection.
 */
export function SelectionActionMenu({ x, y, count, onClose, onAction }) {
  const menuRef = useRef(null);
  const [pos, setPos] = useState({ x, y });

  useEffect(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setPos({ x: Math.min(x, vw - MENU_WIDTH - 8), y: Math.min(y, vh - 220 - 8) });
  }, [x, y]);

  useEffect(() => {
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) onClose();
    };
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const act = (action) => { onAction?.(action); onClose(); };

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Selection actions"
      style={{
        position: 'fixed', left: pos.x, top: pos.y,
        width: `${MENU_WIDTH}px`, maxWidth: 'calc(100vw - 16px)',
        zIndex: 'var(--z-dropdown)',
        borderRadius: '12px',
        background: 'rgba(16,16,16,0.96)',
        backdropFilter: 'blur(32px) saturate(120%)',
        WebkitBackdropFilter: 'blur(32px) saturate(120%)',
        border: '1px solid rgba(255,255,255,0.10)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.10), 0 16px 48px rgba(0,0,0,0.75)',
        display: 'flex', flexDirection: 'column',
        overflow: 'hidden',
        animation: 'ctx-appear 0.15s cubic-bezier(0.34,1.56,0.64,1) both',
      }}
    >
      <div style={{
        padding: '10px 14px 8px', borderBottom: '1px solid var(--color-border)',
        fontFamily: 'var(--font-ui)', fontSize: '10px', letterSpacing: '0.12em',
        textTransform: 'uppercase', color: 'var(--text-secondary)',
      }}>
        {count} selected
      </div>
      <div style={{ paddingTop: '4px', paddingBottom: '4px' }}>
        <MenuItem icon={FolderSimple} label="New Folder" onClick={() => act('new-folder')} />
        <MenuItem icon={CheckSquare} label="Select All" onClick={() => act('select-all')} />
      </div>
    </div>
  );
}

export default CanvasContextMenu;
