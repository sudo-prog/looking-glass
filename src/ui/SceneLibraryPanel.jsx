// src/ui/SceneLibraryPanel.jsx
import React from 'react';
import { listStarterScenes, instantiateStarterScene } from '../lib/scenes/sceneLibrary';

export default function SceneLibraryPanel({ onRemix, onClose }) {
  const starters = listStarterScenes();

  const handleRemix = (id) => {
    const remix = instantiateStarterScene(id);
    if (remix) {
      onRemix?.(remix);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Starter scene library"
      style={{
        position: 'fixed',
        inset: '0',
        backgroundColor: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 'var(--z-toolbar, 100)',
        padding: '20px',
      }}
    >
      <div
        style={{
          backgroundColor: 'var(--color-bg-raised)',
          borderRadius: 'var(--radius-md, 8px)',
          padding: '24px',
          width: '90%',
          maxWidth: '400px',
          maxHeight: '80vh',
          overflowY: 'auto',
        }}
      >
        <button
          onClick={onClose}
          aria-label="Close library"
          style={{
            position: 'absolute',
            top: '12px',
            right: '12px',
            width: '44px',
            height: '44px',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md, 8px)',
            backgroundColor: 'var(--glass-frost)',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '16px',
          }}
        >
          ×
        </button>

        <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '18px', fontWeight: 700, margin: '0 0 16px' }}>
          Starter Scenes
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {starters.map((starter) => (
            <div
              key={starter.id}
              style={{
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-md, 8px)',
                padding: '16px',
                backgroundColor: 'var(--color-bg)',
              }}
            >
              <h4 style={{ fontFamily: 'var(--font-display)', fontSize: '15px', fontWeight: 700, margin: '0 0 8px' }}>
                {starter.name}
              </h4>
              <p style={{ fontFamily: 'var(--font-ui)', fontSize: '11px', color: 'var(--text-secondary)', margin: '0 0 8px' }}>
                {starter.description}
              </p>
              <p style={{ fontFamily: 'var(--font-ui)', fontSize: '9px', color: 'var(--text-disabled)', margin: '0 0 12px' }}>
                {starter.elementCount} elements · {starter.tags.join(', ')}
              </p>
              <button
                onClick={() => handleRemix(starter.id)}
                style={{
                  width: '100%',
                  minHeight: '44px',
                  borderRadius: 'var(--radius-md, 8px)',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-bg-raised)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  fontFamily: 'var(--font-ui)',
                  fontSize: '10px',
                }}
              >
                Remix
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
