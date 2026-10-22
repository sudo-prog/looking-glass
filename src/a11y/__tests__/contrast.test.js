// src/a11y/__tests__/contrast.test.js
import { describe, it, expect } from 'vitest';
import * as contrast from '../contrast.js';
import contrastDefault from '../contrast.js';

describe('hexToRgb', () => {
  it('parses #rrggbb lowercase', () => {
    expect(contrast.hexToRgb('#ff0000')).toEqual({ r: 255, g: 0, b: 0 });
  });

  it('parses #rrggbb mixed case', () => {
    expect(contrast.hexToRgb('#Ff8800')).toEqual({ r: 255, g: 136, b: 0 });
  });

  it('parses #rgb shorthand by doubling each digit', () => {
    expect(contrast.hexToRgb('#f80')).toEqual({ r: 255, g: 136, b: 0 });
  });

  it('parses shorthand without a leading hash', () => {
    expect(contrast.hexToRgb('abc')).toEqual({ r: 170, g: 187, b: 204 });
  });

  it('parses #rrggbb without a leading hash', () => {
    expect(contrast.hexToRgb('F5F5F5')).toEqual({ r: 245, g: 245, b: 245 });
  });

  it('parses #rrggbbaa and ignores the alpha channel', () => {
    expect(contrast.hexToRgb('#00ff00ff')).toEqual({ r: 0, g: 255, b: 0 });
  });

  it('parses an 8-char hex with alpha and trims to rgb', () => {
    expect(contrast.hexToRgb('#12345678')).toEqual({ r: 18, g: 52, b: 86 });
  });

  it('parses uppercase hex', () => {
    expect(contrast.hexToRgb('#FFFFFF')).toEqual({ r: 255, g: 255, b: 255 });
  });

  it('returns null for non-hex characters', () => {
    expect(contrast.hexToRgb('nope')).toBeNull();
  });

  it('returns null for a length-2 string', () => {
    expect(contrast.hexToRgb('#12')).toBeNull();
  });

  it('returns null for a length-7 string (invalid length)', () => {
    expect(contrast.hexToRgb('#1234567')).toBeNull();
  });

  it('returns null for non-string input (number)', () => {
    expect(contrast.hexToRgb(123456)).toBeNull();
  });

  it('returns null for non-string input (null)', () => {
    expect(contrast.hexToRgb(null)).toBeNull();
  });
});

describe('relativeLuminance', () => {
  it('returns 0 for pure black', () => {
    expect(contrast.relativeLuminance({ r: 0, g: 0, b: 0 })).toBe(0);
  });

  it('returns 1 for pure white', () => {
    expect(contrast.relativeLuminance({ r: 255, g: 255, b: 255 })).toBe(1);
  });

  it('black luminance is exactly 0', () => {
    expect(contrast.relativeLuminance(contrast.hexToRgb('#000000'))).toBeCloseTo(0, 5);
  });

  it('white luminance is exactly 1', () => {
    expect(contrast.relativeLuminance(contrast.hexToRgb('#ffffff'))).toBeCloseTo(1, 5);
  });
});

describe('contrastRatio', () => {
  it('black on white is 21', () => {
    expect(contrast.contrastRatio(contrast.hexToRgb('#000000'), contrast.hexToRgb('#ffffff'))).toBe(21);
  });

  it('white on black is 21 (order independent)', () => {
    expect(contrast.contrastRatio(contrast.hexToRgb('#ffffff'), contrast.hexToRgb('#000000'))).toBe(21);
  });

  it('identical colours are 1', () => {
    expect(contrast.contrastRatio(contrast.hexToRgb('#123456'), contrast.hexToRgb('#123456'))).toBe(1);
  });

  // Mid-grey #808080 (128,128,128) vs black.
  // Each channel: 128/255 = 0.50196 > 0.03928, so linearize: ((v+0.055)/1.055)^2.4.
  // L(grey) = 0.2158605..., L(black) = 0.
  // ratio = (0.2158605 + 0.05) / (0 + 0.05) = 0.2658605 / 0.05 = 5.3172 -> 5.32.
  it('mid-grey #808080 on black is ~5.32 (hand-computed)', () => {
    expect(contrast.contrastRatio(contrast.hexToRgb('#808080'), contrast.hexToRgb('#000000'))).toBe(5.32);
  });
});

describe('wcagLevel', () => {
  it('normal text at 7.0 is AAA', () => {
    expect(contrast.wcagLevel(7.0)).toBe('AAA');
  });

  it('normal text boundary 4.5 is AA', () => {
    expect(contrast.wcagLevel(4.5)).toBe('AA');
  });

  it('normal text below 4.5 is fail', () => {
    expect(contrast.wcagLevel(4.49)).toBe('fail');
  });

  it('large text boundary 3.0 is AA-large', () => {
    expect(contrast.wcagLevel(3.0, true)).toBe('AA-large');
  });

  it('large text 4.5 is AAA', () => {
    expect(contrast.wcagLevel(4.5, true)).toBe('AAA');
  });

  it('large text below 3.0 is fail', () => {
    expect(contrast.wcagLevel(2.99, true)).toBe('fail');
  });
});

describe('evaluatePair', () => {
  it('documents the real failing theme pair #D71921 on #0A0A0A', () => {
    const result = contrast.evaluatePair('#D71921', '#0A0A0A');
    expect(result.ratio).toBe(3.82);
    expect(result.level).toBe('fail');
    expect(result.passesAA).toBe(false);
    expect(result.passesAAA).toBe(false);
  });

  it('#F5F5F5 on #0A0A0A passes AA', () => {
    const result = contrast.evaluatePair('#F5F5F5', '#0A0A0A');
    expect(result.passesAA).toBe(true);
    expect(result.ratio).toBe(18.16);
    expect(result.level).toBe('AAA');
  });

  it('returns the fail shape and never throws on invalid foreground', () => {
    const result = contrast.evaluatePair('nope', '#000000');
    expect(result).toEqual({ ratio: 0, level: 'fail', passesAA: false, passesAAA: false });
  });

  it('returns the fail shape and never throws on invalid background', () => {
    expect(() => contrast.evaluatePair('#ffffff', '#zzz')).not.toThrow();
    expect(contrast.evaluatePair('#ffffff', '#zzz')).toEqual({
      ratio: 0,
      level: 'fail',
      passesAA: false,
      passesAAA: false,
    });
  });

  it('never throws when both inputs are invalid', () => {
    expect(() => contrast.evaluatePair(null, undefined)).not.toThrow();
    expect(contrast.evaluatePair(null, undefined)).toEqual({
      ratio: 0,
      level: 'fail',
      passesAA: false,
      passesAAA: false,
    });
  });
});

describe('default export', () => {
  it('exposes all five functions as keys', () => {
    expect(Object.keys(contrastDefault).sort()).toEqual(
      ['contrastRatio', 'evaluatePair', 'hexToRgb', 'relativeLuminance', 'wcagLevel'],
    );
  });
});
