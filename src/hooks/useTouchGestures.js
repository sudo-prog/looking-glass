/**
 * Hook that wires up pointer events on a ref to a mobile touch gesture
 * recognizer and forwards the events to a TouchGestureEngine instance.
 * It also exposes a very small UI hint state for the host component.
 */

import { useLayoutEffect, useRef, useState } from 'react';
import GestureRecognizer from '../canvas/gestureRecognizer.js';
import { gestureConfig } from '../canvas/gestureConfig.js';

export function useTouchGestures(ref, engineOptions) {
  const [state, setState] = useState({
    isGesturing: false,
    gestureType: null,
    hint: null,
  });
  const recognizerRef = useRef(null);

  useLayoutEffect(() => {
    if (!ref.current) return;
    const el = ref.current;
    // Ensure touch-action none for multi‑touch
    el.style.touchAction = 'none';
    recognizerRef.current = new GestureRecognizer();
    const recognizer = recognizerRef.current;
    // Helper to map recognizer events to engine
    const onGesture = (payload) => {
      switch (payload.type) {
        case 'pan':
          engineOptions.applyPan(payload.dx, payload.dy);
          break;
        case 'pinch':
          engineOptions.applyPinch(payload.center, payload.scaleDelta);
          break;
        case 'doubletap': {
          const center = payload.center || { x: payload.x, y: payload.y };
          engineOptions.applyDoubleTapZoom(center);
          break;
        }
        default:
          break;
      }
      setState((prev) => (
        prev.isGesturing && prev.gestureType === payload.type && prev.hint === payload.hint
          ? prev
          : { isGesturing: true, gestureType: payload.type, hint: payload.hint }
      ));
    };
    recognizer.on('pan', onGesture);
    recognizer.on('pinch', onGesture);
    recognizer.on('doubletap', onGesture);

    const handler = (e) => recognizer.handleEvent(e);
    el.addEventListener('pointerdown', handler);
    el.addEventListener('pointermove', handler);
    el.addEventListener('pointerup', handler);
    el.addEventListener('pointercancel', handler);

    return () => {
      el.removeEventListener('pointerdown', handler);
      el.removeEventListener('pointermove', handler);
      el.removeEventListener('pointerup', handler);
      el.removeEventListener('pointercancel', handler);
      setState({ isGesturing: false, gestureType: null, hint: null });
    };
  }, [ref, engineOptions]);

  return state;
}

