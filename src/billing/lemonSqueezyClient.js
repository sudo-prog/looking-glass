// LOOKING GLASS — Lemon Squeezy Billing Client
// Uses fetch to our own server routes, then redirects to the Lemon Squeezy URL.
// No lemon-squeezy dependency.

/**
 * Create a Lemon Squeezy Checkout Session for the given plan and tier.
 * @param {'free'|'pro'} plan - the plan key from plans.js
 * @param {'free'|'pro'} tier - the current tier of the user
 * @returns {Promise<string>} - the URL to redirect to for Lemon Squeezy Checkout
 */
export async function createCheckoutSession(plan, tier) {
  const response = await fetch('/api/billing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'checkout', provider: 'lemonsqueezy', plan, tier }),
  });

  if (!response.ok) {
    throw new Error(`Lemon Squeezy checkout failed: ${response.status}`);
  }

  const data = await response.json();
  return data.url; // expect { url: 'https://...' }
}

/**
 * Create a Lemon Squeezy Customer Portal Session.
 * @returns {Promise<string>} - the URL to redirect to for the customer portal
 */
export async function createCustomerPortalSession() {
  const response = await fetch('/api/billing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'portal', provider: 'lemonsqueezy' }),
  });

  if (!response.ok) {
    throw new Error(`Lemon Squeezy portal failed: ${response.status}`);
  }

  const data = await response.json();
  return data.url; // expect { url: 'https://...' }
}

/**
 * Handle a webhook from Lemon Squeezy.
 * This is meant to be called by the server route, but we expose a verify function.
 * @param {string} payload - the raw request body
 * @param {string} signature - the webhook signature (we'll assume a header name)
 * @param {string} secret - the webhook secret
 * @returns {Promise<Object>} - the parsed event
 */
export async function verifyWebhook(payload, signature, secret) {
  // We'll forward to our webhook verifier, which will handle the verification.
  const response = await fetch('/api/billing-webhook', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      // We'll assume the header is 'x-signature' or similar, but we'll let the server decide.
      // For now, we'll pass the signature as we received it.
      'x-signature': signature,
    },
    body: payload,
  });

  if (!response.ok) {
    throw new Error(`Webhook verification failed: ${response.status}`);
  }

  return response.json();
}

/**
 * @typedef {Object} LemonSqueezyClient
 * @property {function(createCheckoutSession): Promise<string>} createCheckoutSession
 * @property {function(createCustomerPortalSession): Promise<string>} createCustomerPortalSession
 * @property {function(verifyWebhook): Promise<Object>} verifyWebhook
 */

export default {
  createCheckoutSession,
  createCustomerPortalSession,
  verifyWebhook,
};