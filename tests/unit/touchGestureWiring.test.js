/**
 * Touch-gesture stack wiring regression tests.
 *
 * These are SOURCE-TEXT assertions — they read the owning source files and
 * assert string patterns so a future regression that deletes a comment, comment
 * block, effect, or hook call fails loudly. They are NOT render tests.
 */

import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(__dirname, '..', '..');
const CANVAS = path.join(ROOT, 'src', 'canvas', 'Canvas.jsx');
const HOOK = path.join(ROOT, 'src', 'hooks', 'useTouchGestures.js');
const APP = path.join(ROOT, 'src', 'components', 'App.jsx');
const VERSION_AUTOSAVE = path.join(ROOT, 'src', 'history', 'versionAutosave.js');

function read(p) {
  return fs.readFileSync(p, 'utf8');
}

describe('touch-gesture stack wiring', () => {
  const canvasSrc = read(CANVAS);
  const hookSrc = read(HOOK);
  const appSrc = read(APP);

  describe('src/canvas/Canvas.jsx', () => {
    it('imports and calls useTouchGestures', () => {
      expect(canvasSrc).toContain('useTouchGestures');
    });

    it('restores the transformRef sync useEffect', () => {
      expect(canvasSrc).toContain('transformRef.current = transform');
    });

    it('restores the MOBILE-UI-STANDARD L-1/L-4 comment in the viewport style', () => {
      const flat = canvasSrc.replace(/\s+/g, ' ');
      expect(flat).toContain('MOBILE-UI-STANDARD L-1/L-4: guarantee the canvas container can never');
      expect(flat).toContain('overflow:hidden ancestor');
      expect(flat).toContain('sanctioned infinite-canvas pattern');
      expect(canvasSrc).toContain('minWidth: 0,');
    });

    it('restores the docked-toolbar overflow block (MOBILE-UI-STANDARD (2))', () => {
      const flat = canvasSrc.replace(/\s+/g, ' ');
      expect(flat).toContain('MOBILE-UI-STANDARD (2): the wide SelectionToolbar (color/stack/');
      expect(canvasSrc).toContain('overflowX: \'auto\'');
      expect(canvasSrc).toContain('WebkitOverflowScrolling: \'touch\'');
    });

    it('reports applyPan/onViewportChange bookkeeping', () => {
      expect(canvasSrc.match(/onViewportChange\(newTransform\)/g).length).toBeGreaterThanOrEqual(2);
      expect(canvasSrc).toContain('applyPan');
      expect(canvasSrc).toContain('setTransform(newTransform)');
      expect(canvasSrc).toContain('lastExternalViewport.current = newTransform');
      expect(canvasSrc).toContain('isInternalChange.current = true');
    });

    it('lets pan win over box-select in applyPan (clears the selection box)', () => {
      expect(canvasSrc).toContain('isBoxSelecting.current = false;');
      expect(canvasSrc).toContain('if (!isBoxSelecting.current) return;');
      expect(canvasSrc).not.toContain('if (isBoxSelecting.current) return;');
    });

    it('declares lastExternalViewport/isInternalChange above engineOptions', () => {
      const lastIdx = canvasSrc.indexOf('const lastExternalViewport');
      const internalIdx = canvasSrc.indexOf('const isInternalChange');
      const engineIdx = canvasSrc.indexOf('const engineOptions = useMemo');
      expect(lastIdx).toBeGreaterThan(-1);
      expect(internalIdx).toBeGreaterThan(-1);
      expect(lastIdx).toBeLessThan(engineIdx);
      expect(internalIdx).toBeLessThan(engineIdx);
    });

    it('useMemo deps include onViewportChange', () => {
      expect(canvasSrc).toContain('}, [onViewportChange]);');
    });

    it('uses transformRef.current in applyPan (not a stale closure)', () => {
      expect(canvasSrc).toContain('const t = transformRef.current;');
    });

    it('ends with a trailing newline', () => {
      expect(canvasSrc.endsWith('\n')).toBe(true);
    });
  });

  describe('src/hooks/useTouchGestures.js', () => {
    it('handles doubletap and reads payload.x / payload.y', () => {
      expect(hookSrc).toContain("case 'doubletap':");
      expect(hookSrc).toContain('payload.x');
      expect(hookSrc).toContain('payload.y');
    });

    it('calls all three engineOptions callbacks', () => {
      expect(hookSrc).toContain('engineOptions.applyPan');
      expect(hookSrc).toContain('engineOptions.applyPinch');
      expect(hookSrc).toContain('engineOptions.applyDoubleTapZoom');
    });
  });

  describe('src/components/App.jsx (snapshot autosave)', () => {
    it('wires createAutosave', () => {
      expect(appSrc).toContain('createAutosave');
    });

    it('pauses capture while the tab is hidden via visibilitychange', () => {
      expect(appSrc).toContain('visibilitychange');
    });
  });

  describe('src/history/versionAutosave.js', () => {
    it('uses the DEFAULT_INTERVAL_MS 30000', () => {
      expect(read(VERSION_AUTOSAVE)).toContain('30000');
    });
  });
});
