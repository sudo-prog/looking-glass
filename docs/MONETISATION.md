# Monetisation

## Overview

Looking Glass offers two tiers: **free** and **pro**. The free tier is never
locked out — all users can sign up and use the application regardless of
payment method. The free tier has usage limits that encourage upgrading to
**pro**, which unlocks unlimited usage and advanced features.

## Feature Gating

Feature limits are defined as pure data in `src/billing/plans.js`:

| Feature            | Free            | Pro       |
| ------------------ | --------------- | --------- |
| maxCards           | 10              | 9999      |
| maxSpaces          | 1               | 9999      |
| canUseCloudSync    | false           | true      |
| canUseCollab       | false           | true      |
| canUsePlugins      | false           | true      |
| canUseVersionHistory | false         | true      |

Entitlements are enforced in `src/billing/entitlements.js` via
`getPlanForTier`, `hasFeature`, `getLimit`, and `checkUsage`.

## How Billing Works

### Request Flow

```
Browser (stripeClient.js / lemonSqueezyClient.js)
  │
  │ POST /api/billing { action, provider, plan, tier }
  ▼
api/billing.js
  │
  │ → src/billing/stripeServer.js    (Stripe REST API)
  │ → src/billing/lemonSqueezyServer.js  (Lemon Squeezy REST API)
  ▼
Payment provider → customer redirected back
```

1. The **browser** calls `createCheckoutSession` or `createCustomerPortalSession`
   in `stripeClient.js` / `lemonSqueezyClient.js`. These browser facades POST to
   `/api/billing` with the `provider` field so the server knows which provider
   to use.

2. **`api/billing.js`** validates the request, selects the provider, and calls
   the corresponding **server-side** module (`stripeServer.js` or
   `lemonSqueezyServer.js`). These server modules hold the secret keys and make
   direct REST calls to the provider's API.

3. The server returns the checkout or portal URL. The browser redirects the
   user to the provider's hosted page.

### Webhook Flow

```
Payment provider
  │
  │ POST /api/billing-webhook (signed payload)
  ▼
api/billing-webhook.js
  │
  │ verify signature → log event
  ▼
No database writes (stateless logger only)
```

`api/billing-webhook.js` receives webhooks from both Stripe and Lemon Squeezy.
It verifies the HMAC-SHA256 signature, then logs relevant events
(`checkout.session.completed`, `subscription_updated`, `subscription_cancelled`).
No database is written to — the handler is stateless.

## Environment Variables

Each provider requires its own set of environment variables. Placeholder names
are listed in `.env.billing.example`. Set the real values in your deployment
platform (e.g. Vercel Project Environment Variables) — never in the repository.

### Stripe

| Variable                   | Description                          |
| -------------------------- | ------------------------------------ |
| `STRIPE_SECRET_KEY`        | Secret API key for Stripe REST calls |
| `STRIPE_WEBHOOK_SECRET`    | Endpoint secret for webhook signing  |
| `STRIPE_PRICE_PRO`         | Stripe Price ID for the pro tier     |
| `STRIPE_PORTAL_CUSTOMER_ID`| Customer ID for the portal session   |

`STRIPE_PRICE_ID` is a fallback for `STRIPE_PRICE_PRO`.

### Lemon Squeezy

| Variable                     | Description                          |
| ---------------------------- | ------------------------------------ |
| `LEMONSQUEEZY_API_KEY`       | API key for Lemon Squeezy REST calls |
| `LEMONSQUEEZY_STORE_ID`      | Store ID for checkout relationships  |
| `LEMONSQUEEZY_VARIANT_PRO`   | Variant ID for the pro tier          |
| `LEMONSQUEEZY_WEBHOOK_SECRET`| Secret for webhook signature verify  |
| `LEMONSQUEEZY_PORTAL_URL`    | Customer portal URL (no API key)     |

## Security Notes

- Server-side modules (`stripeServer.js`, `lemonSqueezyServer.js`) read secrets
  from `process.env` and must **never** be imported from browser code.
- The browser facades (`stripeClient.js`, `lemonSqueezyClient.js`) only talk to
  `/api/billing` and `/api/billing-webhook` — they never see secret keys.
- If a secret is missing, the server throws and `api/billing.js` returns a 502
  with a generic message (no key leakage).
- The free tier is never locked out. Users on the free tier can always
  continue using the application within its limits.
