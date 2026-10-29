// LOOKING GLASS — Server-side Lemon Squeezy Billing
// Reads process.env secrets. MUST NOT be imported from browser code.
// Uses global fetch (Node 18+). No npm dependencies.

const LEMON_SQUEEZY_API = 'https://api.lemonsqueezy.com';

/**
 * Create a Lemon Squeezy Checkout for the given tier.
 * @param {string} plan - the plan key (unused; kept for API parity)
 * @param {'free'|'pro'} tier - the current tier of the user
 * @returns {Promise<string>} - the URL to redirect to for Lemon Squeezy Checkout
 */
export async function createCheckoutSession(plan, tier) {
  const apiKey = process.env.LEMONSQUEEZY_API_KEY;
  if (!apiKey) {
    throw new Error('LEMONSQUEEZY_API_KEY is not configured');
  }

  const storeId = process.env.LEMONSQUEEZY_STORE_ID;
  if (!storeId) {
    throw new Error('LEMONSQUEEZY_STORE_ID is not configured');
  }

  const variantId = process.env.LEMONSQUEEZY_VARIANT_PRO;
  if (!variantId) {
    throw new Error('LEMONSQUEEZY_VARIANT_PRO is not configured');
  }

  const body = {
    data: {
      type: 'checkouts',
      attributes: {
        checkout_data: {
          custom: { tier },
        },
      },
      relationships: {
        store: {
          data: { type: 'stores', id: storeId },
        },
        variant: {
          data: { type: 'variants', id: variantId },
        },
      },
    },
  };

  const response = await fetch(`${LEMON_SQUEEZY_API}/v1/checkouts`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/vnd.api+json',
      'Content-Type': 'application/vnd.api+json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Lemon Squeezy API error: ${response.status}`);
  }

  const session = await response.json();
  return session.data.attributes.url;
}

/**
 * Return the Lemon Squeezy customer portal URL.
 * @returns {Promise<string>} - the URL to redirect to for the customer portal
 */
export async function createCustomerPortalSession() {
  const apiKey = process.env.LEMONSQUEEZY_API_KEY;
  if (!apiKey) {
    throw new Error('LEMONSQUEEZY_API_KEY is not configured');
  }

  const portalUrl = process.env.LEMONSQUEEZY_PORTAL_URL;
  if (!portalUrl) {
    throw new Error('LEMONSQUEEZY_PORTAL_URL is not configured');
  }

  return portalUrl;
}

export default { createCheckoutSession, createCustomerPortalSession };
