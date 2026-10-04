// LOOKING GLASS — Billing Checkout Facade
// Provider-agnostic interface for starting checkout and opening the customer portal.

import { createCheckoutSession as createStripeCheckout, createCustomerPortalSession as createStripePortal } from './stripeClient.js';
import { createCheckoutSession as createLemonSqueezyCheckout, createCustomerPortalSession as createLemonSqueezyPortal } from './lemonSqueezyClient.js';

/**
 * Start the checkout process for the given plan and provider.
 * @param {{ provider: 'stripe' | 'lemonsqueezy', plan: 'free' | 'pro', tier: 'free' | 'pro' }} options
 * @returns {Promise<string>} - the URL to redirect to for checkout
 * @throws {Error} if the provider is unknown
 */
export async function startCheckout({ provider, plan, tier }) {
  switch (provider) {
    case 'stripe':
      return await createStripeCheckout(plan, tier);
    case 'lemonsqueezy':
      return await createLemonSqueezyCheckout(plan, tier);
    default:
      throw new Error(`Unknown payment provider: ${provider}`);
  }
}

/**
 * Open the customer portal for the current user.
 * @param {{ provider: 'stripe' | 'lemonsqueezy' }} options
 * @returns {Promise<string>} - the URL to redirect to for the customer portal
 * @throws {Error} if the provider is unknown
 */
export async function openCustomerPortal({ provider }) {
  switch (provider) {
    case 'stripe':
      return await createStripePortal();
    case 'lemonsqueezy':
      return await createLemonSqueezyPortal();
    default:
      throw new Error(`Unknown payment provider: ${provider}`);
  }
}

export default { startCheckout, openCustomerPortal };