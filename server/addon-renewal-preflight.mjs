// Isolated launch-gate preflight. No network requests, Stripe writes, entitlement writes,
// or references from live request handlers. Decisions are not executable instructions.
import { catalog } from './payments.mjs';
import { addonDefinitions } from './addon-billing.mjs';

const FRESH_FOR = 30; // seconds since a verified, canonical provider read began
const RENEWAL_MARGIN = 300; // avoid classifying imminent provider activity as safe
const positiveTime = n => Number.isSafeInteger(n) && n > 0 && n < 5_000_000_000;
const uuid = n => typeof n === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(n);
const id = (object, prefix) => {
  const value = typeof object === 'string' ? object : object?.id;
  return typeof value === 'string' && value.startsWith(prefix) && value.length > prefix.length && /^[A-Za-z0-9_]+$/.test(value) ? value : null;
};
const reason = (decision, why) => ({ decision, reason: why });
const none = why => reason('no-action', why);
const hold = why => reason('hold-for-review', why);
const retry = why => reason('refetch', why);
const findItem = sub => sub?.items?.has_more === false && sub.items?.data?.length === 1 ? sub.items.data[0] : null;
const periodEnd = (sub, item) => item?.current_period_end ?? sub?.current_period_end;
const terminal = sub => ['canceled', 'incomplete_expired'].includes(sub.status);

function verifiedRead(snapshot, scope) {
  return snapshot && snapshot.platformAccount === scope.platformAccount && snapshot.object &&
    snapshot.object.livemode === scope.livemode && positiveTime(snapshot.fetchedAt) &&
    snapshot.fetchedAt <= scope.now && scope.now - snapshot.fetchedAt <= FRESH_FOR;
}

/**
 * All inputs must be server-owned. Stripe IDs and prices under binding/claim come from
 * the current ledger and project configuration, never the event payload or browser.
 * Platform account in the read envelope is independently verified by the caller.
 * Times are Unix seconds and revision values must come from the company ledger.
 */
export function inspectAddonRenewalStop({ scope, expected, currentBase, extras = [] } = {}) {
  const reject = base => ({ base, extras: [] });
  if (!scope || !positiveTime(scope.now) || !id(scope.platformAccount, 'acct_') || typeof scope.livemode !== 'boolean' ||
    !uuid(expected?.companyId) || !uuid(expected.claimId) || !id(expected.subscriptionId, 'sub_') ||
    !id(expected.customerId, 'cus_') || typeof expected.revision !== 'string' || !expected.revision) {
    return reject(hold('invalid-ledger-binding'));
  }
  // The canonical base must still be bound to the company under the same ledger generation.
  // A webhook for the old subscription is never authority after a replacement.
  if (!verifiedRead(currentBase, scope) || currentBase.ledgerRevision !== expected.revision) {
    return reject(retry('base-or-ledger-stale'));
  }
  const base = currentBase.object;
  const metadata = base.metadata;
  if (base.id !== expected.subscriptionId || id(base.customer, 'cus_') !== expected.customerId ||
    metadata?.company_id !== expected.companyId || metadata?.claim_id !== expected.claimId ||
    metadata?.cleanma_addon || metadata?.cleanma_addon_claim_id) {
    return reject(hold('unrelated-or-replaced-base'));
  }
  const baseItem = findItem(base);
  const plan = Object.values(catalog).flatMap(Object.values).find(entry => entry[0] === baseItem?.price?.id);
  if (!plan || baseItem.quantity !== 1 || baseItem.price.currency !== 'gbp' ||
    baseItem.price.recurring?.interval_count !== 1 ||
    !Object.values(catalog).some(tier => tier[baseItem.price.recurring?.interval]?.[0] === plan[0]) ||
    baseItem.price.unit_amount !== plan[1]) return reject(hold('invalid-base-price'));

  let cutoff;
  let state;
  if (base.status === 'canceled') {
    // canceled_at can be when the user requested cancellation, not when billing ended.
    cutoff = base.ended_at;
    if (!positiveTime(cutoff) || cutoff > scope.now) return reject(retry('base-end-unconfirmed'));
    state = 'ended';
  } else if (base.status === 'active' && (base.cancel_at != null || base.cancel_at_period_end === true)) {
    cutoff = base.cancel_at ?? periodEnd(base, baseItem);
    if (!positiveTime(cutoff) || cutoff <= scope.now) return reject(retry('scheduled-base-end-not-settled'));
    if (base.cancel_at_period_end === true && cutoff > periodEnd(base, baseItem)) return reject(hold('conflicting-scheduled-base-end'));
    state = 'scheduled';
  } else if (base.status === 'active' && base.cancel_at_period_end === false && base.cancel_at == null) {
    // Also the result when a cancellation is reversed. Never resume an add-on.
    return reject(none('base-continues-or-was-restored'));
  } else {
    return reject(hold('base-nonterminal-state-not-supported'));
  }
  if (!Array.isArray(extras)) return reject(hold('invalid-addon-ledger'));
  const duplicate = new Set();
  const seenClaims = new Set();
  for (const row of extras) {
    if (seenClaims.has(row?.claim?.addon)) duplicate.add(row?.claim?.addon);
    seenClaims.add(row?.claim?.addon);
  }
  return {
    base: { decision: state, cutoff },
    extras: extras.map(extra => duplicate.has(extra?.claim?.addon)
      ? hold('duplicate-addon-claim')
      : inspectExtra({ ...extra, scope, expected, cutoff, state })),
  };
}

