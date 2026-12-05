/**
 * Tests for the theme mode registry in src/utils/themeConfig.js.
 */

import { describe, it, expect, vi } from 'vitest';

import { THEME_MODES, isRegisteredThemeMode, THEME_DEFAULTS, applyThemeConfig, loadThemeConfig } from '../../src/utils/themeConfig.js';

// stub the bare localStorage global for storage-backed code paths
// each test starts with a clean in-memory store
beforeEach(() => {
  vi.stubGlobal('localStorage', {
    _store: {},
    getItem(k) { return Object.prototype.hasOwnProperty.call(this._store, k) ? this._store[k] : null; },
    setItem(k, v) { this._store[k] = String(v); },
    removeItem(k) { delete this._store[k]; },
    clear() { this._store = {}; },
    get length() { return Object.keys(this._store).length; },
    key(i) { return Object.keys(this._store)[i] ?? null; },
  });
});

describe('themeConfig theme modes', () => {
  it('registers dark, light and the wellness sepia mode', () => {
    const ids = THEME_MODES.map((mode) => mode.id);
    expect(ids).toContain('dark');
    expect(ids).toContain('light');
    expect(ids).toContain('sepia');
  });

  it('reports sepia as registered and unknown modes as not registered', () => {
    expect(isRegisteredThemeMode('sepia')).toBe(true);
    expect(isRegisteredThemeMode('neon')).toBe(false);
  });
});

describe('themeConfig accent token', () => {
  it('THEME_DEFAULTS.accentColor is empty string', () => {
    expect(THEME_DEFAULTS.accentColor).toBe('');
  });

  it('applyThemeConfig({ accentColor: "" }) removes the inline --color-accent', () => {
    applyThemeConfig({ accentColor: '' });
    const computed = document.documentElement.style.getPropertyValue('--color-accent');
    expect(computed).toBe('');
  });

  it('applyThemeConfig({ accentColor: "#F04A52" }) sets the inline value', () => {
    applyThemeConfig({ accentColor: '#F04A52' });
    const computed = document.documentElement.style.getPropertyValue('--color-accent');
    expect(computed).toBe('#F04A52');
  });

  it('loadThemeConfig migrates stored "#D71921" to ""', () => {
    localStorage.setItem('lg-theme-config', JSON.stringify({ accentColor: '#D71921' }));
    const result = loadThemeConfig();
    expect(result.accentColor).toBe('');
  });

  it('a stored custom accent such as "#123456" is preserved (not migrated)', () => {
    localStorage.setItem('lg-theme-config', JSON.stringify({ accentColor: '#123456' }));
    const result = loadThemeConfig();
    expect(result.accentColor).toBe('#123456');
  });
});
