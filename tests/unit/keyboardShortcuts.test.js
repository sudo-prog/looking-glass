import { describe, it, expect } from 'vitest';
import {
  SHORTCUT_CATEGORIES,
  SHORTCUTS,
  findShortcut,
  formatKeys,
} from '../../src/utils/keyboardShortcuts.js';

describe('keyboard shortcuts', () => {
  it('exports the three standard categories', () => {
    expect(SHORTCUT_CATEGORIES).toEqual(['General', 'Editing', 'Navigation']);
  });

  it('SHORTCUTS contains an entry for every required id', () => {
    const required = [
      'command-palette',
      'undo',
      'redo',
      'delete-selected',
      'new-note',
      'clear-selection-search',
    ];
    required.forEach((id) => {
      expect(SHORTCUTS.some((s) => s.id === id)).toBe(true);
    });
  });

  it('every entry has non-empty display, description and a valid category', () => {
    SHORTCUTS.forEach((s) => {
      expect(s.display).toBeTruthy();
      expect(s.description).toBeTruthy();
      expect(s.category).toBeTruthy();
      expect(SHORTCUT_CATEGORIES).toContain(s.category);
    });
  });

  it('ids are unique', () => {
    const ids = SHORTCUTS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('formatKeys joins keys with " + "', () => {
    expect(formatKeys(['Ctrl', 'K'])).toBe('Ctrl + K');
  });

  it('findShortcut returns the matching entry', () => {
    const entry = findShortcut('command-palette');
    expect(entry).toBeDefined();
    expect(entry.id).toBe('command-palette');
    expect(entry.display).toBe('Ctrl / ⌘ + K');
  });

  it('findShortcut returns undefined for unknown id', () => {
    expect(findShortcut('nope')).toBeUndefined();
  });
});
