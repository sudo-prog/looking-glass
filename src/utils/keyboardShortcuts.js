/**
 * LOOKING GLASS — Canonical keyboard shortcut list.
 *
 * Single source of truth shared by the keydown handler in App.jsx and the
 * KeyboardShortcutsPanel legend so the two cannot drift.
 */
export const SHORTCUT_CATEGORIES = ['General', 'Editing', 'Navigation'];

export const SHORTCUTS = [
  {
    id: 'command-palette',
    category: 'General',
    keys: ['Ctrl', 'K'],
    display: 'Ctrl / ⌘ + K',
    description: 'Toggle the command palette',
  },
  {
    id: 'undo',
    category: 'Editing',
    keys: ['Ctrl', 'Z'],
    display: 'Ctrl / ⌘ + Z',
    description: 'Undo the last action',
  },
  {
    id: 'redo',
    category: 'Editing',
    keys: ['Ctrl', 'Y'],
    display: 'Ctrl / ⌘ + Y',
    description: 'Redo the last undone action (also Ctrl / ⌘ + Shift + Z)',
  },
  {
    id: 'delete-selected',
    category: 'Editing',
    keys: ['Delete', 'Backspace'],
    display: 'Delete / Backspace',
    description: 'Delete the selected item(s)',
  },
  {
    id: 'new-note',
    category: 'General',
    keys: ['N'],
    display: 'N',
    description: 'Create a new note',
  },
  {
    id: 'clear-selection-search',
    category: 'Navigation',
    keys: ['Escape'],
    display: 'Escape',
    description: 'Clear selection and clear search',
  },
];

export function findShortcut(id) {
  return SHORTCUTS.find((s) => s.id === id);
}

export function formatKeys(keys) {
  return keys.join(' + ');
}
