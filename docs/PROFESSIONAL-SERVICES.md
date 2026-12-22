# Professional services: review and QA only

Three optional projects in the owner-only Branded Client Portal: **Custom Reporting**, **New website**, and **Website modernisation**. Select a scope, enter a written brief, then open that project's Stripe Checkout. Modernisation also requires a public website URL. This does not sell the Portal subscription or produce a website/report automatically. No anonymous customer or client-link user can request a company-paid project through the route.

Checkout stays off unless configured. No approved products, prices or payment links were found for these three services in the connected Cleanmaapp Stripe catalog. No example charges, production rows or live settings should be created to test it.

## Configuration after review

- Confirm each service's scope, one-time price in GBP, VAT/tax display and fulfillment owner with João; do not estimate an amount or reuse a subscription price. Variable project costs may require a quote instead of a fixed checkout.
- Additive database migration: `20261221213000_cleanma_professional_service_orders.sql`. Briefs live in a private table and never in Stripe metadata, query parameters, analytics or browser persistence. Only an opaque order UUID links payment to the brief. Verify roles, audit access and decide an abandoned-brief retention schedule before launch.
- In sandbox only first, set `CLEANMA_SERVICES_STRIPE_MODE=test`, `CLEANMA_SERVICES_CHECKOUT_ENABLED=true`, and the matching `CLEANMA_SERVICES_{CUSTOM_REPORTING,NEW_WEBSITE,WEBSITE_MODERNISATION}_{PRICE_ID,AMOUNT_PENCE}`. Missing or inconsistent price/mode blocks checkout per service. Use the platform Stripe key and the intended account; never source keys from chat. Keep Stripe adaptive pricing disabled for GBP.
- Subscribe the signed standalone webhook to `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, and `checkout.session.async_payment_failed`. Service events are identified by service metadata; existing subscription events keep their original handler. A redirect or an unpaid event does not grant fulfillment. Existing products, Starter, and standalone subscriptions are unchanged.
- Test exact one-time pricing, missing/invalid brief, auth/tenant isolation, double click/network retry, cancel/resume, failed and delayed payment, webhook replay, and a fresh order. Confirm how the operator finds a paid order and its brief with restricted admin access. Do not switch to live mode, expose a fee, or promote the deployment without separate user approval.

A customer can start one pending checkout per service. Retrying the same brief will resume it; a different brief is blocked while a previous checkout is open. Re-opening an expired checkout updates the ledger and requires an explicit new attempt. Already-paid request IDs are not reusable. The existing Vercel checkout and webhook functions are reused; this adds no serverless function.
