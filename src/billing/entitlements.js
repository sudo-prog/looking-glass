// LOOKING GLASS — Billing Entitlements
// Pure, framework-free, fully unit-testable.
// Single source of truth for gating.
// Zero I/O, zero React.

import PLANS from './plans.js';

/**
 * Get the plan object for a given tier.
 * @param {'free'|'pro'} tier
 * @returns {Object} plan object
 */
export function getPlanForTier(tier) {
  return PLANS[tier] || PLANS.free; // default to free for unknown tiers
}

/**
 * Check if a tier has a feature (boolean flag).
 * @param {'free'|'pro'} tier
 * @param {'canUseCloudSync'|'canUseCollab'|'canUsePlugins'|'canUseVersionHistory'} feature
 * @returns {boolean}
 */
export function hasFeature(tier, feature) {
  const plan = getPlanForTier(tier);
  return !!plan[feature];
}

/**
 * Get the limit value for a given tier and limit key.
 * @param {'free'|'pro'} tier
 * @param {'maxCards'|'maxSpaces'} limitKey
 * @returns {number} limit value
 */
export function getLimit(tier, limitKey) {
  const plan = getPlanForTier(tier);
  return plan[limitKey];
}

/**
 * Check usage against a limit for a tier.
 * @param {'free'|'pro'} tier
 * @param {{ [limitKey]: number }} usage - object with exactly one key-value pair
 * @returns {{ allowed: boolean, reason: string|null, limit: number, used: number }}
 */
export function checkUsage(tier, usage) {
  const entries = Object.entries(usage);
  if (entries.length !== 1) {
    throw new Error('Usage object must have exactly one key');
  }
  const [limitKey, used] = entries[0];
  const limit = getLimit(tier, limitKey);
  const allowed = used <= limit;
  const reason = allowed ? null : `Exceeded limit of ${limit} for ${limitKey}`;
  return { allowed, reason, limit, used };
}

/**
 * Check if a tier can create another card given current count.
 * @param {'free'|'pro'} tier
 * @param {number} currentCount
 * @returns {boolean}
 */
export function canCreateCard(tier, currentCount) {
  return checkUsage(tier, { maxCards: currentCount + 1 }).allowed;
}

/**
 * Check if a tier can add another space given current count.
 * @param {'free'|'pro'} tier
 * @param {number} currentCount
 * @returns {boolean}
 */
export function canAddSpace(tier, currentCount) {
  return checkUsage(tier, { maxSpaces: currentCount + 1 }).allowed;
}

// Additional specific checkers can be added as needed, e.g., canUseCloudSync, etc.
// But note: these are boolean features, so use hasFeature.

export default {
  getPlanForTier,
  hasFeature,
  getLimit,
  checkUsage,
  canCreateCard,
  canAddSpace,
};