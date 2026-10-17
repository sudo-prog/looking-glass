// LOOKING GLASS — Onboarding Store
// Persists whether the onboarding tour has been completed or dismissed.
// Uses localStorage under the key 'lg_onboarding_seen'.

const STORAGE_KEY = 'lg_onboarding_seen';

/**
 * Checks if the onboarding has been seen (completed or dismissed).
 * @returns {boolean} True if onboarding has been seen, false otherwise.
 */
export function hasSeenOnboarding() {
  return localStorage.getItem(STORAGE_KEY) === 'true';
}

/**
 * Marks the onboarding as seen (completed or dismissed).
 */
export function markOnboardingSeen() {
  localStorage.setItem(STORAGE_KEY, 'true');
}

/**
 * Resets the onboarding state, allowing the tour to be shown again.
 */
export function resetOnboarding() {
  localStorage.removeItem(STORAGE_KEY);
}