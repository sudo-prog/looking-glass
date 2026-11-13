/** LOOKING GLASS — SceneA11yPanel tests
 * 2-space indent, single-quotes, ≤120-char lines.
 */

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SceneA11yPanel from '../../ui/SceneA11yPanel.jsx';
import { auditScene } from '../sceneAudit.js';

const scene = {
  id: 'test_panel',
  name: 'Panel Test',
  background: '#ffffff',
  elements: [
    {
      id: 'el_text',
      kind: 'text',
      name: 'Label',
      props: { x: 100, y: 100, content: 'Hello', fill: '#000000', fontSize: 20 },
    },
  ],
  meta: { durationMs: 3000 },
};

describe('SceneA11yPanel', () => {
  it('renders the accessibility audit title', () => {
    render(<SceneA11yPanel scene={scene} onClose={() => {}} />);
    expect(screen.getByText('Accessibility audit')).toBeTruthy();
  });

  it('renders the audit score matching auditScene(scene).score', () => {
    render(<SceneA11yPanel scene={scene} onClose={() => {}} />);
    const expected = auditScene(scene).score;
    expect(screen.getByText(`Score: ${expected}/100`)).toBeTruthy();
  });

  it('calls onClose once when the close button is clicked', () => {
    const onClose = vi.fn();
    render(<SceneA11yPanel scene={scene} onClose={onClose} />);
    const closeBtn = screen.getByRole('button', { name: 'Close accessibility audit' });
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});