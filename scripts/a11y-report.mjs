/**
 * LOOKING GLASS — a11y contrast report generator
 *
 * Reads real colour tokens from src/utils/themeConfig.js (THEME_DEFAULTS)
 * and src/styles/tokens.css (per-token light/dark values), computes the
 * WCAG 2.1 contrast ratio for every foreground/background pair, and writes
 * DESIGN_A11Y_REPORT.md to the repo root.
 *
 * Exit code 0 when every pair passes AA (or AA-large); 1 when any pair fails.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { contrastRatio, relativeLuminance } from '../src/a11y/contrast.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

/* ── colour parsing ────────────────────────────────────────── */

const hexToRgb = (hex) => {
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
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  } else {
    return null;
  }
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return { r, g, b };
};

// rgba(r,g,b,a) or rgb(r,g,b) -> {r,g,b,a} or null
const rgbToRgba = (str) => {
  if (typeof str !== 'string') return null;
  const m = /^rgba?\(\s*([\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(?:,\s*[\d.]+%?\s*)?)\)$/i.exec(str.trim());
  if (!m) return null;
  const parts = m[1].split(',').map((p) => {
    const s = p.trim();
    const n = parseFloat(s);
    return s.endsWith('%') ? n / 100 : n;
  });
  if (parts.length < 3) return null;
  const r = parts.length >= 3 ? Math.round(parts[0] * (parts[0] > 1 ? 1 : 255)) : 0;
  const g = parts.length >= 3 ? Math.round(parts[1] * (parts[1] > 1 ? 1 : 255)) : 0;
  const b = parts.length >= 3 ? Math.round(parts[2] * (parts[2] > 1 ? 1 : 255)) : 0;
  const a = parts.length >= 4 ? parts[3] : 1;
  return { r, g, b, a };
};

const parseColor = (str) => {
  if (str == null) return null;
  const s = String(str).trim();
  if (s.startsWith('#')) return hexToRgb(s);
  if (/^rgba?\(/i.test(s)) {
    const v = rgbToRgba(s);
    return v ? { r: v.r, g: v.g, b: v.b } : null;
  }
  return null;
};

// Composite a foreground rgba over an opaque background.
const composite = (fg, bg) => {
  const a = fg.a != null ? fg.a : 1;
  const r = fg.r * a + bg.r * (1 - a);
  const g = fg.g * a + bg.g * (1 - a);
  const b = fg.b * a + bg.b * (1 - a);
  return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
};

/* ── CSS token parsing ────────────────────────────────────── */

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

const parseDecls = (body) => {
  const decl = /--([\w-]+)\s*:\s*([^;]+);/g;
  const out = {};
  let d;
  while ((d = decl.exec(body)) !== null) {
    out[d[1]] = d[2].trim();
  }
  return out;
};

// Walk all {...} blocks in the CSS, return map of selector -> { body, decls }
const walkBlocks = (css) => {
  const clean = stripComments(css);
  const re = /([^{]+)\{([\s\S]*?)\}/g;
  const blocks = [];
  let m;
  while ((m = re.exec(clean)) !== null) {
    const selector = m[1].trim();
    // Skip @import, @media, @supports, @keyframes, etc.
    if (selector.startsWith('@')) continue;
    blocks.push({ selector, decls: parseDecls(m[2]) });
  }
  return blocks;
};

// Parse the base :root { ... } block — the default token set applied to all themes.
const parseBaseTokens = (css) => {
  const blocks = walkBlocks(css);
  for (const b of blocks) {
    if (b.selector === ':root') return b.decls;
  }
  return {};
};

// Parse every rule block whose selector list CONTAINS `[data-theme="<theme>"]`.
// Matches `:root, [data-theme="dark"]` and `[data-theme="light"]` alike.
const parseThemeBlock = (css, theme) => {
  const blocks = walkBlocks(css);
  const merged = {};
  for (const b of blocks) {
    if (b.selector.includes('[data-theme="' + theme + '"]')) {
      for (const [k, v] of Object.entries(b.decls)) {
        merged[k] = v;
      }
    }
  }
  return merged;
};

/* ── theme config tokens (THEME_DEFAULTS) ──────────────────── */

const readThemeDefaults = () => {
  const file = path.resolve(repoRoot, 'src/utils/themeConfig.js');
  const src = fs.readFileSync(file, 'utf8');

  const get = (key) => {
    const re = new RegExp(key + ':\\s*([\'"])((?:\\\\\\1|.)*?)\\1\\s*[,}]', 'g');
    const m = re.exec(src);
    return m ? m[2] : null;
  };

  // We only care about the colour-bearing defaults.
  const keys = ['accentColor', 'textPrimary', 'textSecondary', 'glassColor', 'bgColor'];
  const out = {};
  for (const k of keys) {
    const v = get(k);
    if (v) out[k] = v;
  }
  return out;
};

/* ── build token sets ─────────────────────────────────────── */

// Light/dark surfaces that are backgrounds (opaque hex colours).
const BG_TOKENS = [
  'color-bg', 'color-bg-raised', 'color-bg-overlay', 'color-bg-card', 'canvas-bg',
];

// Foreground tokens: text stops, accent, status, and the gray scale.
const FG_TOKENS = [
  'text-display', 'text-primary', 'text-secondary', 'text-disabled',
  'color-accent', 'color-success', 'color-warning',
  'color-border', 'color-border-active', 'color-border-focus',
  'color-gray-900', 'color-gray-800', 'color-gray-600',
  'color-gray-400', 'color-gray-200',
];
// text-display is large (hero) — treated as large text.

const isLargeToken = (t) => t === 'text-display';

const WCAG = { AA_NORMAL: 4.5, AA_LARGE: 3.0, AAA_NORMAL: 7.0, AAA_LARGE: 4.5 };

const requiredFor = (isLarge) => (isLarge ? WCAG.AA_LARGE : WCAG.AA_NORMAL);

const compute = (fgVal, bgVal, isLarge) => {
  const fg = parseColor(fgVal);
  const bg = parseColor(bgVal);
  if (!fg || !bg) return null;
  // If foreground is semi-transparent, composite over background.
  const fgColor = fgVal.includes('rgba') ? composite(fg, bg) : fg;
  const ratio = contrastRatio(fgColor, bg);
  const req = requiredFor(isLarge);
  const level = ratio >= (isLarge ? WCAG.AAA_LARGE : WCAG.AAA_NORMAL)
    ? 'AAA'
    : ratio >= req
      ? (isLarge ? 'AA-large' : 'AA')
      : 'fail';
  return { ratio, req, level, passes: ratio >= req };
};

/* ── report ──────────────────────────────────────────────── */

const buildReport = (section, rows) => {
  const header = '| Token pair | Foreground | Background | Ratio | WCAG | Pass/Fail |';
  const sep = '|---|---|---|---|---|---|';
  const lines = [`## ${section}`, '', header, sep];
  for (const r of rows) {
    const fgHex = r.fgVal.startsWith('#') ? r.fgVal : `#${r.fgVal}`;
    const bgHex = r.bgVal.startsWith('#') ? r.bgVal : `#${r.bgVal}`;
    const wcag = r.level === 'AAA' ? `AAA (${r.req})` : r.level === 'AA' ? `AA (${r.req})` : r.level === 'AA-large' ? `AA-large (${r.req})` : `req`;
    const verdict = r.passes ? 'PASS' : 'FAIL';
    lines.push(`| ${r.fg} / ${r.bg} | ${fgHex} | ${bgHex} | ${r.ratio.toFixed(2)} | ${wcag} | ${verdict} |`);
  }
  const pass = rows.filter((r) => r.passes).length;
  const fail = rows.length - pass;
  lines.push('');
  lines.push(`**${section} totals: ${rows.length} pairs — ${pass} pass, ${fail} fail**`);
  lines.push('');
  return lines;
};

const main = () => {
  const cssFile = path.resolve(repoRoot, 'src/styles/tokens.css');
  const css = fs.readFileSync(cssFile, 'utf8');

  const darkTokens = parseThemeBlock(css, 'dark');
  const lightTokens = parseThemeBlock(css, 'light');
  // :root block holds the dark-theme defaults (default first class).
  const rootTokens = parseBaseTokens(css);

  // Merge: dark theme = root block overridden by [data-theme=dark]; light theme = root + light.
  const dark = { ...rootTokens, ...darkTokens };
  const light = { ...rootTokens, ...lightTokens };

  const sections = [];
  let totalPass = 0;
  let totalFail = 0;

  for (const theme of [
    { name: 'Dark theme', tokens: dark },
    { name: 'Light theme', tokens: light },
  ]) {
    const rows = [];
    for (const fg of FG_TOKENS) {
      const fgVal = theme.tokens[fg];
      if (!fgVal) continue;
      for (const bg of BG_TOKENS) {
        const bgVal = theme.tokens[bg];
        if (!bgVal) continue;
        const res = compute(fgVal, bgVal, isLargeToken(fg));
        if (!res) continue;
        rows.push({ fg, bg, fgVal, bgVal, ...res });
        if (res.passes) totalPass++;
        else totalFail++;
      }
    }
    sections.push(buildReport(theme.name, rows));
  }

  // ── themeConfig.js defaults (runtime overrides) ──────────
  const defaults = readThemeDefaults();
  const tcRows = [];
  // The runtime config exposes accentColor, textPrimary, textSecondary.
  // Compare those foregrounds against the *default* canvas/backgrounds.
  const runtimeFg = {
    'text-primary (config)': defaults.textPrimary,
    'text-secondary (config)': defaults.textSecondary,
    'accent (config)': defaults.accentColor,
  };
  const runtimeBg = {
    'canvas-bg (config default dark)': dark.canvasBg || '#0A0A0A',
    'color-bg (config default dark)': dark.colorBg || '#0A0A0A',
  };
  for (const [fgKey, fgVal] of Object.entries(runtimeFg)) {
    if (!fgVal) continue;
    for (const [bgKey, bgVal] of Object.entries(runtimeBg)) {
      const res = compute(fgVal, bgVal, fgKey.includes('text-primary') || fgKey.includes('text-secondary'));
      if (!res) continue;
      tcRows.push({ fg: fgKey, bg: bgKey, fgVal, bgVal, ...res });
      if (res.passes) totalPass++;
      else totalFail++;
    }
  }
  if (tcRows.length) sections.push(buildReport('themeConfig.js runtime defaults', tcRows));

  // ── assemble ────────────────────────────────────────────
  const report = [
    '# Design System A11y Contrast Report',
    '',
    `Generated: ${new Date().toISOString()}`,
    '',
    `WCAG 2.1 thresholds — AA normal ${WCAG.AA_NORMAL.toFixed(1)}:1 | AA large ${WCAG.AA_LARGE.toFixed(1)}:1 | ` +
      `AAA normal ${WCAG.AAA_NORMAL.toFixed(1)}:1 | AAA large ${WCAG.AAA_LARGE.toFixed(1)}:1`,
    '',
    '| Metric | Value |',
    '|---|---|',
    `| Total pairs | ${totalPass + totalFail} |`,
    `| Passed | ${totalPass} |`,
    `| Failed | ${totalFail} |`,
    '',
    ...sections.flat(),
  ];

  // Console summary (exact lines echoed to final report below).
  console.log(`a11y-contrast: ${totalPass + totalFail} pairs — ${totalPass} pass, ${totalFail} fail`);
  if (totalFail) {
    console.log(`a11y-contrast: ${totalFail} pairs FAILED WCAG AA`);
  }

  const outPath = path.resolve(repoRoot, 'DESIGN_A11Y_REPORT.md');
  fs.writeFileSync(outPath, report.join('\n') + '\n', 'utf8');
  console.log(`a11y-contrast: report written to ${path.relative(repoRoot, outPath)}`);

  // Collect failing token pairs for console listing.
  const failedPairs = [];
  for (const theme of [dark, light]) {
    const name = theme === dark ? 'dark' : 'light';
    for (const fg of FG_TOKENS) {
      const fgVal = theme[fg];
      if (!fgVal) continue;
      for (const bg of BG_TOKENS) {
        const bgVal = theme[bg];
        if (!bgVal) continue;
        const res = compute(fgVal, bgVal, isLargeToken(fg));
        if (!res || res.passes) continue;
        failedPairs.push(`${name}: ${fg} on ${bg} = ${res.ratio.toFixed(2)} (need ${res.req.toFixed(1)})`);
      }
    }
  }
  for (const [fgKey, fgVal] of Object.entries(runtimeFg)) {
    if (!fgVal) continue;
    for (const [bgKey, bgVal] of Object.entries(runtimeBg)) {
      const res = compute(fgVal, bgVal, fgKey.includes('text-primary') || fgKey.includes('text-secondary'));
      if (!res || res.passes) continue;
      failedPairs.push(`config: ${fgKey} on ${bgKey} = ${res.ratio.toFixed(2)} (need ${res.req.toFixed(1)})`);
    }
  }

  if (failedPairs.length) {
    console.log('\nFailing pairs:');
    failedPairs.forEach((p) => console.log(`  - ${p}`));
    process.exit(1);
  }
  process.exit(0);
};

main();