/**
 * Tests for the theme mode registry in src/utils/themeConfig.js.
 */

import { describe, it, expect, vi } from 'vitest';

// Mock localStorage since vitest doesn't expose it by default.
// Capture the real jsdom storage before shadowing it so the mock is a
// faithful passthrough (no recursion, no double-encoding).
const realStorage = window.localStorage;
const localStorageMock = {
  getItem: (key) => realStorage.getItem(key),
  setItem: (key, value) => realStorage.setItem(key, value),
  removeItem: (key) => realStorage.removeItem(key),
  clear: () => realStorage.clear(),
};

Object.defineProperty(window, 'localStorage', { value: localStorageMock });

import { THEME_MODES, isRegisteredThemeMode, THEME_DEFAULTS, applyThemeConfig, loadThemeConfig } from '../../src/utils/themeConfig.js';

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
