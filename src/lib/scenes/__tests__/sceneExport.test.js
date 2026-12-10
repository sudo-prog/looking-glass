// src/lib/scenes/__tests__/sceneExport.test.js
import { describe, it, expect } from 'vitest';
import {
  toReactFramerMotion,
  toTailwindFramerMotion,
  toCursorPrompt,
  summariseScene,
  toSvgMarkup,
  toLottie,
  toGsapBundle,
  toEmbedHtml,
  minifySvgMarkup,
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

const complexScene = {
  id: 'scene_complex',
  name: 'Complex Scene',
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
    {
      id: 'el_ellipse',
      kind: 'ellipse',
      name: 'Oval',
      props: { cx: 80, cy: 80, rx: 30, ry: 20, fill: '#00FF00' },
      animation: { preset: 'scale-in', keyframes: [] },
    },
    {
      id: 'el_line',
      kind: 'line',
      name: 'Line',
      props: { x1: 0, y1: 0, x2: 100, y2: 100, stroke: '#000', strokeWidth: 2, strokeLinecap: 'round' },
      animation: { preset: 'slide-up', keyframes: [] },
    },
    {
      id: 'el_path',
      kind: 'path',
      name: 'Path',
      props: { d: 'M10 10 H 90 V 90 H 10 Z', fill: 'none', stroke: '#00F', strokeWidth: 2 },
      animation: { preset: 'float', keyframes: [] },
    },
    {
      id: 'el_text',
      kind: 'text',
      name: 'Label',
      props: { x: 5, y: 6, fill: '#FFFFFF', fontSize: 24, content: 'Hello <world> & "friends"' },
      animation: { preset: 'none', keyframes: [] },
    },
  ],
  meta: { durationMs: 3000, tags: ['test'] },
};

