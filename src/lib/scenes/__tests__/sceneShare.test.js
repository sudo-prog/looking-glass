// src/lib/scenes/__tests__/sceneShare.test.js
import { textToBase64Url, base64UrlToText, encodeScene, decodeScene, buildShareUrl, readSceneFromUrl } from '../sceneShare.js';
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