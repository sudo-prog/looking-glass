// src/lib/scenes/__tests__/sceneExport.test.js
import { describe, it, expect } from 'vitest';
import {
  toReactFramerMotion,
  toCursorPrompt,
  summariseScene,
} from '../sceneExport.js';

const sampleScene = {
  id: 'scene_test',
  name: 'My Cool Scene!',
  background: 'transparent',
  elements: [
    {
      id: 'el_rect',
      kind: 'rect',
      name: 'Box',
      props: { x: 10, y: 20, width: 100, height: 80, fill: '#D71921' },
      animation: { preset: 'fade', keyframes: [] },
    },
    {
      id: 'el_circle',
      kind: 'circle',
      name: 'Dot',
      props: { cx: 160, cy: 120, r: 40, fill: '#F5F5F5' },
      animation: { preset: 'pulse', keyframes: [] },
    },
  ],
  meta: { durationMs: 3000, tags: ['test'] },
};

const circleOnlyScene = {
  id: 'scene_circle',
  name: 'Circle Only',
  background: 'transparent',
  elements: [
    {
      id: 'el_circle',
      kind: 'circle',
      name: 'Dot',
      props: { cx: 160, cy: 120, r: 40, fill: '#F5F5F5' },
      animation: { preset: 'pulse', keyframes: [] },
    },
  ],
  meta: { durationMs: 2000, tags: ['test'] },
};

const textScene = {
  id: 'scene_text',
  name: 'Text Scene',
  background: 'transparent',
  elements: [
    {
      id: 'el_text',
      kind: 'text',
      name: 'Label',
      props: { x: 5, y: 6, fill: '#FFFFFF', fontSize: 24, content: 'Hello <world> & "friends"' },
      animation: { preset: 'none', keyframes: [] },
    },
  ],
  meta: { durationMs: 1000, tags: ['test'] },
};

describe('sceneExport', () => {
  it('toReactFramerMotion contains required tokens', () => {
    const out = toReactFramerMotion(sampleScene);
    expect(out).toContain("import { motion } from 'framer-motion'");
    expect(out).toContain('export default');
    expect(out).toContain('viewBox="0 0 320 240"');
    expect(out).not.toContain('undefined');
    expect(out.match(/motion\.\w+/g)?.length).toBe(2);
  });

  it('component name is sanitised (My Cool Scene! -> MyCoolScene)', () => {
    const out = toReactFramerMotion(sampleScene);
    expect(out).toContain('function MyCoolScene()');
  });

  it('circle element emits LITERAL cx/cy/r (no free el reference) and no width/height', () => {
    const out = toReactFramerMotion(circleOnlyScene);
    expect(out).toContain('motion.circle');
    expect(out).toContain('cx={160}');
    expect(out).toContain('cy={120}');
    expect(out).toContain('r={40}');
    expect(out).toContain('fill={"#F5F5F5"}');
    // Regression guard: the generated component has no `el` in scope.
    expect(out).not.toContain('el.props');
    expect(out).not.toContain('{content}');
    expect(out).not.toContain('width=');
    expect(out).not.toContain('height=');
  });

  it('every motion node attribute is a literal expression (runnable output)', () => {
    const out = toReactFramerMotion(sampleScene);
    const motionLines = out
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('<motion.'));
    expect(motionLines.length).toBe(2);
    for (const line of motionLines) {
      const attrs = [...line.matchAll(/=\{(.*?)\}/g)].map((m) => m[1]);
      expect(attrs.length).toBeGreaterThan(0);
      for (const a of attrs) {
        expect(/^(-?\d+(\.\d+)?|".*"|'[^']*')$/.test(a)).toBe(true);
      }
    }
  });

  it('text element emits its content as a quoted literal expression', () => {
    const out = toReactFramerMotion(textScene);
    expect(out).toContain('motion.text');
    expect(out).not.toContain('{content}');
    expect(out).not.toContain('el.props');
    const contentLine = out
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.includes('Hello'));
    expect(contentLine).toBeTruthy();
    expect(contentLine.startsWith('{') && contentLine.endsWith('}')).toBe(true);
    const inner = contentLine.slice(1, -1);
    expect(JSON.parse(inner)).toBe('Hello <world> & "friends"');
  });

  it('toCursorPrompt contains fenced json block and scene name', () => {
    const out = toCursorPrompt(sampleScene);
    expect(out).toContain('```json');
    expect(out).toContain('My Cool Scene!');
    expect(out).toContain('"id": "scene_test"');
  });

  it('summariseScene formats element count and duration', () => {
    const out = summariseScene(sampleScene);
    expect(out).toContain('My Cool Scene!');
    expect(out).toContain('2 elements');
    expect(out).toContain('3000ms');
    expect(out).toContain('fade');
    expect(out).toContain('pulse');
  });

  it('sanitises a leading digit into a legal identifier (2x4 Grid -> Scene2x4Grid)', () => {
    const out = toReactFramerMotion({ id: 's', name: '2x4 Grid', elements: [] });
    expect(out).toContain('function Scene2x4Grid()');
    expect(out).toContain('export default Scene2x4Grid;');
    expect(/function\s+[0-9]/.test(out)).toBe(false);
  });

  it('skips elements whose kind is not exportable', () => {
    const out = toReactFramerMotion({
      id: 's',
      name: 'Weird',
      elements: [
        { id: 'ok', kind: 'circle', props: { cx: 1, cy: 2, r: 3, fill: '#fff' } },
        { id: 'bad', kind: 'script', props: {} },
      ],
    });
    expect(out).toContain('motion.circle');
    expect(out).not.toContain('motion.script');
  });
});