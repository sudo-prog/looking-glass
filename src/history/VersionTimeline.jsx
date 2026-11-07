import React, { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { versionStore } from './VersionStore.js';
import { useStore } from '../store/useStore.js';
import { store as idbStore } from '../data/store.js';
import { diffSnapshots, summariseDiff } from './versionDiff.js';
import './VersionTimeline.css';

export default function VersionTimeline() {
  const canvasId = useStore((state) => state.canvasId);
  const liveItems = useStore((state) => state.items);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [compareLive, setCompareLive] = useState(false);
  const [restoringId, setRestoringId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadVersions() {
      try {
        setLoading(true);
        const list = await versionStore.listVersions(canvasId);
        if (cancelled) return;
        const sorted = (list || [])
          .slice()
          .sort((a, b) => (b?.meta?.timestamp || 0) - (a?.meta?.timestamp || 0));
        setVersions(sorted);
        setSelectedId(sorted.length > 0 ? sorted[0].id : null);
        setError(null);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    if (canvasId) {
      loadVersions();
    } else {
      setLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [canvasId]);

  const selectedIndex = useMemo(
    () => versions.findIndex((v) => v.id === selectedId),
    [versions, selectedId],
  );

  const diff = useMemo(() => {
    const selected = versions[selectedIndex];
    if (!selected) return null;
    // Compare against the next-older version, or against the live canvas.
    const after = compareLive || selectedIndex === versions.length - 1
      ? { items: liveItems || [] }
      : versions[selectedIndex + 1].snapshot;
    return diffSnapshots(selected.snapshot, after);
  }, [versions, selectedIndex, compareLive, liveItems]);

  const handleRestore = useCallback(async (version) => {
    setRestoringId(version.id);
    try {
      const restored = await versionStore.restoreVersion(version.id);
      const previousItems = useStore.getState().items || [];
      const nextItems = Array.isArray(restored?.snapshot?.items) ? restored.snapshot.items : [];

      // Persist first so the canvas never shows state the DB does not have.
      if (nextItems.length > 0) {
        await idbStore.bulkImport(nextItems);
      }
      useStore.setState({ items: nextItems });

      const when = new Date(version?.meta?.timestamp || 0).toLocaleString();
      toast.success(`Restored version from ${when}`, {
        action: {
          label: 'Undo',
          onClick: async () => {
            if (previousItems.length > 0) {
              await idbStore.bulkImport(previousItems);
            }
            useStore.setState({ items: previousItems });
          },
        },
      });
    } catch (err) {
      toast.error(`Restore failed: ${err.message}`);
    } finally {
      setRestoringId(null);
    }
  }, []);

  const handleDelete = useCallback(async (id) => {
    try {
      await versionStore.deleteVersion(id);
      setVersions((prev) => prev.filter((v) => v.id !== id));
      setSelectedId((prev) => (prev === id ? null : prev));
    } catch (err) {
      toast.error(`Delete failed: ${err.message}`);
    }
  }, []);

  if (loading) return <div className="version-timeline-loading">Loading…</div>;
  if (error) return <div className="version-timeline-error">Error: {error}</div>;

  return (
    <div className="version-timeline">
      <h2 className="version-timeline-heading">Version history</h2>

      {versions.length === 0 ? (
        <p className="version-timeline-empty">No saved versions.</p>
      ) : (
        <ul className="version-timeline-list">
          {versions.map((v) => (
            <li
              key={v.id}
              className={`version-timeline-item${v.id === selectedId ? ' version-timeline-item--selected' : ''}`}
            >
              <div className="version-timeline-content">
                <button
                  type="button"
                  className="version-timeline-select"
                  onClick={() => setSelectedId(v.id)}
                  aria-pressed={v.id === selectedId}
                >
                  <span className="version-timeline-id">{v.id}</span>
                  <span className="version-timeline-timestamp">
                    {new Date(v?.meta?.timestamp || 0).toLocaleString()}
                  </span>
                </button>
                <button
                  type="button"
                  className="version-timeline-restore-btn"
                  onClick={() => handleRestore(v)}
                  disabled={restoringId === v.id}
                >
                  {restoringId === v.id ? 'Restoring…' : 'Restore'}
                </button>
                <button
                  type="button"
                  className="version-timeline-delete-btn"
                  onClick={() => handleDelete(v.id)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {diff && (
        <div className="version-diff">
          <div className="version-diff-header">
            <span className="version-diff-title">Changes</span>
            <span className="version-diff-summary">{summariseDiff(diff)}</span>
            <label className="version-diff-toggle">
              <input
                type="checkbox"
                checked={compareLive}
                onChange={(e) => setCompareLive(e.target.checked)}
              />
              Compare with current
            </label>
          </div>

          <div className="version-diff-counts">
            <span className="version-diff-added">{diff.added.length} added</span>
            <span className="version-diff-removed">{diff.removed.length} removed</span>
            <span className="version-diff-changed">{diff.changed.length} changed</span>
          </div>

          {diff.changed.length > 0 && (
            <ul className="version-diff-fields">
              {diff.changed.map((entry) => (
                <li key={entry.id} className="version-diff-field">
                  <span className="version-diff-field-id">{entry.id}</span>
                  <span className="version-diff-field-names">{entry.fields.join(', ')}</span>
                </li>
              ))}
            </ul>
          )}

          {diff.removed.length > 0 && (
            <ul className="version-diff-removed-list">
              {diff.removed.map((id) => (
                <li key={id} className="version-diff-field">
                  <span className="version-diff-field-id">{id}</span>
                  <span className="version-diff-field-names">removed</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
