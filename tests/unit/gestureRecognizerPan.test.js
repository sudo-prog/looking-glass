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

function down(recognizer, x, y, timeStamp = 0) {
  recognizer.handleEvent({
    type: 'pointerdown',
    pointerId: 1,
    clientX: x,
    clientY: y,
    timeStamp,
  });
}

function move(recognizer, x, y, timeStamp = 10) {
  recognizer.handleEvent({
    type: 'pointermove',
    pointerId: 1,
    clientX: x,
    clientY: y,
    timeStamp,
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
});
