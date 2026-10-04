/**
 * Gesture configuration used by the mobile gesture engine.
 *
 * Numbers are derived from the desktop ZoomManager and DragManager
 * implementations in `src/canvas/ZoomManager.js` and `src/canvas/DragManager.js`.
 * The values are purposely explicit so other teams can reference them.
 */
export const gestureConfig = {
  // Zoom limits matching ZoomManager.js (`min`, `max`)
  minScale: 0.1,
  maxScale: 3.0,
  // Visible pinch gesture scaling factor – the desktop implementation
  // increases or decreases scale by 10% per step.
  pinchZoomStep: 0.1,
  // Long-press duration in ms (500 ms per Rebuild Spec §1.2)
  longPressMs: 500,
  // Double-tap debounce threshold
  doubleTapMs: 300,
  // Movement past this threshold turns a tap into a pan (px)
  slop: 5,
};

export default gestureConfig;
