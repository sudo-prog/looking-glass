import { describe, it, expect } from 'vitest';
import { buildSceneFromPage, pickPrioritySvgs, summarizeForToast } from '../../src/lib/scenes/sceneUrlImport.js';
import { validateScene } from '../../src/lib/sceneSchema.js';

const svgWithPath = '<svg viewBox="0 0 100 100"><title>Circle</title><path d="M50 10 A40 40 0 1 1 50 90" fill="blue"/></svg>';
const svgWithLabel = '<svg viewBox="0 0 100 100" aria-label="Square"><rect x="0" y="0" width="100" height="100"/></svg>';

describe('sceneUrlImport', () => {
  describe('pickPrioritySvgs', () => {
    it('orders svgs with path data first, then by segment count', () => {
      const svgs = [
        svgWithLabel,                                             // no path, label only
        svgWithPath,                                              // has path, 2 segments
        '<svg><path d="M0 0 L10 10 M20 20 L30 30 M40 40 L50 50"/></svg>', // 3 segments
      ];
      const result = pickPrioritySvgs(svgs, 3);
      expect(result).toHaveLength(3);
      // SVG with path data should come first
      expect(result[0].hasPath).toBe(true);
      // The one with no path should be last
      expect(result[result.length - 1].hasPath).toBe(false);
    });

    it('caps at the limit (default 8)', () => {
      const many = Array.from({ length: 20 }, (_, i) =>
        `<svg><path d="M${i} ${i} L${i + 1} ${i + 1}"/></svg>`
      );
      const result = pickPrioritySvgs(many, 8);
      expect(result).toHaveLength(8);
    });

    it('returns empty array for non-array input', () => {
      expect(pickPrioritySvgs(null, 8)).toHaveLength(0);
      expect(pickPrioritySvgs(undefined, 8)).toHaveLength(0);
    });
  });

  describe('buildSceneFromPage', () => {
    it('produces path elements from SVGs with path data', () => {
      const payload = {
        pageUrl: 'https://example.com',
        title: 'Example',
        description: 'Example description',
        imageUrl: '',
        faviconUrl: '',
        svgs: [svgWithPath, '<svg><path d="M0 0 L100 100"/></svg>'],
      };
      const scene = buildSceneFromPage(payload);

      expect(scene).toBeDefined();
      expect(scene.name).toBe('Example');
      // Both svgs have path data, so both should be 'path' elements
      const pathElements = scene.elements.filter((el) => el.kind === 'path');
      expect(pathElements.length).toBeGreaterThanOrEqual(2);
      pathElements.forEach((el) => {
        expect(typeof el.props.d).toBe('string');
        expect(el.props.d.length).toBeGreaterThan(0);
      });
    });

    it('produces text elements for svgs without path data', () => {
      const payload = {
        pageUrl: 'https://example.com',
        title: 'No Path Page',
        description: '',
        imageUrl: '',
        faviconUrl: '',
        svgs: [svgWithLabel],
      };
      const scene = buildSceneFromPage(payload);

      expect(scene.elements.length).toBeGreaterThanOrEqual(1);
      const textElement = scene.elements.find((el) => el.kind === 'text');
      expect(textElement).toBeDefined();
      expect(textElement.props.content).toBe('Square');
    });

    it('falls back to title + description when no SVGs are present', () => {
      const payload = {
        pageUrl: 'https://example.com',
        title: 'Fallback Page',
        description: 'A page without SVGs',
        imageUrl: '',
        faviconUrl: '',
        svgs: [],
      };
      const scene = buildSceneFromPage(payload);

      expect(scene).toBeDefined();
      // Should have rect + text elements (not path)
      const kinds = scene.elements.map((el) => el.kind);
      expect(kinds).toContain('rect');
      expect(kinds).toContain('text');
      expect(kinds).not.toContain('path');
    });

    it('result passes validateScene()', () => {
      const payload = {
        pageUrl: 'https://example.com',
        title: 'Valid Page',
        description: 'Valid description',
        imageUrl: '',
        faviconUrl: '',
        svgs: [svgWithPath, svgWithLabel],
      };
      const scene = buildSceneFromPage(payload);
      const result = validateScene(scene);
      expect(result.ok).toBe(true);
    });

    it('caps element count at 12', () => {
      const manySvgs = Array.from({ length: 20 }, (_, i) =>
        `<svg><path d="M${i} ${i} L${i + 10} ${i + 10}"/></svg>`
      );
      const payload = {
        pageUrl: 'https://example.com',
        title: 'Many SVGs',
        description: '',
        imageUrl: '',
        faviconUrl: '',
        svgs: manySvgs,
      };
      const scene = buildSceneFromPage(payload);
      expect(scene.elements.length).toBeLessThanOrEqual(12);
    });

    it('handles malformed / null input without throwing', () => {
      // null
      let scene = buildSceneFromPage(null);
      expect(scene).toBeDefined();
      expect(validateScene(scene).ok).toBe(true);

      // undefined
      scene = buildSceneFromPage(undefined);
      expect(scene).toBeDefined();
      expect(validateScene(scene).ok).toBe(true);

      // empty object
      scene = buildSceneFromPage({});
      expect(scene).toBeDefined();
      expect(scene.elements).toBeInstanceOf(Array);
      expect(validateScene(scene).ok).toBe(true);

      // svgs is not an array
      scene = buildSceneFromPage({ title: 'X', svgs: 'not-an-array' });
      expect(scene).toBeDefined();
      expect(validateScene(scene).ok).toBe(true);
    });

    it('respects the name option override', () => {
      const scene = buildSceneFromPage({ title: 'Original', svgs: [] }, { name: 'Custom Name' });
      expect(scene.name).toBe('Custom Name');
    });

    it('skips oversized svg blocks (> 64 KB)', () => {
      const hugeSvg = '<svg>' + 'x'.repeat(70000) + '</svg>'; // well over 64 KB
      const payload = { title: 'Big', svgs: [hugeSvg, svgWithPath] };
      const scene = buildSceneFromPage(payload);
      // The huge svg should be filtered out, so only svgWithPath remains
      expect(scene.elements.length).toBeLessThanOrEqual(1);
      const pathElement = scene.elements.find((el) => el.kind === 'path');
      expect(pathElement).toBeDefined();
    });
  });

  describe('summarizeForToast', () => {
    it('returns a useful summary string', () => {
      const scene = buildSceneFromPage({ title: 'Hello World', svgs: [] });
      const summary = summarizeForToast(scene);
      expect(summary).toContain('Hello World');
      expect(summary).toContain('element');
    });

    it('handles null / empty scene gracefully', () => {
      expect(summarizeForToast(null)).toBe('Imported scene');
      expect(summarizeForToast({})).toBe('Imported scene');
    });
  });
});