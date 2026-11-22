/**
 * Tests for the theme mode registry in src/utils/themeConfig.js.
 */

import { describe, it, expect } from 'vitest';
import { THEME_MODES, isRegisteredThemeMode } from '../../src/utils/themeConfig.js';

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
