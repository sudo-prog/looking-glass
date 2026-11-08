// src/lib/scenes/__tests__/sceneLibrary.test.js
import { describe, it, expect } from 'vitest';
import { validateScene } from '../../sceneSchema.js';
import {
  STARTER_SCENES,
  listStarterScenes,
  getStarterScene,
  instantiateStarterScene,
} from '../sceneLibrary.js';

describe('sceneLibrary — starters', () => {
  it.each(STARTER_SCENES)('passes validateScene for scene %s', (scene) => {
    expect(validateScene(scene).ok).toBe(true);
  });

  it('listStarterScenes returns four summaries with matching element counts', () => {
    const summaries = listStarterScenes();
    expect(summaries).toHaveLength(4);
    for (const summary of summaries) {
      const source = STARTER_SCENES.find((s) => s.id === summary.id);
      expect(summary.elementCount).toBe(source ? source.elements.length : -1);
    }
  });

  it('getStarterScene with an unknown id returns null', () => {
    expect(getStarterScene('does_not_exist')).toBeNull();
  });

  it('instantiateStarterScene returns a deep clone with unique ids and name suffix', () => {
    const orig = STARTER_SCENES[0];
    const remix = instantiateStarterScene(orig.id);
    expect(remix.name).toBe(orig.name + ' (Remix)');
    expect(remix.elements.every((el) => el.id !== orig.elements[0].id)).toBe(true);
    const origFill = orig.elements[0].props.fill;
    remix.elements[0].props.fill = 'CHANGED';
    expect(orig.elements[0].props.fill).toBe(origFill);
    expect(remix.elements[0].props.fill).toBe('CHANGED');
  });

  it('honours an injected deterministic idFactory', () => {
    let counter = 7;
    const idFactory = () => `d${++counter}`;
    const remix = instantiateStarterScene('starter_gentle_breath', { idFactory });
    expect(remix.id).toBe('d8');
    expect(remix.elements[0].id).not.toBe('el_');
    remix.elements[0].id = 'HACKED';
    expect(STARTER_SCENES[0].elements[0].id).not.toBe('HACKED');
  });
});
