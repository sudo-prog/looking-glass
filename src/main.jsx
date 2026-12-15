/**
 * LOOKING GLASS — React Main Entry Point
 * V0.5: React 18 + SQLite + Rich Text + Glass + Mobile
 * Cache bust: 2026-06-08-fix-import-order
 */

import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './components/App.jsx';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { initErrorTelemetry } from './utils/errorTelemetry.js';
import './styles/tokens.css';
import './styles/reset.css';
import './styles/canvas.css';
import './styles/tiptap.css';
import './styles/stack-folder.css';
import './styles/fichario.css';
import './styles/glass-fallback.css';
import './styles/marble-glass.css';
import './styles/ui-chrome.css';
import './styles/responsive.css';
import './styles/a11y.css';
import './components/mobile/BottomSheet.css';

/*
 * Glass tiers.
 *   1 — the marble: WebGL2 ray-traced glass (the live renderer)
 *   2 — CSS backdrop-filter (Safari, Firefox)
 *   3 — flat
 *
 * Tier 1 used to mean WebGPU, which Safari does not ship. The marble is
 * written in WebGL2, so the same tier now means the same look on every
 * browser: Safari gets the ray-traced glass too.
 */
function detectGlassTier() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 3;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    c.remove();
    if (gl) return 1;
  } catch (_) {}
  if (CSS.supports('backdrop-filter', 'blur(1px)') ||
      CSS.supports('-webkit-backdrop-filter', 'blur(1px)')) return 2;
  return 3;
}
{
  const tier = detectGlassTier();
  document.documentElement.dataset.glassTier = String(tier);
  console.info('[Looking Glass] Glass tier: ' + tier);
}

// Hang the marble on every glass surface in the app. Imported statically
// rather than dynamically: a dynamic import here puts the glass code in its
// own chunk, and that chunk imports back into the main one — the cycle
// leaves the module's bindings uninitialised when the glass starts.
import { startGlassSurfaces } from './lib/glass/glass-mount.js';

// Register service worker for PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' })
      .catch(err => console.warn('[SW] registration failed', err));
  });
}

// Install global client-side error telemetry (window.onerror +
// window.onunhandledrejection → /api/log). Best-effort, fire-and-forget.
initErrorTelemetry();

// The marble needs the surfaces that are already on the page, so it starts
// once the app has mounted.
queueMicrotask(() => {
  try {
    startGlassSurfaces();
  } catch (err) {
    console.warn('[Looking Glass] Marble glass unavailable:', err);
  }
});

const container = document.getElementById('app');
// Mobile-safe root container (MOBILE-UI-STANDARD)
container.style.height = '100vh';
container.style.height = '100dvh';
container.style.width = '100%';
container.style.maxWidth = '100%';
container.style.overflowX = 'hidden';
container.style.paddingTop = 'env(safe-area-inset-top, 0px)';
container.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)';
container.style.paddingLeft = 'env(safe-area-inset-left, 0px)';
container.style.paddingRight = 'env(safe-area-inset-right, 0px)';
container.style.boxSizing = 'border-box';
const root = createRoot(container);
root.render(
  <ErrorBoundary name="root">
    <App />
  </ErrorBoundary>
);