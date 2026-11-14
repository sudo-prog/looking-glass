/** LOOKING GLASS — Scene accessibility auditor tests
 * Vitest, jsdom, no DOM dependency beyond what's needed.
 * 2-space indent, single-quotes, ≤120-char lines.
 */

import { describe, it, expect } from 'vitest';
import { auditScene, prefersReducedMotionCss, svgA11yAttributes, describeAudit } from '../sceneAudit.js';
import { STARTER_SCENES } from '../../lib/scenes/sceneLibrary.js';

describe('sceneAudit', () => {
  // --- clean starter scene yields ok true and a high score ----------------
  it('clean starter scene yields ok true and a high score', () => {
    const scene = STARTER_SCENES[0]; // Gentle Breath
    const result = auditScene(scene);
    expect(result.ok).toBe(true);
    expect(result.score).toBeGreaterThan(80);
    // A clean scene may still carry informational notes (e.g. reduced-motion advice); what matters is that there are no errors or warnings.
    expect(result.issues.every((i) => i.severity === 'info')).toBe(true);
  });

  // --- low-contrast text element yields error 'text-contrast' and ok false --
  it('low-contrast text element yields error text-contrast and ok false', () => {
    const scene = {
      id: 'test_low_contrast',
      name: 'Low Contrast',
      background: '#111111',
      elements: [
        {
          id: 'el_text',
          kind: 'text',
          name: 'Label',
          props: { x: 100, y: 100, content: 'Hello', fill: '#555555', fontSize: 20 },
        },
      ],
      meta: { durationMs: 3000 },
    };
    const result = auditScene(scene);
    expect(result.ok).toBe(false);
    const contrastIssue = result.issues.find((i) => i.code === 'text-contrast');
    expect(contrastIssue).toBeDefined();
    expect(contrastIssue.severity).toBe('error');
  });

  // --- var(--text-primary) fill yields contrast-unverified info -----------
  it('var(--text-primary) fill yields contrast-unverified info', () => {
    const scene = {
      id: 'test_var_fill',
      name: 'Var Fill',
      background: '#222222',
      elements: [
        {
          id: 'el_text',
          kind: 'text',
          name: 'Label',
          props: { x: 100, y: 100, content: 'Hello', fill: 'var(--text-primary)', fontSize: 20 },
        },
      ],
      meta: { durationMs: 3000 },
    };
    const result = auditScene(scene);
    const unverified = result.issues.find((i) => i.code === 'contrast-unverified');
    expect(unverified).toBeDefined();
    expect(unverified.severity).toBe('info');
    expect(result.ok).toBe(true); // info does not break ok
  });

  // --- fontSize 10 yields text-too-small error ---------------------------
  it('fontSize 10 yields text-too-small error', () => {
    const scene = {
      id: 'test_font_small',
      name: 'Small Font',
      background: '#ffffff',
      elements: [
        {
          id: 'el_text',
          kind: 'text',
          name: 'Label',
          props: { x: 100, y: 100, content: 'Hello', fill: '#000000', fontSize: 10 },
        },
      ],
      meta: { durationMs: 3000 },
    };
    const result = auditScene(scene);
    const smallIssue = result.issues.find((i) => i.code === 'text-too-small');
    expect(smallIssue).toBeDefined();
    expect(smallIssue.severity).toBe('error');
  });

  // --- element outside stage yields out-of-bounds warn --------------------
  it('element outside stage yields out-of-bounds warn', () => {
    const scene = {
      id: 'test_oob',
      name: 'Out Of Bounds',
      background: '#ffffff',
      elements: [
        {
          id: 'el_rect',
          kind: 'rect',
          name: 'Wide Rect',
          props: { x: 0, y: 0, width: 500, height: 100 },
        },
      ],
      meta: { durationMs: 3000 },
    };
    const result = auditScene(scene);
    const oobIssue = result.issues.find((i) => i.code === 'out-of-bounds');
    expect(oobIssue).toBeDefined();
    expect(oobIssue.severity).toBe('warn');
  });

  // --- empty name yields missing-name warn -------------------------------
  it('empty name yields missing-name warn', () => {
    const scene = {
      id: 'test_no_name',
      name: 'No Name',
      background: '#ffffff',
      elements: [
        {
          id: 'el_rect',
          kind: 'rect',
          name: '',
          props: { x: 10, y: 10, width: 50, height: 50 },
        },
      ],
      meta: { durationMs: 3000 },
    };
    const result = auditScene(scene);
    const nameIssue = result.issues.find((i) => i.code === 'missing-name');
    expect(nameIssue).toBeDefined();
    expect(nameIssue.severity).toBe('warn');
  });

  // --- animated scene yields one reduced-motion-required info -------------
  it('animated scene yields exactly one reduced-motion-required info', () => {
    const scene = {
      id: 'test_animated',
      name: 'Animated',
      background: '#ffffff',
      elements: [
        {
          id: 'el_circle',
          kind: 'circle',
          name: 'Circle',
          props: { cx: 160, cy: 120, r: 50, fill: '#D71921' },
          animation: { preset: 'fade', keyframes: [] },
        },
      ],
      meta: { durationMs: 3000 },
    };
    const result = auditScene(scene);
    const reduced = result.issues.find((i) => i.code === 'reduced-motion-required');
    expect(reduced).toBeDefined();
    expect(reduced.severity).toBe('info');
    expect(result.issues.filter((i) => i.code === 'reduced-motion-required').length).toBe(1);
  });

  // --- durationMs 0 yields invalid-duration error ------------------------
  it('durationMs 0 yields invalid-duration error', () => {
    const scene = {
      id: 'test_zero_dur',
      name: 'Zero Duration',
      background: '#ffffff',
      elements: [],
      meta: { durationMs: 0 },
    };
    const result = auditScene(scene);
    const durIssue = result.issues.find((i) => i.code === 'invalid-duration');
    expect(durIssue).toBeDefined();
    expect(durIssue.severity).toBe('error');
  });

  // --- invalid scene object (missing name) yields invalid-scene error -------
  it('invalid scene object (missing name) yields invalid-scene error', () => {
    const result = auditScene({ elements: [] });
    expect(result.ok).toBe(false);
    const invalid = result.issues.find((i) => i.code === 'invalid-scene');
    expect(invalid).toBeDefined();
    expect(invalid.severity).toBe('error');
  });

  // --- score floored at 0 for many errors --------------------------------
  it('score floored at 0 for a scene stuffed with many errors', () => {
    const scene = {
      id: 'test_many_errors',
      name: 'Many Errors',
      background: '#ffffff',
      elements: [
        {
          id: 'el_text1',
          kind: 'text',
          name: 'A',
          props: { x: 100, y: 100, content: 'Hello', fill: 'var(--text-primary)', fontSize: 10 },
        },
        {
          id: 'el_text2',
          kind: 'text',
          name: 'B',
          props: { x: 100, y: 130, content: 'Hello', fill: '#555555', fontSize: 10 },
        },
        {
          id: 'el_text3',
          kind: 'text',
          name: 'Bad',
          props: { x: 10, y: 10, content: 'x', fill: '#000000', fontSize: 10 },
        },
        {
          id: 'el_text4',
          kind: 'text',
          name: 'Bad',
          props: { x: 10, y: 10, content: 'x', fill: '#000000', fontSize: 10 },
        },
        {
          id: 'el_text5',
          kind: 'text',
          name: 'Bad',
          props: { x: 10, y: 10, content: 'x', fill: '#000000', fontSize: 10 },
        },
        {
          id: 'el_text6',
          kind: 'text',
          name: 'Bad',
          props: { x: 10, y: 10, content: 'x', fill: '#000000', fontSize: 10 },
        },
        {
          id: 'el_text7',
          kind: 'text',
          name: 'Bad',
          props: { x: 10, y: 10, content: 'x', fill: '#000000', fontSize: 10 },
        },
        {
          id: 'el_text8',
          kind: 'text',
          name: 'Bad',
          props: { x: 10, y: 10, content: 'x', fill: '#000000', fontSize: 10 },
        },
        {
          id: 'el_text9',
          kind: 'text',
          name: 'Bad',
          props: { x: 10, y: 10, content: 'x', fill: '#000000', fontSize: 10 },
        },
        {
          id: 'el_text10',
          kind: 'text',
          name: 'Bad',
          props: { x: 10, y: 10, content: 'x', fill: '#000000', fontSize: 10 },
        },
        {
          id: 'el_rect',
          kind: 'rect',
          name: '',
          props: { x: -10, y: -10, width: 500, height: 100 },
        },
      ],
      meta: { durationMs: 0 },
    };
    const result = auditScene(scene);
    expect(result.score).toBe(0);
    expect(result.issueCount).toBeGreaterThan(5);
  });

  // --- issueCount always equals issues.length -----------------------------
  it('issueCount always equals issues.length', () => {
    const scene = {
      id: 'test_count',
      name: 'Count',
      background: '#ffffff',
      elements: [
        {
          id: 'el_text',
          kind: 'text',
          name: 'Label',
          props: { x: 100, y: 100, content: 'Hello', fill: 'var(--text-primary)' },
        },
      ],
      meta: { durationMs: 0 },
    };
    const result = auditScene(scene);
    expect(result.issueCount).toBe(result.issues.length);
  });

  // --- prefersReducedMotionCss contains prefers-reduced-motion -------------
  it('prefersReducedMotionCss contains prefers-reduced-motion', () => {
    const css = prefersReducedMotionCss();
    expect(css).toContain('prefers-reduced-motion');
    expect(typeof css).toBe('string');
    expect(css.length).toBeGreaterThan(0);
  });

  // --- prefersReducedMotionCss with no argument works ---------------------
  it('prefersReducedMotionCss with no argument works', () => {
    const css = prefersReducedMotionCss();
    expect(css).toContain('@media');
  });

  // --- svgA11yAttributes falls back to kind then 'Scene element' -----------
  it('svgA11yAttributes falls back to kind then Scene element when element missing', () => {
    const scene = { id: 's1', name: 'My Scene', background: '#fff', elements: [] };
    const r1 = svgA11yAttributes(scene, 'nonexistent');
    expect(r1['aria-label']).toBe('Scene element');
    expect(r1.title).toBe('Scene element');

    const r2 = svgA11yAttributes(scene, 'someid');
    expect(r2['aria-label']).toBe('Scene element');
    expect(r2.title).toBe('Scene element');
  });

  // --- describeAudit returns a non-empty string --------------------------
  it('describeAudit returns a non-empty string', () => {
    const scene = STARTER_SCENES[0];
    const report = describeAudit(scene);
    expect(typeof report).toBe('string');
    expect(report.length).toBeGreaterThan(0);
  });

  // --- regression: a circle's vertical radius must use r, not rx -------
  it('flags a circle whose vertical extent exceeds the stage', () => {
    const scene = {
      id: 'test_circle_vbounds',
      name: 'Circle Bounds',
      background: '#111111',
      elements: [
        { id: 'el_circle', kind: 'circle', name: 'Big', props: { cx: 160, cy: 200, r: 80, fill: '#4ADE80' } },
      ],
      meta: { durationMs: 3000 },
    };
    const result = auditScene(scene);
    const oob = result.issues.find((i) => i.code === 'out-of-bounds');
    expect(oob).toBeDefined();
    expect(oob.message).toBe('circle out of bounds');
  });

  // --- a circle fully inside the stage must NOT be flagged ---------------
  it('does not flag a circle fully inside the stage', () => {
    const scene = {
      id: 'test_circle_inbounds',
      name: 'Circle In Bounds',
      background: '#111111',
      elements: [
        { id: 'el_circle', kind: 'circle', name: 'Ok', props: { cx: 160, cy: 120, r: 80, fill: '#4ADE80' } },
      ],
      meta: { durationMs: 3000 },
    };
    const result = auditScene(scene);
    expect(result.issues.find((i) => i.code === 'out-of-bounds')).toBeUndefined();
  });
});