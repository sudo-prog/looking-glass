// LOOKING GLASS — Demo Canvas Tooltip Tour
// Tooltip tour for the pre-populated demo canvas.
import React from 'react';

/**
 * Props:
 *   { items: Array<{ targetRef, label, body }>, open, onClose, onComplete }
 * - items: array of tour steps, each with a targetRef (React ref), label (string), body (string)
 * - open: boolean, whether the tour is open
 * - onClose: function to call when the tour is dismissed (skip or finish)
 * - onComplete: function to call when the tour finishes all steps
 */
export function DemoCanvasTour({ items, open, onClose, onComplete }) {
  if (!open) return null;

  const [stepIndex, setStepIndex] = React.useState(0);
  const totalSteps = items.length;

  const handlePrev = () => {
    setStepIndex((i) => Math.max(i - 1, 0));
  };
  const handleNext = () => {
    if (stepIndex < totalSteps - 1) {
      setStepIndex((i) => i + 1);
    } else {
      // Last step: finish tour
      onComplete();
      onClose();
    }
  };
  const handleSkip = () => {
    onClose();
  };

  const current = items[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === totalSteps - 1;

  // Calculate position of the target element
  const getPosition = () => {
    if (!current.targetRef?.current) return { left: 0, top: 0, width: 0, height: 0 };
    const rect = current.targetRef.current.getBoundingClientRect();
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  };
  const { left, top, width, height } = getPosition();

  // Tooltip positioning: prefer right, then left, then bottom, then top
  const getTooltipPosition = () => {
    const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 800;
    const tooltipWidth = 280;
    const tooltipHeight = 120; // approximate

    // Try right
    if (left + width + 24 + tooltipWidth <= viewportWidth) {
      return { left: left + width + 24, top: top + height / 2 - tooltipHeight / 2 };
    }
    // Try left
    if (left - 24 - tooltipWidth >= 0) {
      return { left: left - 24 - tooltipWidth, top: top + height / 2 - tooltipHeight / 2 };
    }
    // Try bottom
    if (top + height + 24 + tooltipHeight <= viewportHeight) {
      return { left: left + width / 2 - tooltipWidth / 2, top: top + height + 24 };
    }
    // Try top
    if (top - 24 - tooltipHeight >= 0) {
      return { left: left + width / 2 - tooltipWidth / 2, top: top - 24 - tooltipHeight };
    }
    // Fallback: center
    return { left: Math.max(24, (viewportWidth - tooltipWidth) / 2), top: Math.max(24, (viewportHeight - tooltipHeight) / 2) };
  };
  const { left: tooltipLeft, top: tooltipTop } = getTooltipPosition();

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999, pointerEvents: 'none'
    }}>
      <div style={{
        position: 'fixed',
        left: tooltipLeft,
        top: tooltipTop,
        background: 'var(--color-surface, #1a1a2e)',
        border: '1px solid var(--color-border, rgba(255,255,255,0.1))',
        borderRadius: '16px',
        padding: '24px',
        width: '280px',
        boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
        fontFamily: 'var(--font-ui, "Space Grotesk", system-ui, sans-serif)',
        zIndex: 10000
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2 style={{ margin: '0', fontSize: '20px', fontWeight: 600, color: '#fff' }}>
            {current.label}
          </h2>
          <div style={{ display: 'flex', gap: '8px' }}>
            {!isFirst && (
              <button
                onClick={handlePrev}
                style={{
                  background: 'transparent',
                  border: '1px solid rgba(255,255,255,0.3)',
                  color: '#fff',
                  borderRadius: '8px',
                  padding: '4px 10px',
                  fontSize: '14px',
                  cursor: 'pointer'
                }}
              >
                ‹ Prev
              </button>
            )}
            <button
              onClick={handleSkip}
              style={{
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.3)',
                color: '#fff',
                borderRadius: '8px',
                padding: '4px 10px',
                fontSize: '14px',
                cursor: 'pointer'
              }}
            >
              Skip tour
            </button>
          </div>
        </div>
        <p style={{ margin: '0 0 24px', color: 'rgba(255,255,255,0.7)', lineHeight: 1.6, fontSize: '14px' }}>
          {current.body}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            onClick={handleNext}
            style={{
              background: isLast ? 'var(--color-accent, #ffffff)' : 'rgba(255,255,255,0.1)',
              border: 'none',
              color: isLast ? '#000' : '#fff',
              borderRadius: '8px',
              padding: '8px 16px',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            {isLast ? 'Got it' : 'Next ›'}
          </button>
        </div>
      </div>
      {/* Target highlight */}
      <div style={{
        position: 'fixed',
        left: left - 2,
        top: top - 2,
        width: width + 4,
        height: height + 4,
        border: '2px solid var(--color-accent, #ffffff)',
        borderRadius: '8px',
        pointerEvents: 'none',
        zIndex: 10001
      }}/>
    </div>
  );
}