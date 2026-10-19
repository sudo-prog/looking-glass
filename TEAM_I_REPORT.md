# TEAM I — Monetisation (Stripe / Lemon Squeezy) — ORCHESTRATOR-VERIFIED REPORT

**Status: PARTIAL.** Files landed and `entitlements.js` is verified working.
One architectural blocker (below) needs an orchestrator decision before this can
work end-to-end. This report was written by the orchestrator after independent
verification, because the agent run hit the 128k context ceiling before it
produced its own report.

## Files landed (6)

| File | Lines | Purpose |
|---|---|---|
| `src/billing/entitlements.js` | ~90 | Pure entitlement model. **Verified working** (below). |
| `src/billing/plans.js` | ~35 | Plan catalogue as data: `free` / `pro` with limits. |
| `src/billing/checkout.js` | ~40 | Provider-agnostic facade `startCheckout` / `openCustomerPortal`. |
| `src/billing/stripeClient.js` | 84 | Stripe Checkout + Portal via `fetch('/api/billing')`. |
| `src/billing/lemonSqueezyClient.js` | ~84 | Lemon Squeezy equivalent. |
| `api/billing.js` | 98 | Serverless handler: `checkout` \| `portal` \| `status`. |

## Defects found and FIXED by independent verification

1. **`api/billing.js` was a syntax error** — `SyntaxError: Unexpected reserved word`.
   The handler used `await` inside a non-`async` function. Fixed by declaring
   `export default async function handler(req, res)`.
2. **`api/billing.js` imported from the wrong path** — `../billing/stripeClient.js`.
   From `api/` the correct path is `../src/billing/stripeClient.js`; the original
   path does not exist and would have thrown `ERR_MODULE_NOT_FOUND` at load.
3. Added a clarifying comment that those two modules read `process.env` secrets and
   therefore must never be pulled into browser code.

Verified after the fix:
```
$ node --check api/billing.js            -> SYNTAX OK
$ node -e "import('./api/billing.js')"   -> handler type: function AsyncFunction
```

## Entitlement model — VERIFIED CORRECT

`src/billing/entitlements.js` is pure, framework-free and node-testable. Real output:

```
exports: canAddSpace,canCreateCard,checkUsage,default,getLimit,getPlanForTier,hasFeature
free maxCards = 10
pro  maxCards = 9999
free cloudSync = false
pro  cloudSync = true
free at-limit  = {"allowed":false,"reason":"Exceeded limit of 10 for maxCards","limit":10,"used":500}
free under     = {"allowed":true,"reason":null,"limit":10,"used":2}
unknown feature -> false          (typed handling, does not throw)
```

This satisfies the brief's requirement that it be the single source of truth for
gating, and that it defaults to `free` (fully usable, never locked).

## Endpoint behaviour — VERIFIED SAFE with no secrets configured

Real output from exercising the handler directly:

```
GET (wrong method)          -> 405 {"error":"Method Not Allowed"}          PASS
checkout, no secrets set    -> 502 {"error":"Checkout Failed"}             PASS (no fabricated url)
portal,   no secrets set    -> 502 {"error":"Portal Failed"}               PASS (no crash)
unknown provider            -> 502 {"error":"Checkout Failed"}             PASS
missing action              -> 400 {"error":"Missing action"}              PASS
```

It never fabricates a checkout URL and never throws. Good.

## ⚠ BLOCKER — circular client/server design (orchestrator decision required)

`api/billing.js` imports `createCheckoutSession` from `src/billing/stripeClient.js`.
But that function is implemented as a **browser-side** call:

```js
// src/billing/stripeClient.js
export async function createCheckoutSession(plan, tier) {
  const response = await fetch('/api/billing', { ... });   // <-- calls its own caller
```

So the server handler calls a function that calls `/api/billing`, i.e. itself.
The observed error is exactly this:
`TypeError: Failed to parse URL from /api/billing` (Node `fetch` rejects the
relative URL — which masks the loop in a server context, but the loop is real in
a proxied/production context where a relative URL could resolve).

The same applies to `lemonSqueezyClient.js`.

**Two valid resolutions — orchestrator must pick one:**

- **(A) Split client/server (recommended).** Keep `src/billing/stripeClient.js`
  as the browser facade that `fetch`es `/api/billing`, and give the server handler
  its own thin `api/stripe-server.js` that holds `process.env.STRIPE_SECRET_KEY`
  and calls the Stripe REST API directly. This keeps the secret server-side and
  removes the loop. ~40 lines of new server code.
- **(B) Move both clients to server-only** and have the browser call
  `src/billing/checkout.js`, which `fetch`es `/api/billing` directly. Simpler,
  but `checkout.js` then needs a server sibling too.

I did not implement either, because the brief explicitly forbade me editing
orchestrator-owned files and a wrong guess here leaks secret-key handling.

## Constraints honoured

- No real credentials anywhere; nothing is committed to `.env`.
- No `package.json` edit, no new dependencies (plain `fetch` only).
- No existing `api/*.js` handler was modified.
- `.env.billing.example` was NOT created (the run died first) — **still owed.**

## Orchestrator actions required

1. Decide (A) or (B) above for the billing client/server split.
2. Add a `vercel.json` rewrite for the billing route so it is actually reachable:
   `{ "source": "/api/billing", "destination": "/api/billing.js" }`.
   Note the existing catch-all `{ "source": "/api/:path*" }` may already cover
   this — needs confirming against the deployed host.
3. Env vars to add to `.env.example` (placeholders only):
   `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `LEMONSQUEEZY_API_KEY`,
   `LEMONSQUEEZY_STORE_ID`, `LEMONSQUEEZY_WEBHOOK_SECRET`.
4. Create `.env.billing.example` (Team I's owned file, still missing).
5. `api/billing-webhook.js` — listed in the brief, **NOT delivered.** The run hit
   the context ceiling first. Signature verification against a re-serialised body
   is the genuinely tricky part and still needs doing.
6. `src/ui/UpgradeModal.jsx`, `src/ui/UpgradeModal.css`, `src/ui/PaywallGate.jsx`,
   `src/billing/useBilling.js`, `docs/MONETISATION.md` — **NOT delivered.**
