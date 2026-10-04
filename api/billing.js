// These are SERVER-side modules (they read process.env secrets) that live under
// src/billing/. The path from api/ is ../src/billing/, NOT ../billing/.
// They must never be imported from browser code -- api/billing.js is the only
// caller, so the secret keys stay server-side.
import { createCheckoutSession as createStripeCheckout, createCustomerPortalSession as createStripePortal } from '../src/billing/stripeClient.js';
import { createCheckoutSession as createLemonSqueezyCheckout, createCustomerPortalSession as createLemonSqueezyPortal } from '../src/billing/lemonSqueezyClient.js';

// Lightweight structured logger for serverless functions.
// Emits one JSON line per event with a stable event name + correlation id.
// No secrets/PII: request bodies are NOT logged, only a redacted shape.
function logError(event, requestId, err, extra = {}) {
  const payload = {
    event,
    requestId,
    level: 'error',
    time: new Date().toISOString(),
    message: err?.message || String(err),
    stack: process.env.NODE_ENV === 'production' ? undefined : err?.stack,
    ...extra,
  };
  // structured single-line JSON so it is queryable in Vercel/most log backends
  console.error(JSON.stringify(payload));
}

function newRequestId() {
  // crypto is available globally in modern Node/Vercel runtimes
  try {
    return globalThis.crypto?.randomUUID?.() ?? `r-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  } catch {
    return `r-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

export default async function handler(req, res) {
  const requestId = req.headers?.['x-request-id'] || newRequestId();
  // Correlation id echoed back so clients can attach it to any client-side telemetry
  res.setHeader('x-request-id', requestId);

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
  } catch {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }

  const { action, provider, plan, tier } = body || {};

  if (!action) {
    return res.status(400).json({ error: 'Missing action' });
  }

  switch (action) {
    case 'checkout':
      if (!provider || !plan || !tier) {
        return res.status(400).json({ error: 'Missing provider, plan, or tier' });
      }
      try {
        let url;
        if (provider === 'stripe') {
          url = await createStripeCheckout(plan, tier);
        } else if (provider === 'lemonsqueezy') {
          url = await createLemonSqueezyCheckout(plan, tier);
        } else {
          throw new Error(`Unknown payment provider: ${provider}`);
        }
        return res.status(200).json({ url });
      } catch (err) {
        logError('billing_checkout_error', requestId, err, { provider, plan, tier });
        return res.status(502).json({ error: 'Checkout failed' });
      }
    case 'portal':
      if (!provider) {
        return res.status(400).json({ error: 'Missing provider' });
      }
      try {
        let url;
        if (provider === 'stripe') {
          url = await createStripePortal();
        } else if (provider === 'lemonsqueezy') {
          url = await createLemonSqueezyPortal();
        } else {
          throw new Error(`Unknown payment provider: ${provider}`);
        }
        return res.status(200).json({ url });
      } catch (err) {
        logError('billing_portal_error', requestId, err, { provider });
        return res.status(502).json({ error: 'Portal failed' });
      }
    case 'status':
      // Return the current tier and any other status.
      // In a real app, we would get the tier from the user's session or database.
      // For now, we return a placeholder.
      return res.status(200).json({ tier: 'free', plan: 'free' });
    default:
      return res.status(400).json({ error: 'Unknown action' });
  }
}