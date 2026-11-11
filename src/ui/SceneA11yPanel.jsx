import React, { useMemo } from 'react';
import { X } from '@phosphor-icons/react';
import { toast } from 'react-hot-toast';
import { auditScene, describeAudit } from '../a11y/sceneAudit.js';

export default function SceneA11yPanel({ scene, onClose }) {
  const result = useMemo(() => auditScene(scene), [scene]);

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(describeAudit(scene));
      toast.success('Accessibility report copied');
    } catch {
      toast.error('Could not copy report');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Scene accessibility audit"
      style={{
        position: 'fixed',
        inset: '0',
        zIndex: 'var(--z-modal, 900)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0,0,0,0.5)',
        fontFamily: 'var(--font-ui)',
      }}
    >
      <div
        style={{
          width: '520px',
          maxWidth: '92vw',
          maxHeight: '80vh',
          overflowY: 'auto',
          background: 'var(--color-bg-raised)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-lg, 12px)',
          padding: '20px',
          fontFamily: 'var(--font-ui)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px',
          }}
        >
          <h2 style={{ margin: 0, fontFamily: 'var(--font-ui)' }}>{'Accessibility audit'}</h2>
          <span style={{ fontFamily: 'var(--font-ui)', color: 'var(--text-secondary)' }}>{`Score: ${result.score}/100`}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close accessibility audit"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '44px',
              height: '44px',
              minWidth: '44px',
              minHeight: '44px',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md, 8px)',
              background: 'var(--glass-frost)',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              fontFamily: 'var(--font-ui)',
            }}
          >
            <X size={18} weight="regular" />
          </button>
        </div>

        <div style={{ marginBottom: '12px', fontFamily: 'var(--font-ui)', color: 'var(--text-secondary)' }}>
          {result.summary} — {result.issues.length} issue{result.issues.length !== 1 ? 's' : ''}
        </div>

        {result.issues.length === 0 ? (
          <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-secondary)', fontFamily: 'var(--font-ui)' }}>{'No issues found.'}</div>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontFamily: 'var(--font-ui)' }}>
            {result.issues.map((issue, i) => (
                  <li key={issue.code + ':' + (issue.elementId || '') + ':' + i} style={{ marginBottom: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span
                    style={{
                      padding: '2px 6px',
                      borderRadius: 'var(--radius-sm, 4px)',
                      fontSize: '10px',
                      fontWeight: '600',
                      textTransform: 'uppercase',
                      backgroundColor:
                        issue.severity === 'error' ? 'var(--color-danger, #D71921)' :
                        issue.severity === 'warn' ? 'var(--color-warning, #B26A00)' :
                        'var(--text-secondary)',
                      color: 'white',
                    }}
                  >
                    {issue.severity.toUpperCase()}
                  </span>
                  <span style={{ fontSize: '12px', color: 'var(--text-primary)' }}>{issue.code}</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{issue.message}</span>
                  {issue.elementId && (
                    <span style={{ fontSize: '11px', color: 'var(--text-disabled)' }}>{` (${issue.elementId})`}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        <button
          type="button"
          onClick={copyReport}
          aria-label="Copy accessibility report"
          style={{
            marginTop: '16px',
            minHeight: '44px',
            padding: '0 16px',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md, 8px)',
            background: 'var(--glass-frost)',
            color: 'var(--text-secondary)',
            fontFamily: 'var(--font-ui)',
            fontSize: '12px',
            cursor: 'pointer',
          }}
        >
          {'Copy report'}
        </button>

        <div style={{ marginTop: '12px', fontSize: '11px', color: 'var(--text-disabled)', fontFamily: 'var(--font-ui)' }}>{'Animated scenes should respect prefers-reduced-motion.'}</div>
      </div>
    </div>
  );
}