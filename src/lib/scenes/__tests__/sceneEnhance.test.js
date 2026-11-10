/**
 * Tests for src/lib/scenes/sceneEnhance.js — AI Scene Enhancer modes.
 */

import { describe, it, expect } from 'vitest';
import { validateScene } from '../../sceneSchema.js';
import {
  ENHANCER_MODES,
  enhanceScene,
  listEnhancerModes,
  upsertTag,
  hexChannels,
  formatHex,
} from '../sceneEnhance.js';
import { STARTER_SCENES } from '../sceneLibrary.js';

describe('listEnhancerModes', () => {
  it('returns exactly 5 modes in the right order', () => {
    expect(listEnhancerModes()).toHaveLength(5);
    const ids = listEnhancerModes().map((m) => m.id);
    expect(ids).toEqual([
      'deeper-calm',
      'therapy',
      'morning-energy',
      'sleep-wind-down',
      'focus-flow',
    ]);
  });
});

describe('enhanceScene', () => {
  for (let i = 0; i < STARTER_SCENES.length; i++) {
    for (let j = 0; j < ENHANCER_MODES.length; j++) {
      it(`mode ${ENHANCER_MODES[j].id} passes on starter scene ${STARTER_SCENES[i].id}`, () => {
        const scene = STARTER_SCENES[i];
        const result = enhanceScene(scene, ENHANCER_MODES[j].id);
        expect(result.ok).toBe(true);
        expect(result.changes).not.toHaveLength(0);
        expect(validateScene(result.scene).ok).toBe(true);
      });
    }
  }

  it('input is not mutated (deep freeze)', () => {
    const scene = structuredClone(STARTER_SCENES[0]);
    Object.freeze(scene);
    const result1 = enhanceScene(scene, 'deeper-calm');
    expect(result1.ok).toBe(true);
    expect(structuredClone(scene)).toEqual(structuredClone(STARTER_SCENES[0]));
    const result2 = enhanceScene(scene, 'deeper-calm');
    expect(result2.ok).toBe(true);
  });

  it('returns ok false with an error string on unknown mode', () => {
    const scene = STARTER_SCENES[0];
    const result = enhanceScene(scene, 'bogus-mode');
    expect(result.ok).toBe(false);
    expect(typeof result.error).toBe('string');
    expect(result.error.length).toBeGreaterThan(0);
  });

  it('changes is non-empty for every mode on every starter scene', () => {
    for (let i = 0; i < STARTER_SCENES.length; i++) {
      for (let j = 0; j < ENHANCER_MODES.length; j++) {
        const result = enhanceScene(STARTER_SCENES[i], ENHANCER_MODES[j].id);
        expect(result.ok).toBe(true);
        expect(result.changes).not.toHaveLength(0);
      }
    }
  });

  it('is deterministic with the same now value', () => {
    const scene = structuredClone(STARTER_SCENES[2]);
    const now = 1700000000000;
    const result1 = enhanceScene(scene, 'focus-flow', { now });
    const result2 = enhanceScene(scene, 'focus-flow', { now });
    expect(result1).toEqual(result2);
  });
});

describe('upsertTag', () => {
  it('preserves order and appends when absent', () => {
    const tags = ['a', 'b'];
    const result = upsertTag(tags, 'c');
    expect(result).toEqual(['a', 'b', 'c']);
  });
  it('de-duplicates', () => {
    const tags = ['a', 'b', 'a'];
    const result = upsertTag(tags, 'a');
    expect(result).toEqual(['a', 'b']);
  });
  it('returns a new array and does not mutate input', () => {
    const tags = ['a', 'b'];
    const result = upsertTag(tags, 'c');
    expect(result).toEqual(['a', 'b', 'c']);
    expect(tags).toEqual(['a', 'b']);
  });
});

describe('hexChannels', () => {
  it('parses #D71921', () => {
    expect(hexChannels('#D71921')).toEqual({ r: 215, g: 25, b: 33 });
  });
  it('parses without leading #', () => {
    expect(hexChannels('D71921')).toEqual({ r: 215, g: 25, b: 33 });
  });
  it('parses 3-digit #fff', () => {
    expect(hexChannels('#fff')).toEqual({ r: 255, g: 255, b: 255 });
  });
  it('returns null on var(--x)', () => {
    expect(hexChannels('var(--x)')).toBeNull();
  });
  it('returns null on null', () => {
    expect(hexChannels(null)).toBeNull();
  });
});

describe('formatHex', () => {
  it('round-trips #rrggbb', () => {
    expect(formatHex({ r: 215, g: 25, b: 33 })).toBe('#D71921');
  });
  it('returns null for invalid input', () => {
    expect(formatHex({ r: 300, g: 25, b: 33 })).toBeNull();
    expect(formatHex(null)).toBeNull();
  });
});

describe('specific transforms', () => {
  const scene = STARTER_SCENES[3]; // sunrise_bloom — has pulse, fade, scale-in, plain hex #D71921

  it('focus-flow keeps element count unchanged', () => {
    const result = enhanceScene(structuredClone(scene), 'focus-flow');
    expect(result.ok).toBe(true);
    expect(result.scene.elements).toHaveLength(scene.elements.length);
    const presets = result.scene.elements.map((e) => e.animation?.preset);
    expect(presets.filter((p) => p === 'pulse').length).toBe(1);
    expect(presets.filter((p) => p !== 'none').length).toBe(1);
  });

  it('focus-flow sets exactly one element to pulse', () => {
    const result = enhanceScene(structuredClone(scene), 'focus-flow');
    expect(result.ok).toBe(true);
    const presets = result.scene.elements.map((e) => e.animation?.preset);
    expect(presets.filter((p) => p === 'pulse').length).toBe(1);
    expect(presets.filter((p) => p === 'none').length).toBe(scene.elements.length - 1);
  });

  it('therapy gives every element a non-empty name', () => {
    const result = enhanceScene(structuredClone(scene), 'therapy');
    expect(result.ok).toBe(true);
    expect(result.scene.elements.every((e) => !!e.name && e.name.trim() !== '')).toBe(true);
  });
});
