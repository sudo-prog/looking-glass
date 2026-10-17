#!/usr/bin/env node
import fs from "fs";
import path from "path";

const readCSS = () => {
  const css = fs.readFileSync(path.resolve("src/styles/tokens.css"), "utf8");
  return css;
};

const parseTokens = (css) => {
  const map = {};
  const regex = /--([\w-]+)\s*:\s*([^;]+);/g;
  let m;
  while ((m = regex.exec(css)) !== null) {
    map[m[1]] = m[2].trim();
  }
  return map;
};

const rgbToLinear = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};

const relativeLuminance = (r, g, b) => {
  const R = rgbToLinear(r);
  const G = rgbToLinear(g);
  const B = rgbToLinear(b);
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
};

const parseColor = (str) => {
  const hexRegex = /^#([0-9a-fA-F]+)$/;
  const rgbRegex = /^rgba?\(([^)]+)\)$/;
  const matchHex = hexRegex.exec(str.trim());
  if (matchHex) {
    const hex = matchHex[1];
    if (hex.length === 3) {
      return { r: parseInt(hex[0] + hex[0], 16), g: parseInt(hex[1] + hex[1], 16), b: parseInt(hex[2] + hex[2], 16), a: 1 };
    }
    if (hex.length === 6) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
        a: 1,
      };
    }
    if (hex.length === 8) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
        a: parseInt(hex.slice(6, 8), 16) / 255,
      };
    }
  }
  const matchRGB = rgbRegex.exec(str.trim());
  if (matchRGB) {
    const parts = matchRGB[1].split(",").map((p) => parseFloat(p.trim()));
    if (parts.length === 3) {
      return { r: parts[0], g: parts[1], b: parts[2], a: 1 };
    }
    if (parts.length === 4) {
      return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] };
    }
  }
  return null;
};

const composite = (fg, bg) => {
  const a = fg.a;
  const r = fg.r * a + bg.r * (1 - a);
  const g = fg.g * a + bg.g * (1 - a);
  const b = fg.b * a + bg.b * (1 - a);
  return { r, g, b };
};

const contrast = (fg, bg) => {
  const fgL = relativeLuminance(fg.r, fg.g, fg.b);
  const bgL = relativeLuminance(bg.r, bg.g, bg.b);
  return (Math.max(fgL, bgL) + 0.05) / (Math.min(fgL, bgL) + 0.05);
};

const main = () => {
  const css = readCSS();
  const tokens = parseTokens(css);

  // Resolve the token NAMES that actually exist in src/styles/tokens.css.
  // Backgrounds are named --color-bg*, --canvas-bg, --color-bg-raised/-overlay/-card.
  // Foregrounds are named --text-<stop> (--text-display/-primary/-secondary/-disabled)
  // plus --color-accent/-success/-warning and the --color-gray-* scale.
  // NOTE: --text-* is overloaded -- lines 15-23 are font SIZES (72px etc), lines
  // 117-120 are colours. Only values that parse as a colour count as foregrounds.
  const BG_PREFIXES = ["color-bg", "canvas-bg"];
  const FG_EXACT = new Set([
    "text-display", "text-primary", "text-secondary", "text-disabled",
    "color-accent", "color-success", "color-warning",
    "color-border", "color-border-active", "color-border-focus",
  ]);

  const isBgToken = (k) => BG_PREFIXES.some((p) => k === p || k.startsWith(p + "-"));
  const isFgToken = (k) => FG_EXACT.has(k) || k.startsWith("color-gray-");

  const bgTokens = Object.entries(tokens).filter(([k, v]) =>
    isBgToken(k) && parseColor(v) !== null);
  const fgTokens = Object.entries(tokens).filter(([k, v]) =>
    isFgToken(k) && parseColor(v) !== null);

  // Cross product of resolved foregrounds x backgrounds.
  const colorTokens = [...fgTokens, ...bgTokens];

  const pairs = [];
  fgTokens.forEach(([fgKey, fgVal]) => {
    bgTokens.forEach(([bgKey, bgVal]) => {
      const fgColor = parseColor(fgVal);
      const bgColor = parseColor(bgVal);
      if (!fgColor || !bgColor) return;
      const compFg = fgColor.a < 1 ? composite(fgColor, bgColor) : fgColor;
      const ratio = contrast(compFg, bgColor);
      const sizeVal = parseFloat(tokens[fgKey.replace("color-text-", "text-")]);
      const isLarge = fgKey === "text-display";
      const required = isLarge ? 3.0 : 4.5;
      let verdict;
      if (ratio >= 4.5) verdict = "PASS";
      else if (isLarge && ratio >= 3.0) verdict = "WARN";
      else verdict = "FAIL";
      pairs.push({ fg: fgKey, bg: bgKey, ratio: ratio.toFixed(2), required, verdict });
    });
  });

  const summary = {
    total: pairs.length,
    pass: pairs.filter((p) => p.verdict === "PASS").length,
    warn: pairs.filter((p) => p.verdict === "WARN").length,
    fail: pairs.filter((p) => p.verdict === "FAIL").length,
  };

  // Output table
  const tableHeader = "Foreground\tBackground\tRatio\tRequired\tVerdict";
  console.log(tableHeader);
  pairs.forEach((p) => {
    console.log(`${p.fg}\t${p.bg}\t${p.ratio}\t${p.required}\t${p.verdict}`);
  });

  // Write report
  const reportLines = [
    "# Accessibility report",
    `Summary: ${summary.total} pairs – ${summary.pass} PASS, ${summary.warn} WARN, ${summary.fail} FAIL`,
    ``,
    "| Foreground | Background | Ratio | Required | Verdict |",
    "|---|---|---|---|---|",
  ];
  pairs.forEach((p) => {
    reportLines.push(`| ${p.fg} | ${p.bg} | ${p.ratio} | ${p.required} | ${p.verdict} |`);
  });
  const report = reportLines.join("\n");
  fs.writeFileSync("DESIGN_A11Y_REPORT.md", report, "utf8");
};

// export the pure maths so independent verification can assert known values
export { parseColor, relativeLuminance, composite, contrast, parseTokens };

main();
