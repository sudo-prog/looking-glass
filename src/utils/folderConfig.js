/**
 * LOOKING GLASS — Folder Style Configuration
 *
 * Persists the folder editor defaults (the React Bits Folder prop surface)
 * so a folder created by right-click, by marquee, or by the Settings editor
 * always looks the way the user last configured it.
 *
 * Storage key: 'lg-folder-config' (localStorage, same pattern as themeConfig).
 */
import { FOLDER_STYLE_DEFAULTS, FOLDER_STYLE_PRESETS, getFolderStyle } from '../data/schema.js';

const STORAGE_KEY = 'lg-folder-config';

export { FOLDER_STYLE_DEFAULTS, FOLDER_STYLE_PRESETS, getFolderStyle };

export function loadFolderConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...FOLDER_STYLE_DEFAULTS };
    const parsed = JSON.parse(raw);
    return { ...FOLDER_STYLE_DEFAULTS, ...parsed };
  } catch {
    return { ...FOLDER_STYLE_DEFAULTS };
  }
}

export function saveFolderConfig(config) {
  const merged = { ...FOLDER_STYLE_DEFAULTS, ...(config || {}) };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {
    /* storage unavailable (private mode / quota) — keep in-memory only */
  }
  return merged;
}

/** Apply a named preset on top of the current config. */
export function applyFolderPreset(config, presetName) {
  const preset = FOLDER_STYLE_PRESETS[presetName];
  if (!preset) return { ...config };
  return { ...config, ...preset };
}
