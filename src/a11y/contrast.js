/**
 * LOOKING GLASS — WCAG 2.1 contrast utilities
 * Pure functions: no React, no DOM. Can be imported by Node scripts,
 * Vitest tests, or browser code without side effects.
 *
 * WCAG reference thresholds (https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html):
 *   - Normal text (below 18pt / 14pt bold): AA requires 4.5:1, AAA requires 7:1
 *   - Large text (18pt+ or 14pt+ bold):       AA requires 3:1,  AAA requires 4.5:1
 *   - Non-text / UI components:               AA requires 3:1
 */

/**
 * Parse a CSS colour string into sRGB channels.
 * Accepts #rgb, #rrggbb, #rrggbbaa, with or without leading '#'.
 * Returns {r,g,b} (0-255) or null if the input is not a recognised hex colour.
 *
 * @param {string} hex
 * @returns {{r:number,g:number,b:number}|null}
 */
export const hexToRgb = (hex) => {
  if (typeof hex !== 'string') return null;
  const clean = hex.replace(/^#/, '').trim();

  if (!/^[0-9a-fA-F]+$/.test(clean)) return null;

  let r, g, b;
  if (clean.length === 3) {
    r = parseInt(clean[0] + clean[0], 16);
    g = parseInt(clean[1] + clean[1], 16);
    b = parseInt(clean[2] + clean[2], 16);
  } else if (clean.length === 6) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  } else if (clean.length === 8) {
    // rrggbbaa — alpha is irrelevant for luminance; ignore it.
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  } else {
    return null;
  }

  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return { r, g, b };
};

/**
 * Relative luminance of an sRGB colour (WCAG 2.1 definition).
 * https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html#relativeluminancedef
 *
 * @param {{r:number,g:number,b:number}} rgb
 * @returns {number} luminance in [0, 1]
 */
export const relativeLuminance = ({ r, g, b }) => {
  const channel = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

/**
 * Contrast ratio between two colours (WCAG 2.1 "contrast ratio").
 * Higher luminance colour is the "light"; ratio = (L1 + 0.05) / (L2 + 0.05),
 * so the result is always >= 1.
 *
 * @param {{r:number,g:number,b:number}} rgb1
 * @param {{r:number,g:number,b:number}} rgb2
 * @returns {number} ratio >= 1, rounded to 2 decimal places
 */
export const contrastRatio = (rgb1, rgb2) => {
  const l1 = relativeLuminance(rgb1);
  const l2 = relativeLuminance(rgb2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  const ratio = (lighter + 0.05) / (darker + 0.05);
  return Math.round(ratio * 100) / 100;
};

/**
 * WCAG level achieved by a given contrast ratio.
 *
 * @param {number} ratio      contrast ratio (>= 1)
 * @param {boolean} [isLargeText=false]  true for 18pt+ / 14pt+ bold text
 * @returns {'AAA'|'AA'|'AA-large'|'fail'}
 *   - 'AAA'      : ratio >= 7.0  (normal text)  or >= 4.5 (large text)
 *   - 'AA'       : ratio >= 4.5 (normal text)
 *   - 'AA-large' : ratio >= 3.0 (large text only)
 *   - 'fail'     : below the passing threshold
 */
export const wcagLevel = (ratio, isLargeText = false) => {
  if (isLargeText) {
    if (ratio >= 4.5) return 'AAA';
    if (ratio >= 3.0) return 'AA-large';
    return 'fail';
  }
  if (ratio >= 7.0) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  return 'fail';
};

/**
 * Evaluate a foreground/background hex pair against WCAG.
 *
 * @param {string} fgHex
 * @param {string} bgHex
 * @param {boolean} [isLargeText=false]
 * @returns {{ratio:number, level:'AAA'|'AA'|'AA-large'|'fail', passesAA:boolean, passesAAA:boolean}}
 */
export const evaluatePair = (fgHex, bgHex, isLargeText = false) => {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  // Invalid input: degrade gracefully but never throw.
  if (!fg || !bg) {
    return { ratio: 0, level: 'fail', passesAA: false, passesAAA: false };
  }

  const ratio = contrastRatio(fg, bg);
  const level = wcagLevel(ratio, isLargeText);
  const aaThreshold = isLargeText ? 3.0 : 4.5;
  const aaaThreshold = isLargeText ? 4.5 : 7.0;

  return {
    ratio,
    level,
    passesAA: ratio >= aaThreshold,
    passesAAA: ratio >= aaaThreshold,
  };
};

export default {
  hexToRgb,
  relativeLuminance,
  contrastRatio,
  wcagLevel,
  evaluatePair,
};
