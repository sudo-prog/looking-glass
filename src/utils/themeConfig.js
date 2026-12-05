/**
 * LOOKING GLASS — Theme Configuration
 * Persists and applies ALL visual theme settings:
 * colors, glass properties, background image, fonts, layout.
 */
const STORAGE_KEY = 'lg-theme-config';

/**
 * Registered theme modes. `sepia` is the wellness / soft-warm mode.
 * The matching CSS token block lives in src/styles/tokens.css.
 */
export const THEME_MODES = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'sepia', label: 'Wellness Sepia' },
];

/**
 * @param {string} mode
 * @returns {boolean} true when the mode is registered.
 */
export function isRegisteredThemeMode(mode) {
  return THEME_MODES.some((entry) => entry.id === mode);
}

export const LEGACY_ACCENT_DEFAULT = '#D71921';

export const THEME_DEFAULTS = {
  // Glass appearance
  glassOpacity: 0.60,
  glassThickness: 3,
  glassBlur: 32,
  glassColor: '',           // custom glass background color (hex)
  bgColor: '',              // custom page background (hex)

  // Colors
  accentColor: '',          // '' = follow the active theme's --color-accent token
  textPrimary: '#F5F5F5',
  textSecondary: '#999999',

  // Background image
  bgImage: '',              // data URL or upload base64
  bgImageMode: 'cover',     // 'cover' | 'center' | 'tile' | 'stretch'
  bgImageOpacity: 1.0,
  bgOverlay1: '',           // first overlay color hex
  bgOverlay1Opacity: 0.0,
  bgOverlay2: '',           // second overlay color hex
  bgOverlay2Opacity: 0.0,

  // Typography
  fontFamily: '',
  fontImport: '',           // Google Fonts @import URL or custom CSS
  fontSize: 15,             // base font size in px
  fontDropShadow: false,
  fontShadowColor: 'rgba(0,0,0,0.30)',
  fontShadowOffsetX: 1,
  fontShadowOffsetY: 1,
  fontShadowBlur: 2,
  fontStroke: false,
  fontStrokeColor: 'rgba(0,0,0,0.20)',
  fontStrokeWidth: 1,

  // Canvas texture
  canvasTexture: 'dot-grid',  // 'none' | 'dot-grid' | 'linen' | 'graph-paper'
  menuIconOrder: [
      'canvas', 'search', 'library', 'spaces', 'tags', 'ratings', 'saved', 'scenes', 'settings',
    ],
    removedIcons: [],
    allIconIds: [
      'canvas', 'search', 'library', 'spaces', 'tags', 'saved', 'scenes',
      'starred', 'archive', 'home', 'export', 'note', 'bookmark', 'url', 'settings', 'plugins', 'sync',
    ],
  };

/**
 * Migrate a stored legacy accent default to "no custom accent".
 * Pre-fix installs stored '#D71921' as the default accent for every user, which
 * fails WCAG AA on dark/light surfaces. Treat it as "follow the theme" ('').
 * Any other custom accent is preserved untouched.
 * @param {object} config
 * @returns {object} the config with a migrated accentColor when needed
 */
export function migrateLegacyAccent(config) {
  if (!config || typeof config !== 'object') return config;
  const accent = (config.accentColor || '').trim();
  if (accent.toLowerCase() === LEGACY_ACCENT_DEFAULT.toLowerCase()) {
    return { ...config, accentColor: '' };
  }
  return config;
}

export function loadThemeConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...THEME_DEFAULTS };
    const parsed = JSON.parse(raw);
    const merged = { ...THEME_DEFAULTS, ...parsed };
    const migrated = migrateLegacyAccent(merged);
    if (migrated !== merged) saveThemeConfig(migrated);
    return migrated;
  } catch {
    return { ...THEME_DEFAULTS };
  }
}

export function saveThemeConfig(config) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

/**
 * Apply ALL theme settings as CSS custom properties and inline styles.
 * Called on settings save AND on page load.
 */
