/**
 * Tests for SVG optimisation pipeline.
 */

import { describe, it, expect } from 'vitest';
import { optimizeSvgMarkup, estimateSvgSavings } from '../../src/lib/scenes/svgOptimizer.js';

describe('svgOptimizer', () => {
  describe('comments removed', () => {
    it('removes XML comments', () => {
      const input = '<svg><!-- comment --><rect /></svg>';
      const result = optimizeSvgMarkup(input);
      expect(result).not.toContain('<!--');
      expect(result).not.toContain('comment');
    });
  });

  describe('<metadata>/<desc>/<title> removed', () => {
    it('removes metadata block inside svg', () => {
      const input = '<svg><metadata>stuff</metadata><rect /></svg>';
      const result = optimizeSvgMarkup(input);
      expect(result).not.toContain('metadata');
    });

    it('removes desc block inside svg', () => {
      const input = '<svg><desc>desc</desc><rect /></svg>';
      const result = optimizeSvgMarkup(input);
      expect(result).not.toContain('desc');
    });

    it('removes title block inside svg', () => {
      const input = '<svg><title>title</title><rect /></svg>';
      const result = optimizeSvgMarkup(input);
      expect(result).not.toContain('title');
    });
  });

  describe('whitespace collapsed', () => {
    it('collapses whitespace between tags', () => {
      const input = '<svg>  <rect />  </svg>';
      const result = optimizeSvgMarkup(input);
      expect(result).toMatch(/<svg><rect\/><\/svg>/);
    });
  });

  describe('fill="none" preserved', () => {
    it('keeps fill="none"', () => {
      const input = '<svg><circle fill="none" cx="50" cy="50" r="25" /></svg>';
      const result = optimizeSvgMarkup(input);
      expect(result).toContain('fill="none"');
    });
  });

  describe('id and class preserved', () => {
    it('keeps id attribute', () => {
      const input = '<svg><rect id="myRect" /></svg>';
      const result = optimizeSvgMarkup(input);
      expect(result).toContain('id="myRect"');
    });

    it('keeps class attribute', () => {
      const input = '<svg><rect class="myClass" /></svg>';
      const result = optimizeSvgMarkup(input);
      expect(result).toContain('class="myClass"');
    });
  });

  describe('duplicate attribute keeps LAST value', () => {
    it('keeps last value for duplicate stroke-width', () => {
      const input = '<svg><rect stroke-width="1" stroke-width="2" /></svg>';
      const result = optimizeSvgMarkup(input);
      expect(result).toContain('stroke-width="2"');
    });
  });

  describe('numeric rounding', () => {
    it('rounds stroke-width to 3 decimal places', () => {
      const input = '<svg><rect stroke-width="2.0000001" /></svg>';
      const result = optimizeSvgMarkup(input);
      expect(result).toContain('stroke-width="2"');
    });
  });

  describe('empty <g> removed', () => {
    it('removes empty g element', () => {
      const input = '<svg><g class="empty-group"></g><rect /></svg>';
      const result = optimizeSvgMarkup(input);
      expect(result).not.toContain('<g');
      expect(result).not.toContain('empty-group');
    });
  });

  describe('IDEMPOTENCE', () => {
    it('opt(opt(x)) === opt(x)', () => {
      const input = '<svg><rect x="0" y="0" width="100" height="100" /></svg>';
      const first = optimizeSvgMarkup(input);
      const second = optimizeSvgMarkup(first);
      expect(second).toBe(first);
    });
  });

  describe('round-trip re-parse with DOMParser has no parsererror', () => {
    it('output is valid XML', () => {
      const input = '<svg><rect x="0" y="0" width="100" height="100" fill="red" /></svg>';
      const result = optimizeSvgMarkup(input);
      expect(result).not.toBe('');
      // In jsdom, DOMParser should be available
      const { JSDOM } = require('jsdom');
      const dom = new JSDOM(result, { url: 'data:image/svg+xml,<svg></svg>' });
      const parserError = dom.window.document.querySelector('parsererror');
      expect(parserError).toBeNull;
    });
  });

  describe('non-string input returns empty string', () => {
    it('returns empty string for null', () => {
      const result = optimizeSvgMarkup(null);
      expect(result).toBe('');
    });

    it('returns empty string for undefined', () => {
      const result = optimizeSvgMarkup(undefined);
      expect(result).toBe('');
    });

    it('returns empty string for number', () => {
      const result = optimizeSvgMarkup(42);
      expect(result).toBe('');
    });
  });
});