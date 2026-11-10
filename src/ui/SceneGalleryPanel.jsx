// src/ui/SceneGalleryPanel.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { buildShareUrl } from '../lib/scenes/sceneShare.js';
import { listGalleryScenes, publishScene, unpublishScene, remixGalleryScene, clearGallery } from '../lib/scenes/sceneGallery.js';

export default function SceneGalleryPanel({ open, onClose, onRemix, scene: propScene }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);

  const refresh = () => {
    setEntries(listGalleryScenes());
  };

  useEffect(() => {
    if (open) {
      refresh();
    }
  }, [open]);

  const handlePublish = async () => {
    if (!propScene) return;
    setLoading(true);
    const res = publishScene(propScene, { author: 'Anonymous', now: Date.now() });
    if (res.ok) {
      toast.success('Scene published');
      refresh();
    } else {
      toast.error(res.error || 'Publish failed');
    }
    setLoading(false);
  };

  const handleRemix = (id) => {
    const result = remixGalleryScene(id);
    if (result) {
      onRemix(result);
      toast.success('Scene remixed');
    } else {
      toast.error('Remix failed');
    }
  };

  const handleCopyLink = (entry) => {
    const url = buildShareUrl(entry.scene, window.location.href.split('#')[0]);
    void navigator.clipboard.writeText(url);
    toast.success('Link copied');
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Scene Gallery"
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
          maxWidth: '800px',
          position: 'relative',
        }}
      >
        <button
          onClick={onClose}
          aria-label="Close gallery"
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
          Scene Gallery
        </h3>

        {entries.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
            No scenes in gallery.
          </div>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            gap: '16px',
          }}
        >
          {entries.map((entry) => (
            <div
              key={entry.id}
              style={{
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-md, 8px)',
                padding: '12px',
                backgroundColor: 'var(--color-bg)',
              }}
            >
              <h4 style={{ margin: '0 0 8px', fontFamily: 'var(--font-ui)', fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>{entry.name}</h4>
              <p style={{ margin: '0 0 4px', fontFamily: 'var(--font-ui)', fontSize: '11px', color: 'var(--text-secondary)' }}>{entry.elementCount} elements</p>
              {entry.tags.length > 0 && (
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '8px' }}>{entry.tags.map((tag) => (
                  <span key={tag} style={{ fontSize: '9px', padding: '2px 6px', borderRadius: '999px', backgroundColor: 'var(--color-bg-raised)', color: 'var(--text-primary)' }}>{tag}</span>
                ))}</div>
              )}
              <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                <button
                  onClick={() => handleRemix(entry.id)}
                  disabled={loading}
                  style={{ flex: 1, minHeight: '44px', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md, 8px)', backgroundColor: 'var(--color-bg-raised)', color: 'var(--text-primary)', cursor: 'pointer', fontFamily: 'var(--font-ui)', fontSize: '10px' }}
                >
                  Remix
                </button>
                <button
                  onClick={() => handleCopyLink(entry)}
                  disabled={loading}
                  style={{ flex: 1, minHeight: '44px', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md, 8px)', backgroundColor: 'var(--color-bg-raised)', color: 'var(--text-primary)', cursor: 'pointer', fontFamily: 'var(--font-ui)', fontSize: '10px' }}
                >
                  Copy link
                </button>
              </div>
            </div>
          ))}
        </div>

        {propScene && (
          <div style={{ marginTop: '24px', textAlign: 'center' }}>
            <button
              onClick={handlePublish}
              disabled={loading}
              style={{ minWidth: '160px', minHeight: '44px', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md, 8px)', backgroundColor: 'var(--color-bg-raised)', color: 'var(--text-primary)', cursor: 'pointer', fontFamily: 'var(--font-ui)', fontSize: '12px' }}
            >
              Publish
            </button>
          </div>
        )}
      </div>
    </div>
  );
}