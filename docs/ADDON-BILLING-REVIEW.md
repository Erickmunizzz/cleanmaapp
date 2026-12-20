# Paid add-ons: staging only

- Branded Client Portal: £29 per month; one subscription item, quantity 1.
- Advanced Multi-branch & Team Management: £39 per month per additional branch. The existing Scale features are unchanged.
- Custom Reporting and Website Design & Refresh remain quote/enquiry services. There are no public Stripe buttons on this branch.
- Add-ons bind to the existing paying workspace and existing Stripe customer using separate subscriptions. Existing base plan states, catalog, payment links and Connect merchant processing are not rewritten.
- Signed platform webhooks refetch Stripe and route add-on snapshots separately from base billing. The database validates the owner-created claim, customer, workspace, allowed SKU and quantity, suppresses stale/duplicate snapshots and denies unpaid or expired access. An independently scoped privileged RPC can check the private entitlement; ordinary users cannot read the billing ledger.
- Add-on Checkout starts disabled. Staging configuration: `CLEANMA_ADDON_STRIPE_MODE=test`, distinct sandbox credentials and that sandbox's platform account ID, sandbox monthly GBP price IDs in `STRIPE_BRANDED_CLIENT_PORTAL_PRICE_ID` and `STRIPE_ADVANCED_MULTIBRANCH_PRICE_ID`; turn on `CLEANMA_ADDON_CHECKOUT_ENABLED` only after integration. Do not copy live keys into previews or commit secrets. Add `checkout.session.expired` to the platform endpoint in the sandbox so an abandoned session can be released after Stripe confirms it is expired with no subscription. Claims older than the safe provider idempotency window are blocked and need audited recovery.
- Before launch: confirm VAT/tax classification and inclusive/exclusive treatment; test real sandbox checkout, expiry, failure, renewal, cancellation, customer cancellation path, and quantity change workflow or state the latter restriction. Verify portal branding and branch permission isolation with two tenants and role fixtures. Enable the site purchase buttons only once those checks pass. No live objects, production migration, or collection authorized by this code alone.

Offline tests: `node --test tests/addon-billing.test.mjs tests/payments.test.mjs`. Local PostgreSQL fixture verifies access and write isolation. Run app build to verify function packaging.

### Add-on cancellation and staging return URLs: release hold

Test-mode Checkout must set `CLEANMA_ADDON_CHECKOUT_ORIGIN` to the exact HTTPS Vercel deployment origin for the isolated build. The value must be an origin (no path or trailing slash). Do not use the live site as a test return URL. Leave it unset in live mode to use the fixed public origin. The server never reads the request Origin or Host header for these destinations.

Payment and cancellation of an extra alone are not enough to release these products. Each extra is an independent Stripe subscription. The base webhook can remove base access while those separate subscriptions could still renew. Keep Checkout off pending the following:

- Confirm the base subscription is the current binding for the company, not a replaced subscription or a stale event, before deciding anything about extra renewal. Read canonical Stripe state and match the account, mode, customer, claim, company, expected price and quantity. Do not cancel any base or Connect subscription in add-on handling.
- Cover both scheduled and immediate base cancellation: prevent extra renewals from running past the base access cutoff, handle a buyer leaving an already-open extra Checkout, and recheck races involving in-flight invoices or a base cancellation reversal. An end-of-period webhook alone is not sufficient.
- Offer the owner a clearly scoped way to cancel each extra and verify timing in Stripe. Do not let a base cancellation reversal re-enable an extra the customer cancelled independently.
- Determine customer treatment for prepaid excess days and already-created invoices before live billing. Do not assume that expiry, prorations, invoice cancellation, and a card refund are equivalent. Consult Stripe cancellation documentation: https://docs.stripe.com/billing/subscriptions/cancel.
- Verify all this in the isolated Stripe environment in both directions, including a case where the next extra invoice would be due exactly as base access ends.
## GBP checkout verification

- The user chose GBP-only for the base plan and the add-ons. The add-on Checkout Sessions set English, explicitly disable Adaptive Pricing, and reject a Stripe response with the wrong currency or original subtotal.
- Anonymous isolated Stripe verification: branded portal returned `gbp`, `en`, 2900 pence; two additional branches returned `gbp`, `en`, 7800 pence. Both sessions were unpaid and then expired. No live products, settings, charges or subscriptions were touched in this verification.
- Do not enable sales before hosted role verification, tax behavior confirmation and complete handling for an add-on when the underlying plan ends.
