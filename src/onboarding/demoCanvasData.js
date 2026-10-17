// LOOKING GLASS — Demo Canvas Data for Onboarding
// Exports the demo canvas name and a function to build demo items.

import { ITEM_TYPES } from '../data/schema.js';

export const DEMO_CANVAS_NAME = 'Welcome to Looking Glass';

/**
 * Builds demo items for the onboarding canvas.
 * @returns {Array} Array of item objects to be added to the store.
 */
export function buildDemoItems() {
  return [
    {
      id: 'demo-note-1',
      type: ITEM_TYPES.NOTE,
      x: -300,
      y: -200,
      width: 300,
      content: {
        title: 'Getting Started',
        text: 'Welcome to Looking Glass! ✨\n\nThis is your infinite visual canvas. Drag cards, resize them, and organize your ideas visually.\n\nTry the sidebar → to add notes, bookmarks, images, and more.',
      },
      tags: [],
    },
    {
      id: 'demo-bookmark-1',
      type: ITEM_TYPES.BOOKMARK,
      x: 100,
      y: -200,
      width: 340,
      content: {
        title: 'Looking Glass on GitHub',
        url: 'https://github.com/sudo-prog/looking-glass',
      },
      meta: { domain: 'github.com' },
      tags: ['featured'],
    },
    {
      id: 'demo-image-1',
      type: ITEM_TYPES.IMAGE,
      x: -300,
      y: 150,
      width: 280,
      content: {
        title: 'Sample Image',
        image_url: 'https://picsum.photos/seed/looking-glass/560/320',
      },
      tags: [],
    },
    {
      id: 'demo-note-2',
      type: ITEM_TYPES.NOTE,
      x: 100,
      y: 150,
      width: 340,
      content: {
        title: 'Tips & Tricks',
        text: '• Ctrl+K → Command Palette\n• Drag files/URLs here to add cards\n• Long-press on mobile to open actions\n• Stars (★) for favorites\n• Tags for filtering\n• Spaces for multi-canvas projects',
      },
      tags: ['tips'],
    },
  ];
}