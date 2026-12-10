// src/ui/SceneExportMenu.jsx
import React, { useCallback } from 'react';
import { toast } from 'react-hot-toast';
import {
  toReactFramerMotion,
  toTailwindFramerMotion,
  toCursorPrompt,
  toLottie,
  toGsapBundle,
  toEmbedHtml,
  toSvgMarkup,
  toOptimizedSvg,
  minifySvgMarkup,
} from '../lib/scenes/sceneExport.js';

const EXPORT_FORMATS = [
  {
    id: 'react-framer-motion',
    label: 'React + Framer Motion',
    build: (scene) => toReactFramerMotion(scene),
  },
  {
    id: 'react-tailwind-framer-motion',
    label: 'React + Tailwind + Framer Motion',
    build: (scene) => toTailwindFramerMotion(scene),
  },
  {
    id: 'cursor-prompt',
    label: 'Cursor prompt',
    build: (scene) => toCursorPrompt(scene),
  },
  {
    id: 'lottie',
    label: 'Lottie JSON',
    build: (scene) => JSON.stringify(toLottie(scene), null, 2),
  },
  {
    id: 'gsap',
    label: 'GSAP bundle',
    build: (scene) => toGsapBundle(scene),
  },
  {
    id: 'embed-html',
    label: 'Embed HTML',
    build: (scene) => {
      const result = toEmbedHtml(scene);
      return typeof result === 'string' ? result : result.html;
    },
  },
  {
    id: 'svg',
    label: 'SVG markup',
    build: (scene) => toSvgMarkup(scene),
  },
  {
    id: 'svg-minified',
    label: 'SVG markup (minified)',
    build: (scene) => minifySvgMarkup(toSvgMarkup(scene)),
  },
  {
    id: 'svg-optimized',
    label: 'SVG markup (optimised)',
    build: (scene) => toOptimizedSvg(scene).markup,
    savings: (scene) => {
      const result = toOptimizedSvg(scene);
      return result.savings ? result.savings.savedPercent : 0;
    },
  },
];

const buttonStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px',
  width: '100%',
  minWidth: '44px',
  minHeight: '44px',
  padding: '0 12px',
  borderRadius: 'var(--radius-md, 8px)',
  border: '1px solid var(--color-border)',
  background: 'var(--glass-frost)',
  color: 'var(--text-primary)',
  fontFamily: 'var(--font-ui)',
  fontSize: '11px',
  textAlign: 'left',
  cursor: 'pointer',
};

export default function SceneExportMenu({ scene, onClose, onExported }) {
  const handleCopy = useCallback(
    async (format) => {
      try {
        const output = format.build(scene);
        const text = typeof output === 'string' ? output : JSON.stringify(output, null, 2);
        await navigator.clipboard.writeText(text);
        toast.success(format.label + ' copied');
        if (onExported) onExported(format.id);
      } catch {
        toast.error('Copy failed');
      }
    },
    [scene, onExported],
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export scene"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: '0',
        backgroundColor: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 'var(--z-toolbar, 100)',
        padding: '20px',
        paddingBottom: 'calc(20px + env(safe-area-inset-bottom))',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '420px',
          maxHeight: '85vh',
          overflowY: 'auto',
          padding: '24px',
          borderRadius: 'var(--radius-md, 8px)',
          background: 'var(--color-bg-raised)',
          border: '1px solid var(--color-border)',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close export menu"
          style={{
            position: 'absolute',
            top: '12px',
            right: '12px',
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
            fontSize: '16px',
          }}
        >
          ×
        </button>

        <h3
          style={{
            margin: '0 0 16px',
            fontFamily: 'var(--font-display)',
            fontSize: '18px',
            fontWeight: 700,
            color: 'var(--text-primary)',
          }}
        >
          Export Scene
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {EXPORT_FORMATS.map((format) => (
            <button
              key={format.id}
              type="button"
              onClick={() => handleCopy(format)}
              aria-label={'Copy ' + format.label}
              style={buttonStyle}
            >
              <span>{format.label}</span>
              <span
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: '10px',
                  color: 'var(--text-secondary)',
                  marginLeft: 'auto',
                }}
              >
                {format.savings && Number.isFinite(format.savings(scene))
                  ? '\u2212' + Math.abs(Math.round(format.savings(scene))) + '%'
                  : 'Copy'}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
