/**
 * LOOKING GLASS — GLASS SURFACE MOUNT
 *
 * One manager for every Liquid Glass surface in the app. It listens for the
 * `glass-surface-mount` event the UI already dispatches and hangs a marble
 * glass panel on each surface it names, so the sidebar, the bottom sheet,
 * the export dialog and the command palette all get the same material.
 *
 * The old WebGPU renderer used this same event; the only difference now is
 * what answers it — WebGL2 instead of WebGPU, which is the whole point:
 * Safari has no WebGPU, but it has WebGL2.
 */

/** Surfaces we know how to treat, by the id used in the mount event. */
const DEFAULTS = {
  sidebar:  { spec: 1.0,  rim: 0.85, dispersion: 1.0, bevel: 1.0 },
  toolbar:  { spec: 1.0,  rim: 0.85, dispersion: 1.0, bevel: 1.0 },
  sheet:    { spec: 0.85, rim: 0.70, dispersion: 0.9, bevel: 0.9 },
  dialog:   { spec: 0.9,  rim: 0.80, dispersion: 1.0, bevel: 1.0 },
  palette:  { spec: 0.9,  rim: 0.80, dispersion: 1.0, bevel: 1.0 },
  default:  { spec: 0.9,  rim: 0.80, dispersion: 1.0, bevel: 1.0 },
};

import { MarblePanel } from './marble-glass.js';

/** @type {Map<HTMLElement, { panel: MarblePanel }>} */
const mounted = new Map();

let started = false;

/**
 * @param {HTMLElement} element
 * @param {object} [opts]
 */
export function mountGlassSurface(element, opts = {}) {
  if (!element || mounted.has(element)) return mounted.get(element)?.panel || null;

  // The canvas is absolutely positioned inside the surface, so the surface
  // needs a positioning context of its own. `relative` is the safe default:
  // it doesn't move the element and doesn't disturb its children.
  const cs = getComputedStyle(element);
  if (cs.position === 'static') {
    element.style.position = 'relative';
  }
  // `isolation: isolate` gives the surface its own stacking context, so the
  // marble's negative z-index keeps it between the surface's background and
  // its content instead of escaping to an ancestor. Without it the canvas
  // falls behind the page and the glass looks flat.
  //
  // The surface is NOT forced to `overflow: hidden`: the shader already
  // masks the canvas to the rounded rect, and clipping the host would cut
  // off the sidebar's fly-out menu.
  if (cs.isolation === 'auto') {
    element.style.isolation = 'isolate';
  }

  const id = opts.id || element.dataset?.glassSurface || 'default';
  const preset = DEFAULTS[id] || DEFAULTS.default;
  const panel = new MarblePanel(element, {
    radius: opts.radius,
    spec: opts.spec ?? preset.spec,
    rim: opts.rim ?? preset.rim,
    dispersion: opts.dispersion ?? preset.dispersion,
    bevel: opts.bevel ?? preset.bevel,
  });
  if (!panel.supported) return null;
  mounted.set(element, { panel });
  return panel;
}

/** @param {HTMLElement} element */
export function unmountGlassSurface(element) {
  const entry = mounted.get(element);
  if (!entry) return;
  entry.panel.destroy();
  mounted.delete(element);
}

/**
 * Start listening. Called once from main.jsx.
 * @returns {boolean} whether the marble can run at all here
 */
export function startGlassSurfaces() {
  if (started) return true;
  started = true;

  // WebGL2 is the requirement: Safari has it, and it is what the marble is
  // written in. Without it the CSS backdrop-filter tier carries the look.
  let ok = false;
  try {
    const c = document.createElement('canvas');
    ok = !!c.getContext('webgl2');
    c.remove();
  } catch {
    ok = false;
  }
  if (!ok) {
    document.documentElement.dataset.glassTier = '2';
    return false;
  }

  const onMount = (e) => {
    const d = e.detail || {};
    const el = d.element || d.surfaceElement;
    if (!el || el.nodeType !== 1) return;
    mountGlassSurface(el, {
      id: d.id || d.surface || el.dataset?.glassSurface,
      radius: d.radius,
      spec: d.uniforms?.specularIntensity != null ? d.uniforms.specularIntensity * 3 : undefined,
      rim: d.uniforms?.edgeHighlight,
      dispersion: d.uniforms?.dispersion,
    });
  };
  const onUnmount = (e) => {
    const el = e.detail?.element;
    if (el) unmountGlassSurface(el);
  };

  window.addEventListener('glass-surface-mount', onMount);
  window.addEventListener('glass-surface-unmount', onUnmount);

  // Anything already on the page when we start.
  const SELECTOR = '.glass-surface, .glass-command-palette, [data-glass-surface]';
  const sweep = () => {
    for (const el of document.querySelectorAll(SELECTOR)) {
      if (!mounted.has(el)) {
        const panel = mountGlassSurface(el, { id: el.dataset?.glassSurface });
        if (panel && typeof console !== 'undefined') {
          console.info('[Looking Glass] Marble on', el.dataset?.glassSurface || el.className);
        }
      }
    }
    // Forget surfaces that have gone away.
    for (const el of [...mounted.keys()]) {
      if (!el.isConnected) unmountGlassSurface(el);
    }
  };
  sweep();

  // A handle for tests and for anything that wants to ask the marble what
  // it is drawing right now.
  if (typeof window !== 'undefined') {
    window.__lgGlass = {
      surfaces: glassSurfaces,
      map: mounted,
      probe: () => {
        const out = [];
        for (const el of mounted.keys()) {
          const panel = mounted.get(el)?.panel;
          out.push({ el, probe: panel?.probe?.() ?? null });
        }
        return out;
      },
    };
  }

  // Dialogs, sheets and the command palette come and go. Watch for them so
  // every one of them gets the marble the moment it appears.
  const mo = new MutationObserver(sweep);
  mo.observe(document.body, { childList: true, subtree: true });
  document.addEventListener('theme-change', sweep);

  return true;
}

/**
 * A handle on every mounted surface, for tests and for anything that wants
 * to ask the marble what it is currently drawing.
 */
export function glassSurfaces() {
  return [...mounted.keys()];
}

/** Test hook: forget every mounted surface. */
export function __resetGlassSurfaces() {
  for (const el of [...mounted.keys()]) unmountGlassSurface(el);
  started = false;
}
