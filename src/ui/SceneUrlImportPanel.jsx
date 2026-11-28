import React, { useState, useRef, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { buildSceneFromPage, pickPrioritySvgs, summarizeForToast } from '../../src/lib/scenes/sceneUrlImport.js';

const buttonStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '4px',
  minHeight: '44px',
  minWidth: '44px',
  padding: '0 12px',
  borderRadius: 'var(--radius-md, 8px)',
  border: '1px solid var(--color-border)',
  background: 'var(--glass-frost)',
  color: 'var(--text-secondary)',
  fontFamily: 'var(--font-ui)',
  fontSize: '11px',
  cursor: 'pointer',
};

export default function SceneUrlImportPanel({ onImported, onClose }) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewScene, setPreviewScene] = useState(null);

  const handleImport = async () => {
    const trimmed = url.trim();
    if (!trimmed) {
      toast.error('Please enter a URL');
      return;
    }
    setLoading(true);
    try {
      const response = await fetch('/api/url-import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: trimmed }),
      });

      if (response.status === 400) {
        toast.error('Bad request: ' + (await response.text()));
        return;
      }
      if (response.status === 403) {
        toast.error('Access blocked: the URL is not allowed');
        return;
      }
      if (response.status === 502) {
        toast.error('Upstream fetch failed');
        return;
      }
      if (response.status === 504) {
        toast.error('Request timeout');
        return;
      }
      if (response.status === 413) {
        toast.error('Response body too large');
        return;
      }
      if (!response.ok) {
        toast.error('Upstream error: ' + response.status);
        return;
      }

      const payload = await response.json();

      // Build scene from payload
      const scene = buildSceneFromPage(payload);
      setPreviewScene(scene);

      // Validate
      const validateResult = validateScene(scene);
      if (!validateResult.ok) {
        toast.error('Built scene is invalid: ' + validateResult.errors.map((e) => e.message).join(', '));
        return;
      }

      setShowPreview(true);
    } catch (err) {
      const message = err?.message || String(err);
      if (message === 'TIMEOUT') {
        toast.error('Request timed out (8s limit)');
      } else if (message === 'BLOCKED_HOST') {
        toast.error('Access blocked: private or reserved IP detected');
      } else if (message === 'BODY_TOO_LARGE') {
        toast.error('Response body too large');
      } else if (message.includes('UPSTREAM_')) {
        toast.error('Failed to fetch the URL');
      } else {
        toast.error('Import failed: ' + message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!previewScene) return;
    onImported(previewScene);
    setShowPreview(false);
    onClose();
  };

  const handleCancel = () => {
    setShowPreview(false);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: '0',
        backgroundColor: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 'var(--z-toolbar, 100)',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Import from URL"
        style={{
          width: '560px',
          maxWidth: '90vw',
          background: 'var(--color-bg-raised)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md, 8px)',
          padding: '32px',
          outline: 'none',
        }}
      >
        <h3 style={{ margin: '0 0 24px', fontFamily: 'var(--font-display)', fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)' }}>
          Import from URL
        </h3>

        <div style={{ marginBottom: '24px' }}>
          <label
            style={{
              display: 'block',
              fontFamily: 'var(--font-ui)',
              fontSize: '14px',
              color: 'var(--text-primary)',
              marginBottom: '8px',
            }}
          >
            Website URL
          </label>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            style={{
              width: '100%',
              marginTop: '4px',
              minHeight: '44px',
              padding: '0 12px',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md, 8px)',
              background: 'var(--color-bg)',
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-body)',
              fontSize: '14px',
              outline: 'none',
            }}
            placeholder="https://example.com"
            aria-label="Website URL to import"
          />
        </div>

        {showPreview && previewScene && !loading && (
          <div style={{ marginBottom: '24px' }}>
            <p style={{ margin: '0 0 12px', fontFamily: 'var(--font-ui)', fontSize: '14px', color: 'var(--text-primary)' }}>
              Scene preview
            </p>
            <p style={{ margin: '4px 0 12px', fontFamily: 'var(--font-ui)', fontSize: '13px', color: 'var(--text-secondary)' }}>
              {previewScene.name} — {previewScene.elements.length} element{previewScene.elements.length === 1 ? '' : 's'}
            </p>
            <p style={{ margin: '4px 0 12px', fontFamily: 'var(--font-ui)', fontSize: '13px', color: 'var(--text-disabled)' }}>
              {previewScene.description || '(no description)'}
            </p>
          </div>
        )}

        <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
          {showPreview
            ? <>
              <button
                type="button"
                onClick={handleCancel}
                style={{ ...buttonStyle, flex: 1, opacity: 0.6, cursor: 'not-allowed' }}
                aria-label="Cancel import"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                style={{ ...buttonStyle, flex: 1, background: 'var(--color-accent)', color: 'var(--text-accent)' }}
                aria-label="Confirm import"
              >
                Import
              </button>
            </>
            : <>
              <button
                type="button"
                onClick={handleImport}
                style={{ ...buttonStyle, flex: 1, background: 'var(--color-accent)', color: 'var(--text-accent)' }}
                disabled={loading}
                aria-label="Import URL"
              >
                {loading ? 'Importing…' : 'Import'}
              </button>
            </>
          }
        </div>
      </div>
    </div>
  );
}