/**
 * LOOKING GLASS — Scene state machine panel
 *
 * Compact panel for the Scenes workspace right-hand rail. Lists the supported
 * interactive events and lets the user fire each one against the selected
 * element, showing the element's current state machine state.
 */

import React from 'react';

export const STATE_EVENTS = [
  { event: 'pointerenter', label: 'Enter', hint: 'pointerenter → hover' },
  { event: 'pointerleave', label: 'Leave', hint: 'pointerleave → idle' },
  { event: 'pointerdown', label: 'Tap', hint: 'pointerdown → tap' },
  { event: 'scrollIntoView', label: 'In view', hint: 'scrollIntoView → visible' },
  { event: 'scrollout', label: 'Out of view', hint: 'scrollout → idle' },
];

/**
 * Props:
 *   element   {object|null} Selected scene element.
 *   state     {string|null} Current state for the selected element.
 *   onEvent   {(event: string) => void}
 *   onReset   {() => void}
 *   disabled  {boolean}
 */
export default function SceneStateMachinePanel({
  element = null,
  state = null,
  onEvent,
  onReset,
  disabled = false,
}) {
  const inactive = disabled || !element;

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
        <span>Element State</span>
        <span
          aria-live="polite"
          style={{
            color: inactive ? 'var(--text-disabled)' : 'var(--color-accent)',
            textTransform: 'none',
            letterSpacing: '0.04em',
          }}
        >
          {inactive ? 'no selection' : state || 'idle'}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
        {STATE_EVENTS.map(({ event, label, hint }) => (
          <button
            key={event}
            type="button"
            disabled={inactive}
            onClick={() => onEvent?.(event)}
            aria-label={`Fire ${event} on selected element`}
            title={hint}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minWidth: '44px',
              minHeight: '44px',
              padding: '0 10px',
              borderRadius: 'var(--radius-md, 8px)',
              border: '1px solid var(--color-border)',
              background: 'var(--glass-frost)',
              color: 'var(--text-secondary)',
              fontFamily: 'var(--font-ui)',
              fontSize: '10px',
              letterSpacing: '0.04em',
              cursor: inactive ? 'not-allowed' : 'pointer',
              opacity: inactive ? 0.45 : 1,
            }}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          disabled={inactive}
          onClick={() => onReset?.()}
          aria-label="Reset selected element state machine"
          title="Reset to idle"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: '44px',
            minHeight: '44px',
            padding: '0 10px',
            borderRadius: 'var(--radius-md, 8px)',
            border: '1px solid var(--color-border)',
            background: 'var(--glass-frost)',
            color: 'var(--text-secondary)',
            fontFamily: 'var(--font-ui)',
            fontSize: '10px',
            letterSpacing: '0.04em',
            cursor: inactive ? 'not-allowed' : 'pointer',
            opacity: inactive ? 0.45 : 1,
          }}
        >
          Reset
        </button>
      </div>

      <div
        style={{
          fontFamily: 'var(--font-ui)',
          fontSize: '9px',
          color: 'var(--text-disabled)',
          padding: '0 4px',
          lineHeight: 1.5,
        }}
      >
        {inactive ? 'Select an element to drive its state machine' : 'Events update the live preview'}
      </div>
    </div>
  );
}
