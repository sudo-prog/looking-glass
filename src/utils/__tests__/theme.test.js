import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getInitialTheme, applyTheme, toggleTheme, isDark } from '../theme.js';

// vitest's jsdom global proxy does not expose the bare `localStorage`
// global (window.localStorage exists, the bare binding does not), so
// stub it before theme.js is evaluated — same pattern useStore.test.js
// uses. The stub is a fresh in-memory store per test file.
const makeLocalStorageStub = () => ({
  _store: {},
  getItem(k) { return Object.prototype.hasOwnProperty.call(this._store, k) ? this._store[k] : null; },
  setItem(k, v) { this._store[k] = String(v); },
  removeItem(k) { delete this._store[k]; },
  clear() { this._store = {}; },
});

/**
 * The theme utility. document.documentElement is the real jsdom one;
 * localStorage is stubbed above (see note at the top of this file).
 */
describe('theme', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', makeLocalStorageStub());
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('toggleTheme with no argument flips the current theme', () => {
    applyTheme('dark');
    toggleTheme();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    toggleTheme();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('toggleTheme with a theme SETS that theme', () => {
    // The bug this guards: toggleTheme used to flip whatever it was given,
    // so asking for 'dark' while already light left you light.
    applyTheme('light');
    toggleTheme('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    applyTheme('dark');
    toggleTheme('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('applyTheme persists and announces the change', () => {
    let heard = null;
    const onChange = (e) => { heard = e.detail?.theme; };
    window.addEventListener('theme-change', onChange);
    applyTheme('light');
    expect(localStorage.getItem('lg-theme')).toBe('light');
    expect(heard).toBe('light');
    window.removeEventListener('theme-change', onChange);
  });

  it('isDark follows the applied theme', () => {
    applyTheme('dark');
    expect(isDark()).toBe(true);
    applyTheme('light');
    expect(isDark()).toBe(false);
  });

  it('getInitialTheme prefers a saved theme', () => {
    localStorage.setItem('lg-theme', 'dark');
    expect(getInitialTheme()).toBe('dark');
    localStorage.setItem('lg-theme', 'light');
    expect(getInitialTheme()).toBe('light');
  });
});
