/** LOOKING GLASS — Scene accessibility auditor
 * Pure functions: no DOM, no network. Imports contrast helpers from ../a11y/contrast.
 * 2-space indent, single-quotes, ≤120-char lines.
 */

import { validateScene } from '../lib/sceneSchema.js';
import {
  hexToRgb,
  relativeLuminance,
  contrastRatio,
  wcagLevel,
  evaluatePair,
} from '../a11y/contrast.js';

const STAGE_W = 320;
const STAGE_H = 240;

const AUDIT_SCORE_DEDUCT = { error: 15, warn: 5, info: 0 };

/** Core auditor. */
export function auditScene(scene) {
  const validation = validateScene(scene);
  if (!validation.ok) {
    return {
      ok: false,
      score: Math.max(0, 100 - AUDIT_SCORE_DEDUCT.error),
      issues: [{ severity: 'error', code: 'invalid-scene', message: 'Invalid scene object' }],
      summary: 'Invalid scene',
    };
  }

  const { id, name, background, elements, meta } = validation.data;
  const issues = [];

  // --- empty scene -------------------------------------------------------
  if (elements.length === 0) {
    issues.push({ severity: 'info', code: 'empty-scene', message: 'Empty scene' });
  }

  // --- animation / motion ------------------------------------------------
  const animatedCount = elements.filter(
    (el) => el.animation && el.animation.preset && el.animation.preset !== 'none',
  ).length;
  if (animatedCount > 0) {
    issues.push({
      severity: 'info',
      code: 'reduced-motion-required',
      message: `${animatedCount} element${animatedCount !== 1 ? 's' : ''} uses animation`,
    });
  }

  // --- duration ----------------------------------------------------------
  const duration = meta?.durationMs;
  if (duration === undefined || duration === null || duration === 0) {
    issues.push({ severity: 'error', code: 'invalid-duration', message: 'durationMs is 0 or missing' });
  } else if (duration < 500) {
    issues.push({ severity: 'warn', code: 'invalid-duration', message: 'durationMs below 500' });
  } else if (duration > 20000) {
    issues.push({ severity: 'info', code: 'invalid-duration', message: 'durationMs above 20000' });
  }

  // --- element-level checks ----------------------------------------------
  for (const el of elements) {
    // geometry / out-of-bounds
    const outOfBounds = checkOutOfBounds(el);
    if (outOfBounds) {
      issues.push({ severity: 'warn', code: 'out-of-bounds', message: outOfBounds, elementId: el.id });
    }

    // missing name
    const cleanName = (el.name || '').trim();
    if (!cleanName) {
      issues.push({ severity: 'warn', code: 'missing-name', message: 'Element has no name', elementId: el.id });
    }

    // text-specific checks
    if (el.kind === 'text') {
      const fill = el.props?.fill;
      const fontSize = typeof el.props?.fontSize === 'number' ? el.props.fontSize : 0;
      const bg = background;

      // font-size warnings/errors
      if (fontSize < 12) {
        issues.push({ severity: 'error', code: 'text-too-small', message: `fontSize ${fontSize} is below 12`, elementId: el.id });
      } else if (fontSize < 14) {
        issues.push({ severity: 'warn', code: 'text-too-small', message: `fontSize ${fontSize} is below 14` });
      }

      // colour contrast — only when both are plain hex
      const fillRgb = hexToRgb(fill);
      const bgRgb = hexToRgb(bg);
      if (fillRgb && bgRgb) {
        const pair = evaluatePair(fill, bg, fontSize >= 18);
        if (!pair.passesAA) {
          issues.push({ severity: 'error', code: 'text-contrast', message: 'Text contrast below AA', elementId: el.id });
        } else if (!pair.passesAAA) {
          issues.push({ severity: 'warn', code: 'text-contrast', message: 'Text contrast passes AA but not AAA', elementId: el.id });
        }
      } else {
        issues.push({ severity: 'info', code: 'contrast-unverified', message: 'Contrast unverified: non-hex fill or background', elementId: el.id });
      }
    }

    // stroke width (line only)
    if (el.kind === 'line' && typeof el.props?.strokeWidth === 'number' && el.props.strokeWidth < 1) {
      issues.push({ severity: 'warn', code: 'stroke-too-thin', message: 'line strokeWidth below 1', elementId: el.id });
    }
  }

  // --- score -------------------------------------------------------------
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warnCount = issues.filter((i) => i.severity === 'warn').length;
  const score = Math.max(0, 100 - errorCount * AUDIT_SCORE_DEDUCT.error - warnCount * AUDIT_SCORE_DEDUCT.warn);

  const ok = errorCount === 0 && validation.ok;

  return {
    ok,
    score,
    issueCount: issues.length,
    issues,
    summary: `${ok ? 'PASS' : 'FAIL'} — ${issues.length} issue${issues.length !== 1 ? 's' : ''}`,
  };
}

