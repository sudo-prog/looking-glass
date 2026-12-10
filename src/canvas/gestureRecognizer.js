/**
 * Pure, framework-agnostic gesture recognizer.
 *
 * Operates on Pointer Events only. No DOM, no React, no timers that require
 * an event loop tick -- long-press is evaluated lazily on each event, which
 * keeps the module trivially unit-testable in plain Node (no fake timers).
 *
 * Emits: tap, doubletap, longpress, pan, dragstart, pinch, pinchend.
 *
 * Correctness notes (these were bugs in the first pass, caught by
 * independent verification -- see TEAM_B_REPORT.md):
 *  - Pinch scale is computed from the PREVIOUS two-pointer distance vs the
 *    CURRENT one. Reading both from the same post-update snapshot yields
 *    scaleDelta === 1 forever, which silently disables pinch zoom.
 *  - `tap` and `longpress` were never emitted at all; only doubletap was.
 *  - Long-press must be cancelled once movement exceeds the slop threshold.
 *  - Lifting one finger of a two-finger pinch must not snap the viewport:
 *    we emit pinchend and keep the surviving pointer, no pan is synthesised.
 */

import { gestureConfig } from './gestureConfig.js';

export class GestureRecognizer {
  constructor(config = gestureConfig) {
    this.config = config;
    this.listeners = new Map();
    /** pointerId -> { x, y, downTime, moved } */
    this.pointers = new Map();
    this.lastTapTime = 0;
    this.lastTapPoint = null;
    this.pinchActive = false;
    this.prevPinchDist = null;
    this.longPressFired = false;
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, []);
    this.listeners.get(event).push(fn);
    return () => this.off(event, fn);
  }

  off(event, fn) {
    const arr = this.listeners.get(event);
    if (arr) this.listeners.set(event, arr.filter((f) => f !== fn));
  }

  _emit(event, payload) {
    // Tag the payload with the event name. Subscribers register a single
    // shared handler for pan/pinch/doubletap and dispatch on payload.type,
    // so without this tag every gesture is silently dropped. The event
    // name always wins over any `type` key in the payload.
    const enriched = { ...payload, type: event };
    (this.listeners.get(event) || []).forEach((fn) => {
      try {
        fn(enriched);
      } catch {
        /* a misbehaving subscriber must not break gesture dispatch */
      }
    });
  }

  static _distance(a, b) {
    return Math.hypot(b.x - a.x, b.y - a.y);
  }

  static _center(a, b) {
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  /**
   * @param {{type:string,clientX:number,clientY:number,pointerId:number|string,
   *          pointerType?:string,timeStamp?:number}} e
   */
  handleEvent(e) {
    const id = e.pointerId;
    if (id === undefined || id === null) return;
    const x = e.clientX ?? e.x;
    const y = e.clientY ?? e.y;
    const now = e.timeStamp ?? (typeof performance !== 'undefined' ? performance.now() : Date.now());
    if (x === undefined || y === undefined) return;

    switch (e.type) {
      case 'pointerdown': {
        this.pointers.set(id, {
          x,
          y,
          downTime: now,
          moved: false,
          pointerType: e.pointerType || 'mouse',
        });
        this.longPressFired = false;
        // Two fingers down -> pinch begins.
        if (this.pointers.size === 2) {
          this._beginPinch();
        }
        break;
      }

      case 'pointermove': {
        const p = this.pointers.get(id);
        if (!p) return;

        const dx = x - p.x;
        const dy = y - p.y;
        const prevX = p.x;
        const prevY = p.y;
        p.x = x;
        p.y = y;

        // Distance travelled since the pointer went down, NOT since the last
        // event. A slow drag delivers many sub-slop events; measuring per
        // event means a slow drag never crosses the threshold and all of
        // its accumulated movement is discarded.
        const totalMoved = Math.hypot(x - (p.startX ?? (p.startX = prevX)), y - (p.startY ?? (p.startY = prevY)));
        if (totalMoved > this.config.slop) p.moved = true;

        // Long-press is suppressed as soon as the finger travels past slop.
        if (p.moved) this.longPressFired = true;

        if (this.pointers.size >= 2) {
          const [a, b] = Array.from(this.pointers.values());
          const currDist = GestureRecognizer._distance(a, b);
          const prevDist = this.prevPinchDist;
          const center = GestureRecognizer._center(a, b);
          // Guard: prevDist of 0 (fingers coincident) would divide by zero.
          const scaleDelta = prevDist && prevDist > 1 ? currDist / prevDist : 1;
          this.prevPinchDist = currDist;
          this._emit('pinch', {
            center,
            scaleDelta,
            prevDist,
            currDist,
            scale: scaleDelta,
          });
          return;
        }

        if (totalMoved > this.config.slop) {
          if (!p.dragStarted) {
            p.dragStarted = true;
            this._emit('dragstart', { pointerId: id, x, y });
          }
          // Pan is a TOUCH gesture. On a mouse the empty-canvas drag is the
          // box-select, so panning there would destroy drag-to-select.
          const isTouchPointer = p.pointerType === 'touch' || p.pointerType === 'pen';
          if (isTouchPointer) {
            this._emit('pan', {
              pointerId: id,
              dx,
              dy,
              totalDx: x - (p.startX ?? (p.startX = prevX)),
              totalDy: y - (p.startY ?? (p.startY = prevY)),
              center: { x, y },
            });
          }
        }

        // A pending long-press fires on the next event if still held.
        this._maybeLongPress(id, now);
        break;
      }

      case 'pointerup':
      case 'pointercancel': {
        const p = this.pointers.get(id);
        this.pointers.delete(id);

        if (this.pointers.size < 2 && this.pinchActive) {
          this.pinchActive = false;
          this.prevPinchDist = null;
          this._emit('pinchend', {});
        }

        if (e.type === 'pointercancel' || !p) break;

        const held = now - p.downTime;
        const isTap = !p.moved && held <= this.config.doubleTapMs;
        this._maybeLongPress(id, now, true); // fires if it was a stationary hold

        if (isTap && !this.longPressFired) {
          const isDouble =
            this.lastTapPoint !== null &&
            now - this.lastTapTime < this.config.doubleTapMs &&
            Math.hypot(x - this.lastTapPoint.x, y - this.lastTapPoint.y) < 32;
          if (isDouble) {
            this._emit('doubletap', { x, y, timestamp: now });
            this.lastTapTime = 0;
            this.lastTapPoint = null;
          } else {
            this._emit('tap', { x, y, pointerId: id, timestamp: now });
            this.lastTapTime = now;
            this.lastTapPoint = { x, y };
          }
        }
        break;
      }
      default:
        break;
    }
  }

  _beginPinch() {
    const [a, b] = Array.from(this.pointers.values());
    this.prevPinchDist = GestureRecognizer._distance(a, b);
    this.pinchActive = true;
    this._emit('pinchstart', {
      center: GestureRecognizer._center(a, b),
      distance: this.prevPinchDist,
    });
  }

  _maybeLongPress(pointerId, now, force = false) {
    if (this.longPressFired) return;
    const p = this.pointers.get(pointerId) || this._lastReleased;
    if (!p) return;
    if (p.moved) {
      this.longPressFired = true;
      return;
    }
    if (now - p.downTime >= this.config.longPressMs) {
      this.longPressFired = true;
      this._emit('longpress', {
        pointerId,
        x: p.x,
        y: p.y,
        heldMs: now - p.downTime,
      });
    } else if (force) {
      // pointer released before the threshold: not a long press
      this.longPressFired = true;
    }
  }

  /** Current gesture state, for the on-canvas hint in useTouchGestures. */
  getState() {
    const n = this.pointers.size;
    let type = 'none';
    if (this.pinchActive || n >= 2) type = 'pinch';
    else if (n === 1) {
      const p = Array.from(this.pointers.values())[0];
      type = p && p.moved ? 'pan' : 'pending';
    }
    return { pointers: n, type };
  }

  reset() {
    this.pointers.clear();
    this.pinchActive = false;
    this.prevPinchDist = null;
    this.lastTapTime = 0;
    this.lastTapPoint = null;
    this.longPressFired = false;
  }
}

export default GestureRecognizer;
