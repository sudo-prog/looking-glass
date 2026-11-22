/**
 * LOOKING GLASS — Scene metrics panel
 *
 * Shows the deterministic complexity score and 30fps render-cost estimate for
 * the current scene. The meter is a plain CSS bar (no canvas, no chart library)
 * and every row keeps a >=44px target height for mobile.
 */

import React, { useMemo } from 'react';
import { measureSceneComplexity, estimateSceneCost } from '../lib/scenes/sceneMetrics.js';

const LABEL_COLOR = {
  light: 'var(--color-success)',
  moderate: 'var(--color-warning)',
  heavy: 'var(--color-accent)',
};

/**
 * Props:
 *   scene {object} Current scene.
 */
export default function SceneMetricsPanel({ scene }) {
  const metrics = useMemo(() => measureSceneComplexity(scene), [scene]);
  const cost = useMemo(() => estimateSceneCost(scene), [scene]);
  const barPct = Math.min(100, Math.round((metrics.complexityScore / 60) * 100));

  const rows = [
    ['Elements', metrics.elementCount],
    ['Paths', metrics.pathCount],
    ['Text', metrics.textCount],
    ['Animated', metrics.animatedCount],
    ['Keyframes', metrics.keyframeCount],
  ];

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
        <span>Complexity</span>
        <span style={{ color: LABEL_COLOR[metrics.label], textTransform: 'none', letterSpacing: '0.04em' }}>
          {metrics.label} · {metrics.complexityScore}
        </span>
      </div>

      <div
        role="meter"
        aria-label="Scene complexity score"
        aria-valuemin={0}
        aria-valuemax={60}
        aria-valuenow={Math.min(60, metrics.complexityScore)}
        style={{
          height: '10px',
          borderRadius: 'var(--radius-pill, 9999px)',
          background: 'var(--color-bg-overlay)',
          border: '1px solid var(--color-border)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${barPct}%`,
            background: LABEL_COLOR[metrics.label],
            borderRadius: 'var(--radius-pill, 9999px)',
          }}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {rows.map(([label, value]) => (
          <div
            key={label}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              minHeight: '44px',
              padding: '0 4px',
              borderBottom: '1px solid var(--color-border)',
              fontFamily: 'var(--font-ui)',
              fontSize: '11px',
              color: 'var(--text-secondary)',
            }}
          >
            <span>{label}</span>
            <span style={{ color: 'var(--text-primary)' }}>{value}</span>
          </div>
        ))}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          minHeight: '44px',
          padding: '0 4px',
          fontFamily: 'var(--font-ui)',
          fontSize: '9px',
          color: 'var(--text-disabled)',
        }}
      >
        <span>Render cost</span>
        <span>{cost.frames} frames @ {cost.fps}fps</span>
      </div>
    </div>
  );
}
