// LOOKING GLASS — Billing Plans
// Pure data: the single source of truth for feature limits.
// Edit this file to change what each tier can do.
// Do not put any logic here — only data.

export const PLANS = {
  free: {
    // The free tier is limited to encourage upgrading.
    // Limits are chosen to match the app's actual capabilities.
    maxCards: 10, // max number of cards (notes, images, etc.) in a space
    maxSpaces: 1, // max number of spaces (canvases) a user can create
    canUseCloudSync: false, // sync with external services (e.g., Immich, GitHub)
    canUseCollab: false, // real-time collaboration with others
    canUsePlugins: false, // install and use community plugins
    canUseVersionHistory: false, // undo/redo beyond basic session, and restore versions
    // Note: The app currently offers unlimited undo/redo in-session for all tiers.
    // This limit is for persistent version history (checkpoints).
  },
  pro: {
    // The pro tier unlocks everything.
    // Set limits to a high number or true for unlimited.
    maxCards: 9999, // effectively unlimited
    maxSpaces: 9999,
    canUseCloudSync: true,
    canUseCollab: true,
    canUsePlugins: true,
    canUseVersionHistory: true,
  },
};

export default PLANS;