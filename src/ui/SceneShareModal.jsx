// src/ui/SceneShareModal.jsx
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { buildShareUrl } from '../lib/scenes/sceneShare.js';

export default function SceneShareModal({ scene, onClose }) {
  const [url, setUrl] = useState('');

  const handleCopy = async () => {
    const fullUrl = buildShareUrl(scene, window.location.href.split('#')[0]);
    setUrl(fullUrl);
    try {
      await navigator.clipboard.writeText(fullUrl);
      toast.success('Share link copied');
    } catch (e) {
      toast.error('Copy failed');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share scene"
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
          position: 'relative',
        }}
      >
        <button
          onClick={onClose}
          aria-label="Close share dialog"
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
          Share Scene
        </h3>

        <div style={{ marginBottom: '16px' }}>
          <label
            htmlFor="share-url"
            style={{ display: 'block', fontFamily: 'var(--font-ui)', fontSize: '10px', color: 'var(--text-secondary)', marginBottom: '8px' }}
          >
            Share URL
          </label>
          <input
            id="share-url"
            type="text"
            value={url}
            readOnly
            onFocus={(e) => e.target.select()}
            style={{
              width: '100%',
              padding: '8px',
              borderRadius: 'var(--radius-md, 8px)',
              border: '1px solid var(--color-border)',
              backgroundColor: 'var(--color-bg)',
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-ui)',
              fontSize: '11px',
              outline: 'none',
            }}
          />
        </div>

        <button
          onClick={handleCopy}
          style={{
            width: '100%',
            minHeight: '44px',
            padding: '0 16px',
            borderRadius: 'var(--radius-md, 8px)',
            border: '1px solid var(--color-border)',
            backgroundColor: 'var(--color-bg-raised)',
            color: 'var(--text-primary)',
            cursor: 'pointer',
            fontFamily: 'var(--font-ui)',
            fontSize: '10px',
          }}
        >
          Copy link
        </button>
      </div>
    </div>
  );
}
