// LOOKING GLASS — Billing Webhook Receiver
// Verifies signatures for Stripe and Lemon Squeezy webhooks.
// Uses node:crypto for HMAC-SHA256 verification. No npm dependencies.

import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Constant-time comparison of two strings.
 * Returns false on length mismatch rather than throwing.
 */
function safeCompare(a, b) {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

/**
 * Extract the raw body string from the request.
 * On Vercel/Express the body may already be parsed; reconstruct it if needed.
 */
function getRawBody(req) {
  if (typeof req.body === 'string') {
    return req.body;
  }
  if (req.body === null || req.body === undefined) {
    return '';
  }
  return JSON.stringify(req.body);
}

/**
 * Verify a Stripe webhook signature.
 * Signature format: t=<ts>,v1=<hex>
 * HMAC-SHA256(secret, `<ts>.<body>`) compared to v1.
 */
function verifyStripeSignature(signature, rawBody, secret) {
  const parts = {};
  for (const part of signature.split(',')) {
    const [key, value] = part.split('=');
    if (key && value !== undefined) {
      parts[key.trim()] = value.trim();
    }
  }

  const timestamp = parts.t;
  const signatureHash = parts.v1;
  if (!timestamp || !signatureHash) {
    return false;
  }

  const payload = `${timestamp}.${rawBody}`;
  const expected = createHmac('sha256', secret).update(payload).digest('hex');
  return safeCompare(signatureHash, expected);
}

/**
 * Verify a Lemon Squeezy webhook signature.
 * The x-signature header is the hex HMAC-SHA256 of the raw body.
 */
function verifyLemonSqueezySignature(signature, rawBody, secret) {
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeCompare(signature, expected);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const stripeSignature = req.headers['stripe-signature'];
  const lsSignature = req.headers['x-signature'];
  const rawBody = getRawBody(req);

  // --- Stripe path ---
  if (stripeSignature) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) {
      return res.status(500).json({ error: 'Webhook secret not configured' });
    }

    if (!verifyStripeSignature(stripeSignature, rawBody, secret)) {
      return res.status(400).json({ error: 'Invalid signature' });
    }

    let event;
    try {
      event = JSON.parse(rawBody);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON body' });
    }

    if (event.type === 'checkout.session.completed' ||
        event.type === 'subscription_updated' ||
        event.type === 'subscription_cancelled') {
      console.log(JSON.stringify({
        event: 'billing_webhook_event',
        provider: 'stripe',
        type: event.type,
        received: true,
      }));
    }

    return res.status(200).json({ received: true, type: event.type });
  }

  // --- Lemon Squeezy path ---
  if (lsSignature) {
    const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
    if (!secret) {
      return res.status(500).json({ error: 'Webhook secret not configured' });
    }

    if (!verifyLemonSqueezySignature(lsSignature, rawBody, secret)) {
      return res.status(400).json({ error: 'Invalid signature' });
    }

    let event;
    try {
      event = JSON.parse(rawBody);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON body' });
    }

    if (event.type === 'checkout.session.completed' ||
        event.type === 'subscription_updated' ||
        event.type === 'subscription_cancelled') {
      console.log(JSON.stringify({
        event: 'billing_webhook_event',
        provider: 'lemonsqueezy',
        type: event.type,
        received: true,
      }));
    }

    return res.status(200).json({ received: true, type: event.type });
  }

  return res.status(400).json({ error: 'Missing signature header' });
}