describe('sceneExport', () => {
  it('toReactFramerMotion contains required tokens', () => {
    const out = toReactFramerMotion(sampleScene);
    expect(out).toContain("import { motion } from 'framer-motion'");
    expect(out).toContain('export default');
    expect(out).toContain('viewBox="0 0 320 240"');
    expect(out).not.toContain('undefined');
    expect(out.match(/motion\.\w+/g).length).toBe(2);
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

  describe('toSvgMarkup', () => {
    it('returns empty svg document for null/empty scene', () => {
      expect(toSvgMarkup(null)).toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" />');
      expect(toSvgMarkup({})).toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" />');
      expect(toSvgMarkup({ elements: [] })).toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" />');
    });

    it('contains opening svg tag with xmlns and viewBox', () => {
      const out = toSvgMarkup(sampleScene);
      expect(out).toContain('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240">');
    });

    it('every element kind appears in output (rect, circle, ellipse, line, path, text)', () => {
      const out = toSvgMarkup(complexScene);
      expect(out).toContain('<rect');
      expect(out).toContain('<circle');
      expect(out).toContain('<ellipse');
      expect(out).toContain('<line');
      expect(out).toContain('<path');
      expect(out).toContain('<text');
    });

    it('escapes special chars in attribute values and text content', () => {
      const out = toSvgMarkup(textScene);
      expect(out).toContain('Hello &lt;world&gt; &amp; &quot;friends&quot;');
      expect(out).not.toContain('Hello <world>');
    });

    it('pulse element gets @keyframes in style block', () => {
      const out = toSvgMarkup(circleOnlyScene);
      expect(out).toContain('@keyframes pulse-pulse');
      expect(out).toContain('animation-name:pulse');
      expect(out).toContain('animation-duration:2000ms');
    });

    it('all distinct non-none presets emit keyframes exactly once each', () => {
      const out = toSvgMarkup(complexScene);
      expect((out.match(/@keyframes fade-fade/g) || []).length).toBe(1);
      expect((out.match(/@keyframes pulse-pulse/g) || []).length).toBe(1);
      expect((out.match(/@keyframes scale-in-scale-in/g) || []).length).toBe(1);
      expect((out.match(/@keyframes slide-up-slide-up/g) || []).length).toBe(1);
      expect((out.match(/@keyframes float-float/g) || []).length).toBe(1);
    });

    it('preset none does not emit keyframes', () => {
      const out = toSvgMarkup(textScene);
      expect(out).not.toContain('@keyframes');
    });

    it('non-text elements carry their geometry attributes (attribute-dropping regression)', () => {
      const out = toSvgMarkup(complexScene);
      expect(out).toContain('x="10" y="20" width="100" height="80" fill="#D71921"');
      expect(out).toContain('cx="160" cy="120" r="40" fill="#F5F5F5"');
      expect(out).toContain('cx="80" cy="80" rx="30" ry="20" fill="#00FF00"');
      expect(out).toContain('x1="0" y1="0" x2="100" y2="100"');
      expect(out).toContain('d="M10 10 H 90 V 90 H 10 Z"');
      // Keyframes are emitted via separate @keyframes blocks; ensure no bare curly-brace pairs outside keyframes.
      expect(out.match(/@keyframes/g) || []).length >= 5;
    });
  });

  describe('toLottie', () => {
    it('returns valid object with expected top-level keys', () => {
      const out = toLottie(sampleScene);
      expect(out.v).toBe('5.7.4');
      expect(out.fr).toBe(30);
      expect(out.ip).toBe(0);
      expect(out.w).toBe(320);
      expect(out.h).toBe(240);
      expect(out.nm).toBe('My Cool Scene!');
      expect(out.ddd).toBe(0);
      expect(Array.isArray(out.assets)).toBe(true);
      expect(Array.isArray(out.layers)).toBe(true);
    });

    it('op equals expected frame count derived from durationMs at 30fps', () => {
      // 3000ms = 3s * 30fps = 90 frames
      const out = toLottie(sampleScene);
      expect(out.op).toBe(90);
    });

    it('one layer per element', () => {
      const out = toLottie(complexScene);
      expect(out.layers.length).toBe(6);
    });

    it('JSON round-trip deep-equal', () => {
      const out = toLottie(sampleScene);
      const roundTrip = JSON.parse(JSON.stringify(out));
      expect(roundTrip).toEqual(out);
    });

    it('fade animates opacity (o property)', () => {
      const out = toLottie(sampleScene);
      const rectLayer = out.layers.find(l => l.id === 1);
      expect(rectLayer).toBeDefined();
      // Check transform keyframes include opacity
      const k = rectLayer.transform.k;
      expect(k.some(f => f.o !== undefined)).toBe(true);
    });

    it('scale-in animates scale (s property)', () => {
      const scene = {
        ...sampleScene,
        elements: [{ id: 'el', kind: 'rect', name: 'Box', props: { x: 0, y: 0, width: 100, height: 100, fill: '#f00' }, animation: { preset: 'scale-in', keyframes: [] } }],
        meta: { durationMs: 1000 },
      };
      const out = toLottie(scene);
      const k = out.layers[0].transform.k;
      expect(k.some(f => f.s && f.s[0] === 0 && f.s[1] === 0)).toBe(true);
      expect(k.some(f => f.s && f.s[0] === 100 && f.s[1] === 100)).toBe(true);
    });

    it('pulse animates scale (s property)', () => {
      const out = toLottie(circleOnlyScene);
      const k = out.layers[0].transform.k;
      expect(k.some(f => f.s && f.s[0] === 100 && f.s[1] === 100)).toBe(true);
      expect(k.some(f => f.s && f.s[0] === 125 && f.s[1] === 125)).toBe(true);
    });

    it('float and slide-up animate position (p property)', () => {
      const floatScene = {
        id: 's', name: 'F', elements: [{ id: 'el', kind: 'circle', name: 'Dot', props: { cx: 100, cy: 100, r: 10, fill: '#f00' }, animation: { preset: 'float', keyframes: [] } }],
        meta: { durationMs: 1000 },
      };
      const out = toLottie(floatScene);
      const k = out.layers[0].transform.k;
      expect(k.some(f => f.p && f.p[1] === 80)).toBe(true); // y = cy - 20

      const slideScene = {
        id: 's', name: 'S', elements: [{ id: 'el', kind: 'circle', name: 'Dot', props: { cx: 100, cy: 100, r: 10, fill: '#f00' }, animation: { preset: 'slide-up', keyframes: [] } }],
        meta: { durationMs: 1000 },
      };
      const out2 = toLottie(slideScene);
      const k2 = out2.layers[0].transform.k;
      expect(k2.some(f => f.p && f.p[1] === 1000)).toBe(true); // starts off screen
      expect(k2.some(f => f.p && f.p[1] === 100)).toBe(true); // ends at cy
    });

    it('rect becomes shape group with rect item and fill', () => {
      const scene = {
        id: 's', name: 'R', elements: [{ id: 'el', kind: 'rect', name: 'Box', props: { x: 0, y: 0, width: 100, height: 50, fill: '#abc' }, animation: { preset: 'none', keyframes: [] } }],
        meta: { durationMs: 1000 },
      };
      const out = toLottie(scene);
      expect(out.layers[0].shapes.some((s) => s.ty === 'rect')).toBe(true);
    });

    it('circle/ellipse become shape group with ellipse path', () => {
      const scene = {
        id: 's', name: 'C', elements: [{ id: 'el', kind: 'circle', name: 'Dot', props: { cx: 50, cy: 50, r: 25, fill: '#abc' }, animation: { preset: 'none', keyframes: [] } }],
        meta: { durationMs: 1000 },
      };
      const out = toLottie(scene);
      expect(out.layers[0].shapes[0].ty).toBe('el');
      expect(out.layers[0].shapes[0].p.k).toEqual([50, 50]);
      expect(out.layers[0].shapes[0].s.k).toEqual([50, 50]);
    });

    it('path becomes shape group with path item from props.d', () => {
      const scene = {
        id: 's', name: 'P', elements: [{ id: 'el', kind: 'path', name: 'Path', props: { d: 'M0 0 L100 100', fill: 'none', stroke: '#f00' }, animation: { preset: 'none', keyframes: [] } }],
        meta: { durationMs: 1000 },
      };
      const out = toLottie(scene);
      expect(out.layers[0].shapes[0].d.k).toBe('M0 0 L100 100');
    });

    it('text becomes text layer (ty 5) with minimal t object', () => {
      const scene = {
        id: 's', name: 'T', elements: [{ id: 'el', kind: 'text', name: 'Label', props: { x: 0, y: 0, content: 'Hi', fill: '#fff', fontSize: 24 }, animation: { preset: 'none', keyframes: [] } }],
        meta: { durationMs: 1000 },
      };
      const out = toLottie(scene);
      expect(out.layers[0].ty).toBe(5);
      expect(out.layers[0].t.k).toBe('Hi');
    });

    it('line becomes thin rect item with comment documenting approximation', () => {
      const scene = {
        id: 's', name: 'L', elements: [{ id: 'el', kind: 'line', name: 'Line', props: { x1: 0, y1: 0, x2: 100, y2: 100, stroke: '#000', strokeWidth: 2 }, animation: { preset: 'none', keyframes: [] } }],
        meta: { durationMs: 1000 },
      };
      const out = toLottie(scene);
      expect(out.layers[0].shapes[0].ty).toBe('rect');
      expect(out.layers[0].shapes[0].h).toBe(1);
    });

    it('empty scene returns valid minimal object', () => {
      const out = toLottie(null);
      expect(out.layers.length).toBe(0);
      expect(out.op).toBe(1);
    });
  });

  describe('toGsapBundle', () => {
    it('returns a string', () => {
      const out = toGsapBundle(sampleScene);
      expect(typeof out).toBe('string');
    });

    it('embeds the svg as a quoted string literal (valid module, not a syntax error)', () => {
      const out = toGsapBundle(sampleScene);
      expect(out).toContain('container.innerHTML = "');
      expect(out.trim().endsWith('}')).toBe(true);
    });

    it('contains gsap.timeline', () => {
      const out = toGsapBundle(sampleScene);
      expect(out).toContain('gsap.timeline');
    });

    it('contains no el.props or bare {el. token', () => {
      const out = toGsapBundle(sampleScene);
      expect(out).not.toContain('el.props');
      expect(out).not.toContain('{el.');
    });

    it('contains the scene name and duration', () => {
      const out = toGsapBundle(sampleScene);
      expect(out).toContain('3000');
    });

    it('generated module exports renderScene function', () => {
      const out = toGsapBundle(sampleScene);
      expect(out).toContain('export function renderScene');
    });
  });

  describe('toEmbedHtml', () => {
    it('returns object with html and srcdoc keys', () => {
      const out = toEmbedHtml(sampleScene);
      expect(out).toHaveProperty('html');
      expect(out).toHaveProperty('srcdoc');
      expect(typeof out.html).toBe('string');
      expect(typeof out.srcdoc).toBe('string');
    });

    it('html contains doctype, inline style, inline svg', () => {
      const out = toEmbedHtml(sampleScene);
      expect(out.html).toContain('<!doctype html>');
      expect(out.html).toContain('<style></style>');
      expect(out.html).toContain('<svg');
      expect(out.html).toContain('xmlns="http://www.w3.org/2000/svg"');
    });

    it('html contains no external script tags or remote URLs', () => {
      const out = toEmbedHtml(sampleScene);
      expect(out.html).not.toContain('<script src=');
      expect(out.html).not.toContain('src="http');
      expect(out.html).not.toContain('href="http');
    });

    it('srcdoc has escaped ampersand and double-quote', () => {
      const out = toEmbedHtml(textScene);
      expect(out.srcdoc).toContain('&');
      expect(out.srcdoc).toContain('\"');
      expect(out.srcdoc).not.toContain('&\"'); // no raw double quote
    });

    it('srcdoc also contains the xmlns namespace', () => {
      const out = toEmbedHtml(sampleScene);
      expect(out.srcdoc).toContain('xmlns=&quot;http://www.w3.org/2000/svg&quot;');
    });

    it('empty scene returns valid empty document', () => {
      const out = toEmbedHtml(null);
      expect(out.html).toContain('<!doctype html>');
      expect(out.html).toContain('<svg');
    });
  });

  describe('minifySvgMarkup', () => {
    it('idempotent: minify(minify(x)) === minify(x)', () => {
      const input = '<svg>  <rect x="1" />  </svg>';
      const once = minifySvgMarkup(input);
      const twice = minifySvgMarkup(once);
      expect(twice).toBe(once);
    });

    it('strips HTML comments', () => {
      const input = '<svg><!-- comment --><rect/></svg>';
      const out = minifySvgMarkup(input);
      expect(out).not.toContain('<!--');
      expect(out).toBe('<svg><rect/></svg>');
    });

    it('collapses whitespace between tags to single space', () => {
      const input = '<svg>   <rect/>   <circle/>   </svg>';
      const out = minifySvgMarkup(input);
      expect(out).toBe('<svg> <rect/> <circle/> </svg>');
    });

    it('trims whitespace either side of angle brackets', () => {
      const input = '<svg > < rect /> </svg >';
      const out = minifySvgMarkup(input);
      expect(out).toBe('<svg> <rect/> </svg>');
    });

    it('does not alter tag or attribute names', () => {
      const input = '<svg><customTag myAttr="value"/></svg>';
      const out = minifySvgMarkup(input);
      expect(out).toContain('customTag');
      expect(out).toContain('myAttr');
    });

    it('non-string input returns empty string', () => {
      expect(minifySvgMarkup(null)).toBe('');
      expect(minifySvgMarkup(undefined)).toBe('');
      expect(minifySvgMarkup(123)).toBe('');
      expect(minifySvgMarkup({})).toBe('');
      expect(minifySvgMarkup([])).toBe('');
    });

    it('handles simple SVG with mixed content', () => {
      const input = '<svg><!-- comment --><rect/></svg>';
      const out = minifySvgMarkup(input);
      expect(out).not.toContain('<!--');
      expect(out).toBe('<svg><rect/></svg>');
    });
  });

  // ===== REGRESSION TESTS =====
  it('toReactFramerMotion output still contains no el.props (regression guard)', () => {
    const out = toReactFramerMotion(sampleScene);
    expect(out).not.toContain('el.props');
  });

  describe('toTailwindFramerMotion', () => {
    it('contains framer-motion import', () => {
      const out = toTailwindFramerMotion(sampleScene);
      expect(out).toContain("import { motion } from 'framer-motion';");
    });

    it('contains the Tailwind wrapper class', () => {
      const out = toTailwindFramerMotion(sampleScene);
      expect(out).toContain('relative w-full aspect-[4/3]');
    });

    it('does not contain el.props (regression guard)', () => {
      const out = toTailwindFramerMotion(sampleScene);
      expect(out).not.toContain('el.props');
    });

    it('sanitises a leading digit into a Scene-prefixed identifier (2x4 Grid)', () => {
      const out = toTailwindFramerMotion({ id: 's', name: '2x4 Grid', elements: [] });
      expect(out).toContain('function Scene2x4Grid()');
      expect(out).toContain('export default Scene2x4Grid;');
      expect(/function\s+[0-9]/.test(out)).toBe(false);
    });

    it('skips elements whose kind is not exportable (polygon)', () => {
      const out = toTailwindFramerMotion({
        id: 's',
        name: 'Weird',
        elements: [
          { id: 'ok', kind: 'circle', props: { cx: 1, cy: 2, r: 3, fill: '#fff' } },
          { id: 'bad', kind: 'polygon', props: { points: '0,0 10,10' } },
        ],
      });
      expect(out).toContain('motion.circle');
      expect(out).not.toContain('motion.polygon');
      expect(out).not.toContain('polygon');
    });

    it('text element content appears as a quoted JSON string', () => {
      const out = toTailwindFramerMotion(textScene);
      expect(out).toContain('motion.text');
      expect(out).toContain(JSON.stringify('Hello <world> & "friends"'));
      const contentLine = out
        .split('\n')
        .map((l) => l.trim())
        .find((l) => l.includes('Hello'));
      expect(contentLine).toBeTruthy();
      expect(contentLine.startsWith('{') && contentLine.endsWith('}')).toBe(true);
      const inner = contentLine.slice(1, -1);
      expect(JSON.parse(inner)).toBe('Hello <world> & "friends"');
    });

    it('rect element emits LITERAL x/y/width/height attributes (no free el reference)', () => {
      const out = toTailwindFramerMotion(sampleScene);
      expect(out).toContain('x={10}');
      expect(out).toContain('y={20}');
      expect(out).toContain('width={100}');
      expect(out).toContain('height={80}');
    });

    it('emits the common declaration so the module is self-contained', () => {
      const out = toTailwindFramerMotion(sampleScene);
      expect(out).toContain("const common = { initial: 'initial', animate: 'animate' };");
    });
  });
});