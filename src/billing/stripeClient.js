// LOOKING GLASS — Stripe Billing Client
// Uses fetch to our own server routes, then redirects to the Stripe URL.
// No @stripe/stripe-js dependency.

/**
 * Create a Stripe Checkout Session for the given plan and tier.
 * @param {'free'|'pro'} plan - the plan key from plans.js
 * @param {'free'|'pro'} tier - the current tier of the user
 * @returns {Promise<string>} - the URL to redirect to for Stripe Checkout
 */
export async function createCheckoutSession(plan, tier) {
  const response = await fetch('/api/billing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'checkout', provider: 'stripe', plan, tier }),
  });

  if (!response.ok) {
    throw new Error(`Stripe checkout failed: ${response.status}`);
  }

  const data = await response.json();
  return data.url; // expect { url: 'https://checkout.stripe.com/...' }
}

/**
 * Create a Stripe Customer Portal Session.
 * @returns {Promise<string>} - the URL to redirect to for the customer portal
 */
export async function createCustomerPortalSession() {
  const response = await fetch('/api/billing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'portal', provider: 'stripe' }),
  });

  if (!response.ok) {
    throw new Error(`Stripe portal failed: ${response.status}`);
  }

  const data = await response.json();
  return data.url; // expect { url: 'https://billing.stripe.com/...' }
}

/**
 * Handle a webhook from Stripe.
 * This is meant to be called by the server route, but we expose a verify function.
 * @param {string} payload - the raw request body
 * @param {string} signature - the Stripe-Signature header
 * @param {string} secret - the endpoint secret
 * @returns {Promise<Object>} - the parsed event
 */
export async function verifyWebhook(payload, signature, secret) {
  // We cannot verify the signature without the Stripe library, but we can forward to our server.
  // However, the brief says: verifyWebhook is part of the client interface.
  // We'll implement a simple fetch to our webhook verifier.
  const response = await fetch('/api/billing-webhook', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Stripe-Signature': signature,
    },
    body: payload,
  });

  if (!response.ok) {
    throw new Error(`Webhook verification failed: ${response.status}`);
  }

  return response.json();
}

/**
 * @typedef {Object} StripeClient
 * @property {function(createCheckoutSession): Promise<string>} createCheckoutSession
 * @property {function(createCustomerPortalSession): Promise<string>} createCustomerPortalSession
 * @property {function(verifyWebhook): Promise<Object>} verifyWebhook
 */

export default {
  createCheckoutSession,
  createCustomerPortalSession,
  verifyWebhook,
};