function inspectExtra({scope, expected, cutoff, state, claim, checkout, subscription, latestInvoice}) {
  const definition = Object.hasOwn(addonDefinitions, claim?.addon) ? addonDefinitions[claim.addon] : null;
  if (!definition || !uuid(claim.id) || claim.companyId !== expected.companyId ||
    claim.customerId !== expected.customerId || !id(claim.priceId, 'price_') ||
    claim.priceId !== (Object.hasOwn(expected.addonPriceIds ?? {}, claim.addon) ? expected.addonPriceIds[claim.addon] : null) ||
    !Number.isSafeInteger(claim.quantity) || claim.quantity < 1 || claim.quantity > definition.cap) {
    return hold('unrelated-addon-claim');
  }
  if (claim.state === 'cancelled') return none('cancelled-claim-is-terminal');
  if (claim.state === 'open') {
    if (id(claim.subscriptionId, 'sub_')) return hold('checkout-and-subscription-conflict');
    if (!id(claim.checkoutSessionId, 'cs_')) return hold('checkout-session-not-recorded');
    if (!verifiedRead(checkout, scope)) return retry('checkout-snapshot-stale');
    const session = checkout.object;
    const md = session.metadata;
    if (session.id !== claim.checkoutSessionId || session.client_reference_id !== claim.id ||
      id(session.customer, 'cus_') !== claim.customerId || md?.company_id !== claim.companyId ||
      md?.cleanma_addon !== claim.addon || md?.cleanma_addon_claim_id !== claim.id ||
      session.mode !== 'subscription' || session.currency !== 'gbp' ||
      session.amount_subtotal !== definition.amount * claim.quantity) return hold('checkout-identity-mismatch');
    if (session.status === 'expired' && session.subscription == null && session.payment_status === 'unpaid') return none('checkout-already-expired');
    if (session.status !== 'open' || session.subscription != null || session.payment_status !== 'unpaid') {
      return hold('checkout-completed-or-payment-racing');
    }
    if (!positiveTime(session.expires_at) || session.expires_at <= scope.now) return retry('checkout-expiry-not-settled');
    return { ...reason('candidate-expire-open-checkout', 'only-unpaid-and-open'), checkoutSessionId:session.id };
  }
  if (claim.state !== 'bound' || !id(claim.subscriptionId, 'sub_')) return hold('invalid-addon-binding');
  if (!verifiedRead(subscription, scope)) return retry('addon-snapshot-stale');

  const sub = subscription.object;
  const md = sub.metadata;
  const item = findItem(sub);
  if (sub.id !== claim.subscriptionId || sub.id === expected.subscriptionId ||
    id(sub.customer, 'cus_') !== claim.customerId || md?.company_id !== claim.companyId ||
    md?.cleanma_addon !== claim.addon || md?.cleanma_addon_claim_id !== claim.id ||
    item?.price?.id !== claim.priceId || item.price.currency !== 'gbp' ||
    item.price.unit_amount !== definition.amount || item.price.recurring?.interval_count !== 1 ||
    item.price.recurring?.interval !== 'month' || item.quantity !== claim.quantity) return hold('addon-identity-mismatch');

  if (terminal(sub)) return none('addon-already-terminal');
  if (sub.cancel_at != null || sub.cancel_at_period_end === true) {
    // Stripe flags alone do not establish who initiated cancellation. Treat them as
    // independently set. Never clear, overwrite or accelerate an existing stop.
    const ownCutoff = sub.cancel_at ?? periodEnd(sub, item);
    if (!positiveTime(ownCutoff) || ownCutoff > cutoff) return hold('existing-addon-stop-must-not-be-overwritten');
    return none('addon-already-has-stop-at-or-before-cutoff');
  }
  if (sub.status !== 'active' || sub.cancel_at_period_end !== false || sub.schedule || sub.pause_collection) {
    return hold('addon-collection-state-not-supported');
  }
  if (!verifiedRead(latestInvoice, scope)) return retry('addon-invoice-snapshot-stale');
  const invoice = latestInvoice.object;
  if (!id(invoice, 'in_') || id(invoice, 'in_') !== id(sub.latest_invoice, 'in_') ||
    id(invoice.customer, 'cus_') !== claim.customerId ||
    (id(invoice.parent?.subscription_details?.subscription, 'sub_') || id(invoice.subscription, 'sub_')) !== sub.id ||
    invoice.currency !== 'gbp' || invoice.status !== 'paid') return hold('addon-invoice-unpaid-or-racing');

  const end = periodEnd(sub, item);
  if (!positiveTime(end) || end - scope.now <= RENEWAL_MARGIN) return hold('renewal-boundary-imminent-or-unconfirmed');
  if (state === 'ended') return hold('immediate-end-prepaid-and-invoice-policy-needed');
  if (end < cutoff) return hold('addon-would-renew-before-base-cutoff');
  if (end > cutoff) return hold('addon-has-prepaid-days-after-base-cutoff');
  return { ...reason('candidate-stop-at-aligned-period-end', 'paid-period-matches-base-cutoff'), subscriptionId:sub.id, cutoff };
}
