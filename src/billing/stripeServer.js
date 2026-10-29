// LOOKING GLASS — Server-side Stripe Billing
// Reads process.env secrets. MUST NOT be imported from browser code.
// Uses global fetch (Node 18+). No npm dependencies.

const STRIPE_API = 'https://api.stripe.com/v1';

/**
 * Create a Stripe Checkout Session for the given tier.
 * @param {string} plan - the plan key (unused for price selection; kept for API parity)
 * @param {'free'|'pro'} tier - the current tier of the user
 * @returns {Promise<string>} - the URL to redirect to for Stripe Checkout
 */
export async function createCheckoutSession(plan, tier) {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }

  const priceId = process.env.STRIPE_PRICE_PRO || process.env.STRIPE_PRICE_ID;
  if (!priceId) {
    throw new Error('No Stripe price ID configured (STRIPE_PRICE_PRO or STRIPE_PRICE_ID)');
  }

  const params = new URLSearchParams();
  params.append('mode', 'subscription');
  params.append('success_url', 'https://looking-glass.app/checkout/success');
  params.append('cancel_url', 'https://looking-glass.app/checkout/cancel');
  params.append('line_items[0][price]', priceId);
  params.append('line_items[0][quantity]', '1');
  params.append('metadata[sub]', tier);

  const response = await fetch(`${STRIPE_API}/checkout/sessions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  if (!response.ok) {
    throw new Error(`Stripe API error: ${response.status}`);
  }

  const session = await response.json();
  return session.url;
}

/**
 * Create a Stripe Customer Portal Session.
 * @returns {Promise<string>} - the URL to redirect to for the customer portal
 */
export async function createCustomerPortalSession() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }

  const customerId = process.env.STRIPE_PORTAL_CUSTOMER_ID;
  if (!customerId) {
    throw new Error('STRIPE_PORTAL_CUSTOMER_ID is not configured');
  }

  const params = new URLSearchParams();
  params.append('customer', customerId);

  const response = await fetch(`${STRIPE_API}/billing_portal/sessions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  if (!response.ok) {
    throw new Error(`Stripe API error: ${response.status}`);
  }

  const session = await response.json();
  return session.url;
}

export default { createCheckoutSession, createCustomerPortalSession };
