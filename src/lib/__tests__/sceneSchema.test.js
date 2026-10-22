// src/lib/__tests__/sceneSchema.test.js
import {
  sceneSchema,
  elementSchema,
  ELEMENT_KINDS,
  ANIMATION_PRESETS,
  createElement,
  createScene,
  validateScene,
} from '../sceneSchema.js';

describe('sceneSchema', () => {
  test('exports ELEMENT_KINDS and ANIMATION_PRESETS', () => {
    expect(ELEMENT_KINDS).toEqual(['rect', 'circle', 'ellipse', 'line', 'path', 'text']);
    expect(ANIMATION_PRESETS).toEqual(['none', 'fade', 'slide-up', 'pulse', 'float', 'scale-in']);
  });

  describe('elementSchema', () => {
    test('accepts a valid element', () => {
      const el = {
        id: 'el-1',
        kind: 'rect',
        name: 'Box',
        props: { x: 10, y: 20, width: 100, height: 50, fill: '#fff' },
        animation: { preset: 'fade', keyframes: [{ at: 0, props: { opacity: 0 } }] },
      };
      expect(elementSchema.safeParse(el).success).toBe(true);
    });

    test('rejects missing id', () => {
      const el = { kind: 'rect', props: {} };
      const result = elementSchema.safeParse(el);
      expect(result.success).toBe(false);
    });

    test('rejects empty id', () => {
      const el = { id: '', kind: 'rect', props: {} };
      const result = elementSchema.safeParse(el);
      expect(result.success).toBe(false);
    });

    test('rejects invalid kind', () => {
      const el = { id: 'x', kind: 'blob', props: {} };
      const result = elementSchema.safeParse(el);
      expect(result.success).toBe(false);
    });

    test('rejects invalid keyframe at (< 0 or > 1)', () => {
      const el = { id: 'x', kind: 'rect', props: {}, animation: { keyframes: [{ at: 1.5 }] } };
      expect(elementSchema.safeParse(el).success).toBe(false);
      const el2 = { id: 'x', kind: 'rect', props: {}, animation: { keyframes: [{ at: -0.1 }] } };
      expect(elementSchema.safeParse(el2).success).toBe(false);
    });

    test('applies defaults for optional fields', () => {
      const result = elementSchema.safeParse({ id: 'x', kind: 'circle' });
      expect(result.success).toBe(true);
      expect(result.data.name).toBe('');
      expect(result.data.props).toEqual({});
      expect(result.data.animation).toEqual({ preset: 'none', keyframes: [] });
    });
  });

  describe('sceneSchema', () => {
    test('applies defaults when meta object is present', () => {
      const scene = { id: 'scene-1', name: 'My Scene', meta: {} };
      const result = sceneSchema.safeParse(scene);
      expect(result.success).toBe(true);
      expect(result.data.background).toBe('transparent');
      expect(result.data.meta.durationMs).toBe(3000);
      expect(result.data.meta.tags).toEqual([]);
    });

    test('rejects missing name', () => {
      const result = sceneSchema.safeParse({ id: 's', elements: [] });
      expect(result.success).toBe(false);
    });

    test('rejects empty name', () => {
      const result = sceneSchema.safeParse({ id: 's', name: '', elements: [] });
      expect(result.success).toBe(false);
      expect(result.error.issues[0].message).toBe('Scene name is required');
    });

    test('rejects missing id', () => {
      const result = sceneSchema.safeParse({ name: 'x', elements: [] });
      expect(result.success).toBe(false);
    });

    test('rejects invalid meta.durationMs (must be >= 0)', () => {
      const result = sceneSchema.safeParse({ id: 's', name: 'x', meta: { durationMs: -5 } });
      expect(result.success).toBe(false);
    });
  });

  describe('validateScene', () => {
    test('returns ok:true with data for a valid scene', () => {
      const result = validateScene({ id: 's1', name: 'Valid', elements: [] });
      expect(result.ok).toBe(true);
      expect(result.data.id).toBe('s1');
      expect(result.errors).toBeUndefined();
    });

    test('returns ok:false with errors for an invalid scene', () => {
      const result = validateScene({ id: 's1', name: '', elements: [] });
      expect(result.ok).toBe(false);
      expect(result.data).toBeUndefined();
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].path).toBe('name');
      expect(result.errors[0].message).toBe('Scene name is required');
    });

    test('aggregates multiple errors', () => {
      const result = validateScene({});
      expect(result.ok).toBe(false);
      const paths = result.errors.map((e) => e.path);
      expect(paths).toContain('id');
      expect(paths).toContain('name');
    });

    test('returns root path label for top-level issues', () => {
      const result = validateScene('not-an-object');
      expect(result.ok).toBe(false);
      expect(result.errors.some((e) => e.path === '(root)')).toBe(true);
    });
  });
});

describe('createElement factory', () => {
  test('creates an element with generated id and kind defaults', () => {
    const el = createElement('rect');
    expect(el.id).toMatch(/^el_/);
    expect(el.kind).toBe('rect');
    expect(el.name).toBe('rect');
    expect(el.props).toEqual({ x: 40, y: 40, width: 160, height: 100, fill: '#D71921' });
    expect(el.animation).toEqual({ preset: 'none', keyframes: [] });
  });

  test('applies per-kind defaults', () => {
    const circle = createElement('circle');
    expect(circle.props).toEqual({ cx: 100, cy: 100, r: 60, fill: '#D71921' });
  });

  test('overrides props and animation', () => {
    const el = createElement('rect', {
      name: 'Custom',
      props: { fill: '#0f0' },
      animation: { preset: 'pulse' },
    });
    expect(el.name).toBe('Custom');
    expect(el.props.fill).toBe('#0f0');
    expect(el.animation.preset).toBe('pulse');
  });

  test('each generated id is unique', () => {
    const a = createElement('rect');
    const b = createElement('rect');
    expect(a.id).not.toBe(b.id);
  });
});

describe('createScene factory', () => {
  test('creates a valid scene with defaults', () => {
    const scene = createScene();
    expect(scene.id).toMatch(/^scene_/);
    expect(scene.name).toBe('Untitled Scene');
    expect(scene.background).toBe('transparent');
    expect(scene.elements).toEqual([]);
    expect(scene.meta.durationMs).toBe(3000);
    expect(scene.meta.tags).toEqual([]);
  });

  test('applies overrides', () => {
    const scene = createScene({ name: 'Scene A', background: '#000', elements: [{ id: 'x', kind: 'rect' }], meta: { durationMs: 5000, tags: ['a'] } });
    expect(scene.name).toBe('Scene A');
    expect(scene.background).toBe('#000');
    expect(scene.elements).toHaveLength(1);
    expect(scene.meta.durationMs).toBe(5000);
    expect(scene.meta.tags).toEqual(['a']);
  });
});
