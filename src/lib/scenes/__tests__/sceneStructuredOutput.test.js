/**
 * Tests for src/lib/scenes/sceneStructuredOutput.js.
 */

import { describe, it, expect } from 'vitest';
import { createScene, createElement, validateScene } from '../../sceneSchema.js';
import {
  buildSceneOperationPrompt,
  parseSceneOperationResult,
  buildVariantScene,
} from '../sceneStructuredOutput.js';

function makeScene() {
  const element = createElement('rect', { name: 'Box' });
  return createScene({ name: 'Test Scene', elements: [element] });
}

describe('parseSceneOperationResult', () => {
  it('parses a scene out of a ```json fenced block', () => {
    const scene = makeScene();
    const raw = '```json\n' + JSON.stringify(scene) + '\n```';
    const result = parseSceneOperationResult(raw);
    expect(result.ok).toBe(true);
    expect(result.data.elements).toHaveLength(1);
    expect(result.error).toBeNull();
  });

  it('parses a scene wrapped in surrounding prose', () => {
    const scene = makeScene();
    const raw = 'Here is your variant:\n' + JSON.stringify(scene) + '\nLet me know!';
    const result = parseSceneOperationResult(raw);
    expect(result.ok).toBe(true);
    expect(result.data.name).toBe('Test Scene');
  });

  it('reads the action and nested scene object', () => {
    const scene = makeScene();
    const raw = JSON.stringify({ action: 'variant', scene });
    const result = parseSceneOperationResult(raw);
    expect(result.ok).toBe(true);
    expect(result.action).toBe('variant');
  });

  it('returns ok:false for unparseable JSON without throwing', () => {
    const result = parseSceneOperationResult('```json\n{ broken json }\n```');
    expect(result.ok).toBe(false);
    expect(typeof result.error).toBe('string');
  });

  it('returns ok:false for a non-scene shape', () => {
    const result = parseSceneOperationResult(JSON.stringify({ foo: 'bar' }));
    expect(result.ok).toBe(false);
    expect(result.data).toBeNull();
  });

  it('returns ok:false for an empty response', () => {
    expect(parseSceneOperationResult('').ok).toBe(false);
    expect(parseSceneOperationResult(null).ok).toBe(false);
  });
});

describe('buildSceneOperationPrompt', () => {
  it('includes the operation and the scene JSON', () => {
    const scene = makeScene();
    const prompt = buildSceneOperationPrompt(scene, 'enhance', { tone: 'calm' });
    expect(prompt).toContain('enhance');
    expect(prompt).toContain(scene.id);
    expect(prompt).toContain('JSON');
    expect(prompt).toContain('calm');
  });
});

describe('buildVariantScene', () => {
  it('produces fresh ids and a valid scene', () => {
    const scene = makeScene();
    const variant = buildVariantScene(scene, scene);
    expect(variant).not.toBeNull();
    expect(validateScene(variant).ok).toBe(true);
    expect(variant.id).not.toBe(scene.id);
    expect(variant.elements[0].id).not.toBe(scene.elements[0].id);
  });

  it('does not mutate the source scene', () => {
    const scene = makeScene();
    const before = JSON.stringify(scene);
    buildVariantScene(scene, { name: 'Changed' });
    expect(JSON.stringify(scene)).toBe(before);
  });

  it('returns null for invalid input', () => {
    expect(buildVariantScene(null, {})).toBeNull();
  });
});