export function applyThemeConfig(config) {
  const root = document.documentElement;
  const t = { ...THEME_DEFAULTS, ...config };

  // ── Glass ──────────────────────────────────────────
  const bgHex = t.glassColor || (isDarkMode(root) ? '#0A0A0A' : '#F0ECE5');
  root.style.setProperty('--glass-frost', hexToRgba(bgHex, t.glassOpacity));
  root.style.setProperty('--glass-blur-xl', `${t.glassBlur}px`);
  const thicknessMap = { 1: 12, 2: 18, 3: 24, 4: 32, 5: 42 };
  root.style.setProperty('--glass-menu-radius', `${thicknessMap[t.glassThickness] || 24}px`);

  // ── Colors ──────────────────────────────────────────
  const accent = (t.accentColor || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(accent)) {
    root.style.setProperty('--color-accent', accent);
  } else {
    root.style.removeProperty('--color-accent');
  }
  root.style.setProperty('--text-primary', t.textPrimary);
  root.style.setProperty('--text-secondary', t.textSecondary);

  // ── Body background ──────────────────────────────────
  if (t.bgColor) {
    root.style.setProperty('--color-bg', t.bgColor);
    root.style.setProperty('--canvas-bg', t.bgColor);
  }

  // ── Background image ─────────────────────────────────
  // Use DOM elements instead of pseudo-elements (pseudo-elements
  // are overridden by other CSS rules on body)
  if (t.bgImage) {
    const sizing = t.bgImageMode === 'cover' ? 'cover' :
      t.bgImageMode === 'tile' ? 'auto' :
      t.bgImageMode === 'stretch' ? '100% 100%' : 'auto';
    const repeat = t.bgImageMode === 'tile' ? 'repeat' : 'no-repeat';
    const pos = 'center center';

    // Make body and canvas transparent so bg image shows through
    const bgTransStyle = getOrCreateStyleEl('lg-theme-bg-transparency');
    bgTransStyle.textContent = `
      body { background: transparent !important; }
      .canvas-viewport { background-color: transparent !important; }
    `;

    const bgEl = ensureOverlayEl('lg-theme-bg-image');
    Object.assign(bgEl.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '-2',
      backgroundImage: `url("${t.bgImage}")`,
      backgroundSize: sizing,
      backgroundRepeat: repeat,
      backgroundPosition: pos,
      opacity: String(t.bgImageOpacity),
      pointerEvents: 'none',
    });

    // Overlay 1
    const overlay1 = t.bgOverlay1 && t.bgOverlay1Opacity > 0;
    const overlay1El = ensureOverlayEl('lg-theme-overlay1');
    if (overlay1) {
      Object.assign(overlay1El.style, {
        position: 'fixed',
        inset: '0',
        zIndex: '-1',
        background: hexToRgba(t.bgOverlay1, t.bgOverlay1Opacity),
        pointerEvents: 'none',
      });
    } else {
      overlay1El.style.cssText = '';
    }

    // Overlay 2 (stacked on top of overlay 1)
    if (t.bgOverlay2 && t.bgOverlay2Opacity > 0) {
      const overlay2El = ensureOverlayEl('lg-theme-overlay2');
      Object.assign(overlay2El.style, {
        position: 'fixed',
        inset: '0',
        zIndex: '-1',
        background: hexToRgba(t.bgOverlay2, t.bgOverlay2Opacity),
        pointerEvents: 'none',
      });
    } else {
      removeOverlayEl('lg-theme-overlay2');
    }
  } else {
    removeOverlayEl('lg-theme-bg-image');
    removeOverlayEl('lg-theme-overlay1');
    removeOverlayEl('lg-theme-overlay2');
    // Restore opaque body/canvas backgrounds
    const bgTransStyle = getOrCreateStyleEl('lg-theme-bg-transparency');
    bgTransStyle.textContent = '';
  }

  // ── Canvas texture ────────────────────────────────────
  const textureStyleEl = getOrCreateStyleEl('lg-theme-canvas-texture');
  const texture = t.canvasTexture || 'dot-grid';
  const darkMode = isDarkMode(root);
  if (texture === 'none' || !texture) {
    textureStyleEl.textContent = '';
  } else if (texture === 'dot-grid') {
    const dotColor = darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    textureStyleEl.textContent = `.canvas-viewport { background-image: radial-gradient(circle, ${dotColor} 1px, transparent 1px); background-size: 20px 20px; }`;
  } else if (texture === 'linen') {
    const lineColor = darkMode ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)';
    textureStyleEl.textContent = `.canvas-viewport { background-image: repeating-linear-gradient(0deg, transparent, transparent 19px, ${lineColor} 19px, ${lineColor} 20px), repeating-linear-gradient(90deg, transparent, transparent 19px, ${lineColor} 19px, ${lineColor} 20px); }`;
  } else if (texture === 'graph-paper') {
    const majorColor = darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    const minorColor = darkMode ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)';
    textureStyleEl.textContent = `.canvas-viewport { background-image: linear-gradient(${minorColor} 1px, transparent 1px), linear-gradient(90deg, ${minorColor} 1px, transparent 1px), linear-gradient(${majorColor} 1px, transparent 1px), linear-gradient(90deg, ${majorColor} 1px, transparent 1px); background-size: 20px 20px, 20px 20px, 100px 100px, 100px 100px; }`;
  }

  // ── Typography ───────────────────────────────────────
  // Font import
  const fontImportEl = getOrCreateStyleEl('lg-theme-font-import');
  if (t.fontImport) {
    fontImportEl.textContent = t.fontImport;
  } else {
    fontImportEl.textContent = '';
  }

  // Font family
  if (t.fontFamily) {
    root.style.setProperty('--font-body', t.fontFamily);
    root.style.setProperty('--font-ui', `'Space Mono', 'Courier New', monospace`);
  }

  // Base font size
  root.style.setProperty('font-size', `${t.fontSize}px`);

  // Text shadow / stroke
  const typeStyleEl = getOrCreateStyleEl('lg-theme-type');
  let typeCSS = '';
  if (t.fontDropShadow) {
    typeCSS += `
      body, p, h1, h2, h3, h4, h5, h6, span, a, li, button, input, textarea, select, label {
        text-shadow: ${t.fontShadowOffsetX}px ${t.fontShadowOffsetY}px ${t.fontShadowBlur}px ${t.fontShadowColor};
      }`;
  }
  if (t.fontStroke) {
    typeCSS += `
      body, p, h1, h2, h3, h4, h5, h6, span, a, li, button, input, textarea, select, label {
        -webkit-text-stroke: ${t.fontStrokeWidth}px ${t.fontStrokeColor};
        text-stroke: ${t.fontStrokeWidth}px ${t.fontStrokeColor};
      }`;
  }
  typeStyleEl.textContent = typeCSS;
}

// ── Helpers ─────────────────────────────────────

function isDarkMode(root) {
  return root.getAttribute('data-theme') !== 'light';
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getOrCreateStyleEl(id) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('style');
    el.id = id;
    document.head.appendChild(el);
  }
  return el;
}

function ensureOverlayEl(id) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    document.body.appendChild(el);
  }
  return el;
}

function removeOverlayEl(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
}

export function getThicknessRadius(thickness) {
  const map = { 1: 12, 2: 18, 3: 24, 4: 32, 5: 42 };
  return map[thickness] || 24;
}