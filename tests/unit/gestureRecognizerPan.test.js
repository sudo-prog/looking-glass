/**
 * Behavioural test for GestureRecognizer pan emission.
 *
 * A slow drag delivers many pointermove events, each under the slop
 * threshold. The recognizer must emit 'pan' once the CUMULATIVE travel
 * from pointerdown exceeds slop, with totalDx/totalDy reflecting that
 * cumulative travel — not just the last sub-slop step.
 */

import { GestureRecognizer } from '../../src/canvas/gestureRecognizer.js';

const SLOP = 5;

function down(recognizer, x, y, timeStamp = 0, pointerType = 'touch', pointerId = 1) {
  recognizer.handleEvent({
    type: 'pointerdown',
    pointerId,
    clientX: x,
    clientY: y,
    timeStamp,
    pointerType,
  });
}

function move(recognizer, x, y, timeStamp = 10, pointerType = 'touch', pointerId = 1) {
  recognizer.handleEvent({
    type: 'pointermove',
    pointerId,
    clientX: x,
    clientY: y,
    timeStamp,
    pointerType,
  });
}

describe('GestureRecognizer cumulative pan', () => {
  it('emits pan for a slow drag of sub-slop steps accumulating past slop', () => {
    const recognizer = new GestureRecognizer();
    const pans = [];
    recognizer.on('pan', (payload) => pans.push(payload));

    down(recognizer, 0, 0);
    // Each 2px step is under the 5px slop; after 5 steps travel is 10px.
    for (let i = 1; i <= 5; i += 1) move(recognizer, i * 2, i);

    expect(pans.length).toBeGreaterThan(0);
    const last = pans[pans.length - 1];
    expect(last.totalDx).toBe(10);
    expect(last.totalDy).toBe(5);
    // The per-event delta of the final step is still just 2px.
    expect(last.dx).toBe(2);
    expect(last.dy).toBe(1);
  });

  it('does not emit pan when total travel stays under slop', () => {
    const recognizer = new GestureRecognizer();
    const pans = [];
    recognizer.on('pan', (payload) => pans.push(payload));

    down(recognizer, 0, 0);
    move(recognizer, 2, 0);
    move(recognizer, 4, 0); // cumulative 4px, still under the 5px slop

    expect(pans).toHaveLength(0);
  });

  it('pins slop to gestureConfig so the assertions above mean threshold', () => {
    expect(new GestureRecognizer().config.slop).toBe(SLOP);
  });

  // The following cases pin the dispatch contract that useTouchGestures
  // relies on: one shared handler switches on payload.type, so every
  // emitted payload must carry its event name in `type`.
  it("tags the emitted pan payload with type === 'pan'", () => {
    const recognizer = new GestureRecognizer();
    const pans = [];
    recognizer.on('pan', (payload) => pans.push(payload));

    down(recognizer, 0, 0);
    move(recognizer, 20, 0);

    expect(pans.length).toBeGreaterThan(0);
    expect(pans[0].type).toBe('pan');
  });

  it('does not emit pan for a mouse pointer but does for touch', () => {
    const mouseRecognizer = new GestureRecognizer();
    const mousePans = [];
    mouseRecognizer.on('pan', (payload) => mousePans.push(payload));
    down(mouseRecognizer, 0, 0, 0, 'mouse');
    move(mouseRecognizer, 60, 40, 10, 'mouse');
    expect(mousePans).toHaveLength(0);

    const touchRecognizer = new GestureRecognizer();
    const touchPans = [];
    touchRecognizer.on('pan', (payload) => touchPans.push(payload));
    down(touchRecognizer, 0, 0, 0, 'touch');
    move(touchRecognizer, 60, 40, 10, 'touch');
    expect(touchPans.length).toBeGreaterThan(0);
    expect(touchPans[0].type).toBe('pan');
  });

  it("tags the emitted pinch payload with type === 'pinch'", () => {
    const recognizer = new GestureRecognizer();
    const pinches = [];
    recognizer.on('pinch', (payload) => pinches.push(payload));

    down(recognizer, 0, 0, 0, 'touch', 1);
    down(recognizer, 100, 0, 0, 'touch', 2);
    move(recognizer, 150, 0, 10, 'touch', 2);

    expect(pinches.length).toBeGreaterThan(0);
    expect(pinches[0].type).toBe('pinch');
  });
});
