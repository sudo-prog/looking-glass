/**
 * Tests for the mobile SelectionActionMenu bottom sheet.
 *
 * Regression coverage for two blockers:
 *  1. The short action sheet must sit fully visible at the bottom
 *     (translateY(0)) — a viewport-fraction snap like "half" translated it
 *     50dvh down, mostly off-screen and untappable.
 *  2. The desktop outside-click effect must not run on narrow screens,
 *     where it called onClose directly and swallowed the action tap.
 */
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { SelectionActionMenu } from '../CanvasContextMenu.jsx';

function setWidth(width) {
  Object.defineProperty(window, 'innerWidth', {
    value: width, configurable: true, writable: true,
  });
}

describe('SelectionActionMenu on a narrow (mobile) screen', () => {
  beforeEach(() => {
    setWidth(375);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb();
      return 0;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('anchors the short sheet at translateY(0), fully visible', () => {
    render(
      <SelectionActionMenu x={10} y={10} count={3} onClose={() => {}} onAction={() => {}} />,
    );

    const sheet = document.querySelector('.bottom-sheet');
    expect(sheet).not.toBeNull();
    expect(sheet.style.transform).toBe('translateY(0dvh)');
  });

  test('an outside tap closes via the sheet, without firing an action', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const onAction = vi.fn();
    render(
      <SelectionActionMenu x={10} y={10} count={3} onClose={onClose} onAction={onAction} />,
    );

    // Tap the dimmed overlay above the sheet: the sheet lifecycle animates
    // out and only then calls onClose (after its 260ms timeout).
    fireEvent.click(document.querySelector('.bottom-sheet-overlay'));
    expect(onAction).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();

    act(() => { vi.advanceTimersByTime(300); });
    expect(onClose).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  test('tapping an action fires it exactly once, then closes', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const onAction = vi.fn();
    render(
      <SelectionActionMenu x={10} y={10} count={3} onClose={onClose} onAction={onAction} />,
    );

    fireEvent.click(screen.getByRole('menuitem', { name: /New Folder/ }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction).toHaveBeenCalledWith('new-folder');

    act(() => { vi.advanceTimersByTime(300); });
    expect(onClose).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
