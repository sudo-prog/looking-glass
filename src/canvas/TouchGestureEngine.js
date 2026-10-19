/**
 * State‑ful adapter that binds the pure GestureRecognizer to the
 * existing CanvasEngine transform math (world ↔ screen).
 *
 * The engine exposes methods used by the hook to apply the standard
 * pan/zoom behaviours. All calculations are identical to the
 * desktop – `panTo`, `zoomTo`, etc.
 */

import { gestureConfig } from './gestureConfig.js';

export class TouchGestureEngine {
  constructor(engine) {
    this.engine = engine; // instance of CanvasEngine
    // expose current vp state
    this.vp = { x: 0, y: 0, scale: 1 };
    this._updateFromEngine();
  }

  _updateFromEngine() {
    const { x, y, scale } = this.engine.state;
    this.vp.x = x; this.vp.y = y; this.vp.scale = scale;
  }

  /**
   * Apply a pinch gesture around `center` (screen coordinates) with
   * a multiplicative `scaleDelta`. The result matches the desktop
   * engine's `zoomTo` logic.
   */
  applyPinch(center, scaleDelta) {
    const newScale = Math.min(gestureConfig.maxScale, Math.max(gestureConfig.minScale, this.vp.scale * scaleDelta));
    const cx = center.x;
    const cy = center.y;
    const newX = cx - (cx - this.vp.x) * (newScale / this.vp.scale);
    const newY = cy - (cy - this.vp.y) * (newScale / this.vp.scale);
    this.vp.x = newX;
    this.vp.y = newY;
    this.vp.scale = newScale;
    this._apply();
  }

  applyPan(dx, dy) {
    this.vp.x += dx;
    this.vp.y += dy;
    this._apply();
  }

  /**
   * Double‑tap normally toggles between a default zoom level (1) and a
   * zoomed state (like desktop). For simplicity we toggle between scale
   * 1 and a 1.5× zoom centered on the tap.
   */
  applyDoubleTapZoom(center) {
    const targetScale = this.vp.scale === 1 ? 1.5 : 1;
    if (targetScale === this.vp.scale) return;
    const newScale = Math.min(gestureConfig.maxScale, Math.max(gestureConfig.minScale, targetScale));
    const cx = center.x;
    const cy = center.y;
    const newX = cx - (cx - this.vp.x) * (newScale / this.vp.scale);
    const newY = cy - (cy - this.vp.y) * (newScale / this.vp.scale);
    this.vp.x = newX;
    this.vp.y = newY;
    this.vp.scale = newScale;
    this._apply();
  }

  _apply() {
    // Sync back to the underlying engine
    this.engine.state.x = this.vp.x;
    this.engine.state.y = this.vp.y;
    this.engine.state.scale = this.vp.scale;
    this.engine._applyTransform();
  }
}

export default TouchGestureEngine;
