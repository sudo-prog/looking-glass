import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import fs from 'fs';
import path from 'path';

const storeMock = vi.hoisted(() => {
  const state = {
    items: [{ id: 'a' }, { id: 'b' }],
    selectedIds: new Set(['a']),
    canvasName: 'Test Canvas',
    addNote: vi.fn(),
    addAudio: vi.fn(),
    exportDialogOpen: false,
  };
  const useStore = () => state;
  useStore.setState = vi.fn();
  return { state, useStore };
});

vi.mock('../../src/store/useStore.js', () => ({ useStore: storeMock.useStore }));

import { SidekickPanel } from '../../src/ui/SidekickPanel.jsx';

const APP = path.resolve(__dirname, '..', '..', 'src', 'components', 'App.jsx');
const PANEL = path.resolve(__dirname, '..', '..', 'src', 'ui', 'SidekickPanel.jsx');

describe('SidekickPanel', () => {
  beforeEach(() => {
    storeMock.state.exportDialogOpen = false;
    storeMock.state.addNote.mockClear();
    storeMock.state.addAudio.mockClear();
    storeMock.useStore.setState.mockClear();
  });

  it('is mounted in App.jsx', () => {
    const appSrc = fs.readFileSync(APP, 'utf8');
    expect(appSrc).toContain('SidekickPanel');
    expect(appSrc).toContain('<SidekickPanel />');
  });

  it('shows a FAB that opens the panel', () => {
    render(React.createElement(SidekickPanel));
    const fab = screen.getByRole('button', { name: 'Open Sidekick' });
    expect(fab).toBeTruthy();
    fireEvent.click(fab);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('renders the real item count from the store', () => {
    render(React.createElement(SidekickPanel));
    fireEvent.click(screen.getByRole('button', { name: 'Open Sidekick' }));
    expect(screen.getByTestId('sidekick-item-count').textContent).toBe('2');
  });

  it('closes on Escape', () => {
    render(React.createElement(SidekickPanel));
    fireEvent.click(screen.getByRole('button', { name: 'Open Sidekick' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('gives every button an accessible name', () => {
    render(React.createElement(SidekickPanel));
    fireEvent.click(screen.getByRole('button', { name: 'Open Sidekick' }));
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThan(0);
    buttons.forEach((btn) => {
      const name = btn.getAttribute('aria-label') || btn.textContent || '';
      expect(name.trim().length).toBeGreaterThan(0);
    });
  });

  it('calls addNote when the Add note action button is clicked', () => {
    render(React.createElement(SidekickPanel));
    fireEvent.click(screen.getByRole('button', { name: 'Open Sidekick' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add note' }));
    expect(storeMock.state.addNote).toHaveBeenCalledTimes(1);
  });

  it('opens the export dialog when the Export action button is clicked', () => {
    render(React.createElement(SidekickPanel));
    fireEvent.click(screen.getByRole('button', { name: 'Open Sidekick' }));
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    expect(storeMock.useStore.setState).toHaveBeenCalledWith({
      exportDialogOpen: true,
    });
  });

  it('calls no alert or confirm', () => {
    const src = fs.readFileSync(PANEL, 'utf8');
    expect(src).not.toMatch(/alert\s*\(/);
    expect(src).not.toMatch(/confirm\s*\(/);
  });
});
