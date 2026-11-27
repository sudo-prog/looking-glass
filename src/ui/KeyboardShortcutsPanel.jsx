import React, { useEffect, useCallback } from 'react';
import { X } from '@phosphor-icons/react';
import { SHORTCUT_CATEGORIES, SHORTCUTS } from '../utils/keyboardShortcuts.js';

/**
 * Modal panel that renders the keyboard shortcut legend grouped by category.
 *
 * Props:
 *   isOpen   {boolean}  — when false, renders nothing (parent-controlled)
 *   onClose  {() => void} — required
 */
export default function KeyboardShortcutsPanel({ isOpen, onClose }) {
  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    },
    [onClose],
  );

  useEffect(() => {
    if (!isOpen) return;
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleKeyDown]);

  if (!isOpen) return null;

  const closeStyle = {
    border: 'none',
    background: 'transparent',
    color: 'var(--text-secondary)',
    cursor: 'pointer',
    minWidth: '44px',
    minHeight: '44px',
    padding: '4px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };

  const kbdStyle = {
    minWidth: '44px',
    minHeight: '44px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '2px 8px',
    borderRadius: '6px',
    border: '1px solid var(--color-border)',
    background: 'var(--glass-frost)',
    color: 'var(--text-primary)',
    fontFamily: 'var(--font-ui)',
    fontSize: '11px',
    fontWeight: '600',
    textTransform: 'uppercase',
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 300,
        background: 'rgba(0,0,0,0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(620px, calc(100vw - 24px))',
          maxHeight: 'min(80dvh, 720px)',
          overflowY: 'auto',
          borderRadius: '16px',
          border: '1px solid var(--color-border)',
          background: 'rgba(20,20,20,0.96)',
          backdropFilter: 'blur(18px)',
          padding: '16px',
          paddingBottom: 'calc(16px + env(safe-area-inset-bottom))',
          display: 'flex',
          flexDirection: 'column',
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '16px',
          }}
        >
          <span
            style={{
              fontFamily: 'var(--font-ui)',
              fontSize: '11px',
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: 'var(--text-secondary)',
            }}
          >
            KEYBOARD SHORTCUTS
          </span>
          <button onClick={onClose} style={closeStyle} aria-label="Close keyboard shortcuts">
            <X size={18} weight="regular" />
          </button>
        </div>
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {SHORTCUT_CATEGORIES.map((category) => {
            const entries = SHORTCUTS.filter((s) => s.category === category);
            if (entries.length === 0) return null;
            return (
              <section key={category} style={{ marginBottom: '16px' }}>
                <h3
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontSize: '10px',
                    letterSpacing: '0.15em',
                    textTransform: 'uppercase',
                    color: 'var(--text-secondary)',
                    margin: '0 0 8px 0',
                  }}
                >
                  {category}
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {entries.map((s) => (
                    <div
                      key={s.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        minHeight: '44px',
                      }}
                    >
                      <div style={{ display: 'flex', gap: '4px' }}>
                        {s.keys.map((key, i) => (
                          <kbd key={i} style={kbdStyle}>
                            {key}
                          </kbd>
                        ))}
                      </div>
                      <span
                        style={{
                          flex: 1,
                          fontFamily: 'var(--font-ui)',
                          fontSize: '13px',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {s.description}
                      </span>
                      <span
                        style={{
                          fontFamily: 'var(--font-ui)',
                          fontSize: '11px',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {s.display}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
