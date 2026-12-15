/**
 * LOOKING GLASS — Bottom Sheet
 *
 * BUG FIXES applied:
 *   1. Snap points were inverted — peek:15 made the sheet nearly fullscreen.
 *      Corrected: peek≈85vh from top (sheet shows ~15vh), default≈50vh, full≈10vh.
 *   2. Position uses CSS `transform: translateY()` instead of `top: ${y}%`.
 *      `top` + `bottom: 0` caused the sheet to stretch; transform moves without resize.
 *   3. Close threshold: was `currentY > peek + 10 = 25` which closed at default(50).
 *      Now closes when dragged below the peek snap point (i.e. mostly off screen).
 *   4. Drag delta calculation: used (deltaY / window.innerHeight * 100) which worked
 *      only in viewport-percent space. Converted to translateY px space for accuracy.
 */
import React, {
  useEffect, useRef, useState, useCallback,
} from 'react';
import { createPortal } from 'react-dom';

// translateY values as % of window.innerHeight:
//   FULL  = 10vh from top  (almost fully open)
//   HALF  = 50vh from top  (half open)
//   PEEK  = 82vh from top  (peeking at bottom)
//   CLOSE = 105vh          (off screen)
const SNAP = {
  full:    0.10,
  half:    0.50,
  peek:    0.82,
  // Content-sized: sheet is short, so anchor it at the bottom with no
  // translateY offset. Any viewport-fraction snap (half/peek) would push a
  // short sheet mostly or entirely off-screen.
  content: 0,
};
const CLOSE_THRESHOLD = 0.92; // if dragged below this, close
// A content-sized sheet is only as tall as its content, so a downward drag
// of this fraction of the viewport is already a deliberate dismiss swipe.
const CONTENT_CLOSE_THRESHOLD = 0.30;

export function BottomSheet({ isOpen, onClose, snap = 'half', registerClose, children }) {
  const sheetRef    = useRef(null);
  const [yFrac, setYFrac] = useState(1.05); // 1.05 = off-screen initially
  const isDragging      = useRef(false);
  const dragStartY      = useRef(0);
  const dragStartFrac   = useRef(0);

  const targetFrac = SNAP[snap] ?? SNAP.half;
  const isContent  = snap === 'content';

  // ── Animate open ────────────────────────────────────────
  useEffect(() => {
    if (isOpen) {
      // Let render complete at off-screen position, then animate to target
      requestAnimationFrame(() => setYFrac(targetFrac));
    }
  }, [isOpen, targetFrac]);

  // ── Close ────────────────────────────────────────────────
  const handleClose = useCallback(() => {
    setYFrac(1.05);
    setTimeout(onClose, 260);
  }, [onClose]);

  // Let callers close through this lifecycle (animate out, then onClose)
  // instead of unmounting us mid-animation via onClose directly.
  useEffect(() => {
    registerClose?.(handleClose);
    return () => registerClose?.(null);
  }, [handleClose, registerClose]);

  // ── Drag handle ──────────────────────────────────────────
  const handlePointerDown = useCallback((e) => {
    isDragging.current    = true;
    dragStartY.current    = e.clientY;
    dragStartFrac.current = yFrac;
    e.target.setPointerCapture?.(e.pointerId);
  }, [yFrac]);

  const handlePointerMove = useCallback((e) => {
    if (!isDragging.current) return;
    const deltaFrac = (e.clientY - dragStartY.current) / window.innerHeight;
    const newFrac   = Math.max(SNAP.full - 0.05, dragStartFrac.current + deltaFrac);
    setYFrac(newFrac);
  }, []);

  const handlePointerUp = useCallback(() => {
    if (!isDragging.current) return;
    isDragging.current = false;

    if (isContent) {
      // Content-sized: no viewport-fraction snap points apply — a short
      // sheet sits whole at the bottom. Dismiss only on a real downward
      // swipe, otherwise settle back to translateY(0) fully visible.
      if (yFrac >= CONTENT_CLOSE_THRESHOLD) {
        handleClose();
        return;
      }
      setYFrac(0);
      return;
    }

    if (yFrac >= CLOSE_THRESHOLD) {
      handleClose();
      return;
    }

    // Snap to nearest defined snap point (content excluded: it is 0-offset,
    // only meaningful as a resting anchor, not a drag destination)
    const points  = [SNAP.full, SNAP.half, SNAP.peek];
    const closest = points.reduce((prev, curr) =>
      Math.abs(curr - yFrac) < Math.abs(prev - yFrac) ? curr : prev
    );
    setYFrac(closest);
  }, [yFrac, handleClose, isContent]);

  // ── Escape key ───────────────────────────────────────────
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e) => { if (e.key === 'Escape') handleClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, handleClose]);

  if (!isOpen) return null;

  const translateY = `${yFrac * 100}dvh`;

  return createPortal(
    <div
      className="bottom-sheet-overlay"
      onClick={handleClose}
      style={{ position: 'fixed', inset: 0, zIndex: 'var(--z-bottom-sheet, 500)', background: `rgba(0,0,0,${Math.max(0, 0.50 - yFrac * 0.40)})` }}
    >
      <div
        ref={sheetRef}
        className="bottom-sheet glass-surface"
        style={{
          position:   'fixed',
          left:       0,
          right:      0,
          bottom:     0,
          // Respect device safe-area so sheet content isn't hidden behind the home
          // indicator or clipped by top/side insets (notched devices, landscape phones)
          paddingTop:    'env(safe-area-inset-top, 0px)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          paddingLeft:   'env(safe-area-inset-left, 0px)',
          paddingRight:  'env(safe-area-inset-right, 0px)',
          // Use transform instead of top so bottom:0 doesn't stretch the element
          transform:  `translateY(${translateY})`,
          transition: isDragging.current
            ? 'none'
            : 'transform 280ms cubic-bezier(0.32,0.72,0,1)',
          borderRadius: 'var(--radius-2xl) var(--radius-2xl) 0 0',
          maxHeight:    '92dvh',
          overflowY:    'auto',
        }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div
          className="bottom-sheet__handle min-h-[44px]"
          style={{ width: 48, height: 48, minWidth: 48, minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto', background: 'transparent', cursor: 'grab', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <div style={{ width: 36, height: 4, background: 'rgba(255,255,255,0.20)', borderRadius: 2 }} />
        </div>
        <div className="bottom-sheet__content overflow-x-auto flex-wrap">{children}</div>
      </div>
    </div>,
    document.body
  );
}