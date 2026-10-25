// LOOKING GLASS — Demo Canvas Data for Onboarding
// Single source of truth lives in src/data/demoCanvas.js (DEMO_ITEMS).
// This module is kept as a thin re-export so existing importers keep working
// and the demo item ids/positions can never drift apart.

import { DEMO_ITEMS } from '../data/demoCanvas.js';

export const DEMO_CANVAS_NAME = 'Welcome to Looking Glass';

/**
 * Builds demo items for the onboarding canvas.
 * @returns {Array} Array of item objects to be added to the store.
 */
export function buildDemoItems() {
  return DEMO_ITEMS;
}