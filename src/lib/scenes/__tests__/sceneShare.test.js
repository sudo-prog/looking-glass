// src/lib/scenes/__tests__/sceneShare.test.js
import {
  textToBase64Url,
  base64UrlToText,
  encodeScene,
  decodeScene,
  buildShareUrl,
  readSceneFromUrl,
  buildPreviewUrl,
  resolveSiteBase,
} from '../sceneShare.js';
import { createScene, createElement, validateScene } from '../../sceneSchema.js';

describe('textToBase64Url / base64UrlToText', () => {
  test('round-trips non-ASCII and emoji exactly', () => {
    const emoji = '👋🌍世界';
    const encoded = textToBase64Url(emoji);
    const decoded = base64UrlToText(encoded);
    expect(decoded).toBe(emoji);
  });

  test('round-trips regular strings', () => {
    const str = 'Hello World';
    const encoded = textToBase64Url(str);
    const decoded = base64UrlToText(encoded);
    expect(decoded).toBe(str);
  });
});

describe('encodeScene / decodeScene', () => {
  test('encodeScene adds lg1. prefix and returns string', () => {
    const scene = createScene({ name: 'Test Scene' });
    const encoded = encodeScene(scene);
    expect(encoded.startsWith('lg1.')).toBe(true);
    expect(typeof encoded).toBe('string');
  });

  test('decodeScene returns equal scene after encode->decode', () => {
    const scene = createScene({ name: 'Equal Test', elements: [createElement('rect', { props: { x: 10, y: 20, width: 30, height: 40 } })] });
    const encoded = encodeScene(scene);
    const result = decodeScene(encoded);
    expect(result.ok).toBe(true);
    expect(result.scene.name).toBe(scene.name);
  });

  test('decodeScene works without lg1. prefix', () => {
    const scene = createScene({ name: 'No Prefix Test' });
    const encoded = encodeScene(scene).slice(4); // strip lg1.
    const result = decodeScene(encoded);
    expect(result.ok).toBe(true);
    expect(result.scene.name).toBe('No Prefix Test');
  });

  test('decodeScene returns ok:false for corrupt/invalid payload and does NOT throw', () => {
    expect(() => decodeScene('corrupt!@#$')).not.toThrow();
    const result = decodeScene('corrupt!@#$');
    expect(result.ok).toBe(false);
    expect(result.error).toBeTruthy();
  });

  test('buildShareUrl replaces existing hash', () => {
    const scene = createScene({ name: 'Hash Test' });
    const url = buildShareUrl(scene, 'https://example.com#existing=hash&query=param');
    expect(url).toContain('#scene=');
    expect(url).not.toContain('#existing');
    expect(url).not.toContain('?query=param');
  });

  test('readSceneFromUrl on URL with valid scene param', () => {
    const scene = createScene({ name: 'URL Test', elements: [createElement('rect', { props: { x: 10, y: 20, width: 30, height: 40 } })] });
    const encoded = encodeScene(scene);
    const url = `https://example.com#scene=${encoded}`;
    const result = readSceneFromUrl(url);
    expect(result.ok).toBe(true);
    expect(result.scene.name).toBe('URL Test');
  });

  test('readSceneFromUrl on URL with no scene param returns ok:false', () => {
    const url = 'https://example.com';
    const result = readSceneFromUrl(url);
    expect(result.ok).toBe(false);
    expect(result.error).toBeTruthy();
  });
});

describe('buildPreviewUrl / resolveSiteBase', () => {
  test('buildPreviewUrl strips trailing slash from the base', () => {
    const scene = createScene({ name: 'Preview Base Test' });
    const url = buildPreviewUrl(scene, 'https://lg.example.com/');
    expect(url.startsWith('https://lg.example.com')).toBe(true);
    expect(url.startsWith('https://lg.example.com/#scene=')).toBe(false);
  });

  test('buildPreviewUrl with absolute base contains the scene fragment', () => {
    const scene = createScene({ name: 'Preview Fragment Test' });
    const url = buildPreviewUrl(scene, 'https://lg.example.com/');
    expect(url).toContain('#scene=lg1.');
  });

  test('buildPreviewUrl round-trips through decodeScene with the same scene id', () => {
    const scene = createScene({ name: 'Preview Round Trip' });
    const url = buildPreviewUrl(scene, 'https://lg.example.com/');
    const code = url.slice(url.indexOf('#scene=') + '#scene='.length);
    const result = decodeScene(code);
    expect(result.ok).toBe(true);
    expect(result.scene.id).toBe(scene.id);
  });

  test('buildPreviewUrl round-trips through readSceneFromUrl (App seam) with unicode scene', () => {
    const scene = createScene({
      name: 'Calm 🌊 Scene',
      elements: [
        createElement('text', { props: { content: 'Héllo 世界 👋' } }),
      ],
    });
    const url = buildPreviewUrl(scene, 'https://lg.example.com/');
    const result = readSceneFromUrl(url);
    expect(result.ok).toBe(true);
    expect(result.scene.id).toBe(scene.id);
    expect(result.scene.name).toBe('Calm 🌊 Scene');
    expect(result.scene.elements[0].props.content).toBe('Héllo 世界 👋');
  });

  test('resolveSiteBase returns the explicit base unchanged when given', () => {
    expect(resolveSiteBase('https://lg.example.com/')).toBe('https://lg.example.com/');
    expect(resolveSiteBase('https://preview.example.com/app')).toBe('https://preview.example.com/app');
  });

  test('resolveSiteBase returns empty string when there is no window and no explicit base', () => {
    const originalWindow = globalThis.window;
    try {
      globalThis.window = undefined;
      expect(resolveSiteBase()).toBe('');
    } finally {
      globalThis.window = originalWindow;
    }
    expect(globalThis.window).toBe(originalWindow);
  });

  test('buildPreviewUrl with an empty base returns a bare scene fragment', () => {
    const scene = createScene({ name: 'Preview Empty Base' });
    const originalWindow = globalThis.window;
    let url;
    try {
      globalThis.window = undefined;
      url = buildPreviewUrl(scene, '');
    } finally {
      globalThis.window = originalWindow;
    }
    expect(url.startsWith('#scene=')).toBe(true);
  });
});