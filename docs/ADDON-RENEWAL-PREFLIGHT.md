# Add-on renewal stop preflight (release hold remains)

`server/addon-renewal-preflight.mjs` is a pure, unwired decision aid. It neither calls Stripe nor changes access or Checkout. A **candidate** is for a future authenticated worker after a second fresh preflight, not permission to perform an action or proof of financial safety. The worker and any live configuration changes remain out of scope.

## What the preflight establishes

- Base evidence must be the **current** company binding and immutable claim, with a fresh refetch from the verified Stripe platform account and expected test/live mode. Webhook sequence or delivery is not proof of current state. A changed local generation, old base subscription, mismatched company/customer, non-GBP/unrecognised price or ambiguous state stops the decision.
- Scheduled cancellation uses Stripe's explicit `cancel_at`, else the base item's end if `cancel_at_period_end` is set. Immediate terminal state uses `ended_at` (not `canceled_at`, which can be the request date). Payment failure alone does not prove that the base ended.
- Extra claims, configured price, mode, quantity, customer, and provider object must match. The billing item and current paid invoice must be for the extra, not the base. No candidate when a provider invoice is open/unpaid, past payment is ambiguous, the boundary is imminent, or the paid periods differ. A pre-existing extra cancellation is never overwritten, accelerated, or resumed. A restored/replaced base never revives an extra.
- The only renewal proposal is a paid active extra, no conflicting schedule/pause/stop, ordinary no-extra-charge period end exactly aligned to the scheduled base end, and enough time left for human or future worker review. Different anchors, immediate stops with a remaining prepaid period, or invoicing already in progress require explicit customer-policy decisions, not automatic credits/refunds.
- Expiring an extra checkout is only a candidate for a **persisted** Session ID with matching claim/company/customer/GBP amount, `open`, `unpaid`, and no linked subscription. A completed or racing checkout is held for invoice/support reconciliation. Expired/unpaid/no-subscription is already resolved. The exact current release branch neither persists the extra Checkout Session ID nor has an explicit base-cancellation freeze.

## Before enabling sales

1. Decide one- versus two-subscription architecture. A single base subscription with compatible extra items removes the independent-renewal coupling if invoice cadence and separate removal requirements work; changing billing structure/periods requires a separate sandbox and rollout. With separate subscriptions, a webhook alone **cannot** promise no future charge: Stripe can complete Checkout or begin invoice work while an internal update or webhook is in flight.
2. If keeping separate subscriptions, persist the extra Checkout Session ID under the existing company lock before exposing its URL. Record a monotonic base billing generation and cancellation freeze, bound to the current base ID; serialize this with claiming, creating, storing, and returning add-on checkout links. Treat completion during freeze as a billing/support incident. For managed closes, stop extra renewals before finalizing the base action wherever the product controls it. Dashboard/Customer Portal stops need a separately verified policy/operational fallback.
3. Atomically enqueue scoped work alongside the trusted base transition. Recheck generation, matching bindings, canonical base/extra/pending invoice status and claim before any provider operation, and use stable idempotency keys and post-operation refetch for convergence. Scheduled cancellation reversal must **not** clear unknown existing extra cancellations; only resumption with separately confirmed policy and recorded provenance should be considered.
4. Resolve race/error outcomes explicitly: expiry only applies to an open session and must be re-read if it loses; a newly created subscription needs reconciliation, not blind cancellation or card refund. Test near/exact invoice boundary, custom cancellation dates/proration, paid extra days after base cut, a finalized/pending invoice, moving to another paying base, revoking and restoring a schedule, and an extra independently cancelled before base ends. Make prepaid and refund/VAT policy visible and aligned with the chosen technical flow. Never revise the base, another tenant, or a Connect customer's subscription in an add-on job.

Primary provider references: [Subscription cancellation](https://docs.stripe.com/billing/subscriptions/cancel), [Expire a Checkout Session](https://docs.stripe.com/api/checkout/sessions/expire), [Webhook delivery semantics](https://docs.stripe.com/webhooks#event-ordering), and [Update a subscription](https://docs.stripe.com/api/subscriptions/update).

Offline verification:

```sh
node --test tests/addon-renewal-preflight.test.mjs tests/addon-billing.test.mjs tests/payments.test.mjs
```
