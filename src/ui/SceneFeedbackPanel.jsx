/**
 * LOOKING GLASS — Scene feedback panel
 *
 * Compact in-app feedback capture for the Scenes workspace. The user rates the
 * current scene 1-5, optionally adds a short note, and the entry is stored
 * locally via sceneFeedback.js. Accessible, 44px targets, CSS variables only.
 */

import React, { useCallback, useState } from 'react';
import { toast } from 'react-hot-toast';
import { saveSceneFeedback, listSceneFeedback, clearSceneFeedback } from '../lib/scenes/sceneFeedback.js';

const RATINGS = [1, 2, 3, 4, 5];

/**
 * Props:
 *   scene {object} Current scene.
 */
export default function SceneFeedbackPanel({ scene }) {
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState('');
  const [count, setCount] = useState(() => listSceneFeedback().length);

  const sceneId = scene && scene.id ? scene.id : '';

  const handleSubmit = useCallback(() => {
    const result = saveSceneFeedback(sceneId, rating, note);
    if (result.ok) {
      setCount(listSceneFeedback().length);
      setRating(0);
      setNote('');
      toast.success('Thanks — feedback saved');
    } else {
      toast.error(result.error || 'Could not save feedback');
    }
  }, [sceneId, rating, note]);

  const handleClear = useCallback(() => {
    clearSceneFeedback();
    setCount(0);
    toast.success('Feedback cleared');
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontFamily: 'var(--font-ui)',
          fontSize: '9px',
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: 'var(--text-disabled)',
          padding: '2px 4px',
        }}
      >
        <span>Rate this scene</span>
        <span style={{ textTransform: 'none', letterSpacing: '0.04em' }}>{count} saved</span>
      </div>

      <div role="group" aria-label="Scene rating from 1 to 5" style={{ display: 'flex', gap: '4px' }}>
        {RATINGS.map((value) => {
          const active = rating === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setRating(value)}
              aria-pressed={active}
              aria-label={`Rate ${value} out of 5`}
              style={{
                flex: 1,
                minWidth: '44px',
                minHeight: '44px',
                borderRadius: 'var(--radius-md, 8px)',
                border: `1px solid ${active ? 'var(--text-primary)' : 'var(--color-border)'}`,
                background: active ? 'var(--state-active)' : 'var(--glass-frost)',
                color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                fontFamily: 'var(--font-ui)',
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              {value}
            </button>
          );
        })}
      </div>

      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={280}
        rows={2}
        placeholder="Optional note (280 chars)"
        aria-label="Optional feedback note"
        style={{
          width: '100%',
          minHeight: '44px',
          resize: 'vertical',
          padding: '8px 10px',
          borderRadius: 'var(--radius-md, 8px)',
          border: '1px solid var(--color-border)',
          background: 'var(--color-bg-raised)',
          color: 'var(--text-primary)',
          fontFamily: 'var(--font-body)',
          fontSize: '12px',
          boxSizing: 'border-box',
        }}
      />

      <div style={{ display: 'flex', gap: '4px' }}>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={rating === 0}
          aria-label="Save scene feedback"
          style={{
            flex: 1,
            minWidth: '44px',
            minHeight: '44px',
            borderRadius: 'var(--radius-md, 8px)',
            border: '1px solid var(--color-border)',
            background: 'var(--glass-frost)',
            color: 'var(--text-primary)',
            fontFamily: 'var(--font-ui)',
            fontSize: '10px',
            letterSpacing: '0.04em',
            cursor: rating === 0 ? 'not-allowed' : 'pointer',
            opacity: rating === 0 ? 0.45 : 1,
          }}
        >
          Save
        </button>
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear all saved scene feedback"
          style={{
            minWidth: '44px',
            minHeight: '44px',
            padding: '0 12px',
            borderRadius: 'var(--radius-md, 8px)',
            border: '1px solid var(--color-border)',
            background: 'var(--glass-frost)',
            color: 'var(--text-secondary)',
            fontFamily: 'var(--font-ui)',
            fontSize: '10px',
            letterSpacing: '0.04em',
            cursor: 'pointer',
          }}
        >
          Clear
        </button>
      </div>
    </div>
  );
}