/** Check geometry against the 320×240 stage. Returns a message string or null. */
function checkOutOfBounds(el) {
  const kind = el.kind;
  const props = el.props || {};

  if (kind === 'rect') {
    const x = typeof props.x === 'number' ? props.x : 0;
    const y = typeof props.y === 'number' ? props.y : 0;
    const w = typeof props.width === 'number' ? props.width : 0;
    const h = typeof props.height === 'number' ? props.height : 0;
    if (x < 0 || y < 0 || x + w > STAGE_W || y + h > STAGE_H) {
      return 'rect out of bounds';
    }
  } else if (kind === 'circle' || kind === 'ellipse') {
    const cx = typeof props.cx === 'number' ? props.cx : 0;
    const cy = typeof props.cy === 'number' ? props.cy : 0;
    const rX = kind === 'circle' ? (props.r || props.rx || 0) : props.rx || 0;
    const rY = kind === 'circle' ? (props.r || props.ry || 0) : kind === 'ellipse' ? (props.ry || props.rx || 0) : 0;
    if (cx - rX < 0 || cy - rY < 0 || cx + rX > STAGE_W || cy + rY > STAGE_H) {
      return `${kind} out of bounds`;
    }
  } else if (kind === 'line') {
    const x1 = typeof props.x1 === 'number' ? props.x1 : 0;
    const y1 = typeof props.y1 === 'number' ? props.y1 : 0;
    const x2 = typeof props.x2 === 'number' ? props.x2 : 0;
    const y2 = typeof props.y2 === 'number' ? props.y2 : 0;
    if (x1 < 0 || y1 < 0 || x2 < 0 || y2 < 0 || x1 > STAGE_W || y1 > STAGE_H || x2 > STAGE_W || y2 > STAGE_H) {
      return 'line out of bounds';
    }
  } else if (kind === 'text') {
    const x = typeof props.x === 'number' ? props.x : 0;
    const y = typeof props.y === 'number' ? props.y : 0;
    if (x < 0 || y < 0 || x > STAGE_W || y > STAGE_H) {
      return 'text out of bounds';
    }
  }
  return null;
}

/** Return a @media (prefers-reduced-motion: reduce) block for className. */
export function prefersReducedMotionCss(className = '.lg-scene') {
  return `@media (prefers-reduced-motion: reduce) {
  ${className} {
    animation: none;
    transition: none;
  }
}`;
}

/** Build ARIA / title attributes for an SVG element within a scene. */
export function svgA11yAttributes(scene, elementId) {
  const el = (scene.elements || []).find((e) => e.id === elementId);

  let label;
  if (el && el.name) {
    label = el.name.trim();
  } else if (el && el.kind) {
    label = el.kind;
  } else {
    label = 'Scene element';
  }

  return {
    role: 'img',
    'aria-label': label,
    title: label,
  };
}

/** Multi-line plain-text report built from auditScene. */
export function describeAudit(scene) {
  const result = auditScene(scene);
  const lines = [];
  lines.push(`Audit: ${result.ok ? 'PASS' : 'FAIL'}`);
  lines.push(`Score: ${result.score}/100`);
  lines.push(`Issues: ${result.issueCount}`);
  if (result.issues.length > 0) {
    for (const issue of result.issues) {
      const prefix = issue.severity === 'error' ? 'ERROR' : issue.severity === 'warn' ? 'WARN' : 'INFO';
      const suffix = issue.elementId ? ` (elementId: ${issue.elementId})` : '';
      lines.push(`  [${prefix}] ${issue.code}: ${issue.message}${suffix}`);
    }
  }
  return lines.join('\n');
}
