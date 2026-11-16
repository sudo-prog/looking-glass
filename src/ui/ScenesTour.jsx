// LOOKING GLASS — Scenes Tour
// Dismissible, step-by-step first-run tour for the Scenes workspace.
// Colours and fonts are expressed through design tokens only.
import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const TOUR_STEPS = [
  {
    title: 'Your wellness scene canvas',
    body: 'Scenes is an SVG-first editor on an infinite stage. Drag elements in from the library and arrange '
      + 'them at any size — everything stays vector-crisp at every zoom level.',
  },
  {
    title: 'Element library',
    body: 'Orbs, leaves, waves, mandalas and more. Click any element to insert it at the centre of the stage, '
      + 'then select it on the canvas to edit its colour and shape.',
  },
  {
    title: 'Animation presets',
    body: 'One-click wellness motion: Gentle Float, Gradient Breathe and friends. Pick a preset with an element '
      + 'selected and the preview animates it live.',
  },
  {
    title: 'Keyframe timeline',
    body: 'Scrub the playhead to preview any moment, and add keyframes to refine timing. Drag the playhead to '
      + 'pause and inspect a single frame.',
  },
  {
    title: 'Gallery, Share and Export',
    body: 'Publish a scene, remix community scenes from the gallery, copy it out as a React + Framer Motion '
      + 'component, or share it with a link.',
  },
];

const backdropStyle = {
  position: 'fixed',
  inset: '0',
  zIndex: 9999,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'rgba(0,0,0,0.6)',
  backdropFilter: 'blur(4px)',
};

const cardStyle = {
  maxWidth: '420px',
  width: '90%',
  borderRadius: '16px',
  padding: '24px',
  background: 'var(--color-surface)',
  border: '1px solid var(--color-border)',
  boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
  fontFamily: 'var(--font-ui)',
  color: 'var(--text-primary)',
};

const buttonBase = {
  minHeight: '44px',
  minWidth: '44px',
  padding: '0 16px',
  borderRadius: 'var(--radius-md, 8px)',
  fontFamily: 'var(--font-ui)',
  fontSize: '13px',
  cursor: 'pointer',
};

export default function ScenesTour({ onDismiss }) {
  const [stepIndex, setStepIndex] = useState(0);
  const isLastStep = stepIndex === TOUR_STEPS.length - 1;
  const step = TOUR_STEPS[stepIndex];
  const titleId = `scenes-tour-title-${stepIndex}`;

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onDismiss?.();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onDismiss]);

  const handleBack = () => setStepIndex((i) => Math.max(0, i - 1));
  const handleNext = () => {
    if (isLastStep) {
      onDismiss?.();
      return;
    }
    setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
  };

  return (
    <AnimatePresence>
      <motion.div
        key="scenes-tour-scrim"
        style={backdropStyle}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          style={cardStyle}
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.94 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)', letterSpacing: '0.04em' }}>
              {`Step ${stepIndex + 1} of ${TOUR_STEPS.length}`}
            </span>
            <div style={{ display: 'flex', gap: '6px' }} aria-hidden="true">
              {TOUR_STEPS.map((s, i) => (
                <span
                  key={s.title}
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: i === stepIndex ? 'var(--color-accent)' : 'var(--text-disabled)',
                  }}
                />
              ))}
            </div>
          </div>

          <h2
            id={titleId}
            style={{
              margin: '16px 0 10px',
              fontFamily: 'var(--font-ui)',
              fontSize: '18px',
              fontWeight: 600,
              color: 'var(--text-primary)',
            }}
          >
            {step.title}
          </h2>
          <p style={{ margin: '0 0 24px', fontSize: '13px', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
            {step.body}
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Skip scenes tour"
              style={{
                ...buttonBase,
                border: 'none',
                background: 'transparent',
                color: 'var(--text-disabled)',
                marginRight: 'auto',
              }}
            >
              Skip
            </button>
            <button
              type="button"
              onClick={handleBack}
              disabled={stepIndex === 0}
              aria-label="Previous tour step"
              style={{
                ...buttonBase,
                border: '1px solid var(--color-border)',
                background: 'transparent',
                color: stepIndex === 0 ? 'var(--text-disabled)' : 'var(--text-secondary)',
                cursor: stepIndex === 0 ? 'not-allowed' : 'pointer',
              }}
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label={isLastStep ? 'Finish scenes tour' : 'Next tour step'}
              style={{
                ...buttonBase,
                border: '1px solid var(--color-accent)',
                background: 'var(--color-accent)',
                color: 'var(--color-surface)',
                fontWeight: 600,
              }}
            >
              {isLastStep ? 'Finish' : 'Next'}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}