import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useStore } from '../store/useStore.js';
import { measureCanvasComplexity } from '../lib/scenes/canvasComplexity.js';
import { loadEvents } from '../lib/analytics/usageStore.js';
import { summarize, formatDuration } from '../lib/analytics/usageInsights.js';
import '../styles/sidekick.css';

export function SidekickPanel() {
  const {
    items,
    selectedIds,
    canvasName,
    addNote,
    addAudio,
    exportDialogOpen,
  } = useStore();
  const [isOpen, setIsOpen] = useState(false);
  const [usageSummary, setUsageSummary] = useState(null);
  const sidekickRef = useRef(null);

  // Handle Escape key to close the panel
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, []);

  // Load usage insights
  const refreshUsage = useCallback(() => {
    setUsageSummary(summarize(loadEvents()));
  }, []);

  useEffect(() => {
    refreshUsage();
  }, [refreshUsage]);

  // Calculate canvas complexity (memoized on items; canvas items are
  // mapped to scene elements inside measureCanvasComplexity).
  const sceneComplexity = useMemo(
    () => measureCanvasComplexity(items, { durationMs: 3000 }),
    [items],
  );

  // Handle FAB click to open the panel
  const handleOpen = () => {
    setIsOpen(true);
    refreshUsage();
  };

  // Handle close button click
  const handleClose = () => {
    setIsOpen(false);
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        className="sidekick-fab"
        aria-label="Open Sidekick"
        title="Open Sidekick"
        onClick={handleOpen}
        style={{
          minWidth: '44px',
          minHeight: '44px',
          zIndex: 'calc(var(--z-toolbar, 100) + 3)',
        }}
      >
        Sidekick
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Sidekick panel"
      className="sidekick-panel"
      ref={sidekickRef}
    >
      <div className="sidekick-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', color: 'var(--text-primary)' }}>
            {canvasName || 'Untitled Canvas'}
          </h3>
          <button
            className="close-button"
            onClick={handleClose}
            aria-label="Close sidekick panel"
          >
            ×
          </button>
        </div>
      </div>
      
      <div className="sidekick-content">
        <div
          className="sidekick-stats"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginBottom: '16px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: '4px' }}>
            <div
              className="label"
              style={{
                fontSize: '14px',
                fontWeight: '500',
                color: 'var(--text-primary)',
              }}
            >
              Items
            </div>
            <span
              data-testid="sidekick-item-count"
              style={{
                fontSize: '14px',
                color: 'var(--text-secondary)',
              }}
            >
              {items.length}
            </span>
          </div>
          <div style={{ textAlign: 'center', marginBottom: '4px' }}>
            <div
              className="label"
              style={{
                fontSize: '14px',
                fontWeight: '500',
                color: 'var(--text-primary)',
              }}
            >
              Selected
            </div>
            <span style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
              {selectedIds.size}
            </span>
          </div>
          <div style={{ textAlign: 'center', marginBottom: '4px' }}>
            <div
              className="label"
              style={{
                fontSize: '14px',
                fontWeight: '500',
                color: 'var(--text-primary)',
              }}
            >
              Complexity
            </div>
            <span
              style={{
                fontSize: '14px',
                color: 'var(--text-secondary)',
                textTransform: 'capitalize',
              }}
            >
              {sceneComplexity.label}
            </span>
          </div>
        </div>
        
        <div style={{ marginBottom: '16px' }}>
          <h4
            style={{ margin: 0, fontSize: '14px', color: 'var(--text-primary)' }}
          >
            Usage Insights
          </h4>
          <div
            className="usage-insights"
            style={{
              fontSize: '12px',
              color: 'var(--text-secondary)',
              marginTop: '4px',
            }}
          >
            {usageSummary ? (
              <>
                {usageSummary.totalEvents} total events •{' '}
                {usageSummary.sessions} sessions •{' '}
                {formatDuration(usageSummary.totalTimeMs)}
              </>
            ) : (
              'Loading...'
            )}
          </div>
        </div>
        
        <div
          className="sidekick-actions"
          style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
            marginBottom: '16px',
          }}
        >
          <button
            className="action-button"
            onClick={addNote}
            aria-label="Add note"
            title="Add note (N)"
          >
            <span style={{ fontSize: '18px' }}>✏️</span>
          </button>
          <button
            className="action-button"
            onClick={addAudio}
            aria-label="Add audio memo"
            title="Add audio memo"
          >
            <span style={{ fontSize: '18px' }}>🔊</span>
          </button>
          <button
            className="action-button"
            onClick={() => useStore.setState({ exportDialogOpen: true })}
            disabled={exportDialogOpen}
            aria-label="Export"
            title="Export"
          >
            <span style={{ fontSize: '18px' }}>⬇️</span>
          </button>
        </div>
      </div>
    </div>
  );
}