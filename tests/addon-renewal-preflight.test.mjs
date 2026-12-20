import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from '../server/payments.mjs';
import { inspectAddonRenewalStop } from '../server/addon-renewal-preflight.mjs';

const now = 1_800_000_000, end = now + 7200;
const companyId = '00823cd0-f622-4d04-a367-4bcd521e2bc3';
const baseClaim = 'ab142d22-df62-4775-bca7-ee26f334c3b7';
const addonClaim = 'f21a7a96-5ce8-40dd-aadf-25bd4da3b0a4';
const scope = { now, platformAccount:'acct_review', livemode:false };
const expected = { companyId, subscriptionId:'sub_base', customerId:'cus_demo', claimId:baseClaim, revision:'ledger-2',
  addonPriceIds: { branded_client_portal: 'price_brand_review' } };
const envelope = object => ({platformAccount:scope.platformAccount,fetchedAt:now-5,object:{livemode:false,...object}});
const item = (price, amount, when = end, interval = 'month') => ({
  quantity:1, current_period_end:when, price:{id:price,unit_amount:amount,currency:'gbp',recurring:{interval,interval_count:1}},
});
const base = () => ({...envelope({
  id:expected.subscriptionId, customer:expected.customerId, status:'active', cancel_at_period_end:true,
  metadata:{ company_id:companyId, claim_id:baseClaim },
  items:{has_more:false,data:[item(...catalog.starter.month)]},
}),ledgerRevision:expected.revision});
const addonMeta = { company_id:companyId, cleanma_addon:'branded_client_portal', cleanma_addon_claim_id:addonClaim };
const claim = () => ({
  id:addonClaim, addon:'branded_client_portal', companyId, customerId:expected.customerId,
  priceId:'price_brand_review', quantity:1, subscriptionId:'sub_extra', state:'bound',
});
const sub = () => ({
  claim:claim(),
  subscription:envelope({
    id:'sub_extra', customer:expected.customerId, status:'active', cancel_at_period_end:false,
    latest_invoice:'in_paid', metadata:addonMeta, items:{has_more:false,data:[item('price_brand_review',2900)]},
  }),
  latestInvoice:envelope({
    id:'in_paid', customer:expected.customerId, currency:'gbp', status:'paid', parent:{subscription_details:{subscription:'sub_extra'}},
  }),
});
const checkout = () => ({
  claim:{...claim(), state:'open', subscriptionId:null, checkoutSessionId:'cs_test_sim'},
  checkout:envelope({
    id:'cs_test_sim', customer:expected.customerId, status:'open', payment_status:'unpaid', mode:'subscription',
    client_reference_id:addonClaim, metadata:addonMeta, expires_at:now+2000, currency:'gbp', amount_subtotal:2900,
  }),
});
const run = (extra, currentBase = base(), opts = {}) =>
  inspectAddonRenewalStop({scope,expected,currentBase,extras:extra ? [extra] : [],...opts});
const extraReason = (extra, b, opts) => run(extra,b,opts).extras[0]?.reason;

test('only exact aligned paid periods generate a subscription stop candidate', () => {
  assert.deepEqual(run(sub()).extras[0], {
    decision:'candidate-stop-at-aligned-period-end',reason:'paid-period-matches-base-cutoff',subscriptionId:'sub_extra',cutoff:end,
  });
  const later = sub(); later.subscription.object.items.data[0].current_period_end = end+1;
  assert.equal(extraReason(later),'addon-has-prepaid-days-after-base-cutoff');
  const earlier = sub(); earlier.subscription.object.items.data[0].current_period_end = end-1;
  assert.equal(extraReason(earlier),'addon-would-renew-before-base-cutoff');
  const near = sub(), b = base();
  near.subscription.object.items.data[0].current_period_end = now + 300;
  b.object.items.data[0].current_period_end = now+300;
  assert.equal(extraReason(near,b),'renewal-boundary-imminent-or-unconfirmed');
});

test('instant cutoff uses actual ended_at and never auto-cancels prepaid extras or an in-flight invoice', () => {
  const b = base(); Object.assign(b.object,{status:'canceled',ended_at:now-10,canceled_at:now-1000});
  const x = sub();
  assert.equal(run(x,b).base.cutoff,now-10);
  assert.equal(extraReason(x,b),'immediate-end-prepaid-and-invoice-policy-needed');
  x.latestInvoice.object.status = 'open';
  assert.equal(extraReason(x,b),'addon-invoice-unpaid-or-racing');
  delete b.object.ended_at;
  assert.equal(run(x,b).base.reason,'base-end-unconfirmed');
});

test('schedule reversal, stale and replaced base events do not change add-ons', () => {
  let b = base(); b.object.cancel_at_period_end = false;
  assert.deepEqual(run(sub(),b),{base:{decision:'no-action',reason:'base-continues-or-was-restored'},extras:[]});
  b = base(); b.ledgerRevision = 'ledger-1';
  assert.equal(run(sub(),b).base.reason,'base-or-ledger-stale');
  b = base(); b.fetchedAt = now-31;
  assert.equal(run(sub(),b).base.reason,'base-or-ledger-stale');
  b = base(); b.object.id = 'sub_older';
  assert.equal(run(sub(),b).base.reason,'unrelated-or-replaced-base');
  b = base(); b.object.status = 'past_due';
  assert.equal(run(sub(),b).base.reason,'base-nonterminal-state-not-supported');
});

test('foreign platform, strings that collide with base binding, quantity and claim mismatch fail closed', () => {
  const x = sub(); x.subscription.platformAccount='acct_other';
  assert.equal(extraReason(x),'addon-snapshot-stale');
  const y = sub(); y.claim.subscriptionId=expected.subscriptionId; y.subscription.object.id=expected.subscriptionId;
  assert.equal(extraReason(y),'addon-identity-mismatch');
  const z = sub(); z.subscription.object.items.data[0].quantity=2;
  assert.equal(extraReason(z),'addon-identity-mismatch');
  const wrongSku = sub(); wrongSku.claim.priceId='price_wrong'; wrongSku.subscription.object.items.data[0].price.id='price_wrong';
  assert.equal(extraReason(wrongSku),'unrelated-addon-claim');
  const unsafe = checkout(); unsafe.expected = {companyId:'unrelated',customerId:'cus_wrong'};
  assert.equal(run(unsafe).extras[0].decision,'candidate-expire-open-checkout');
});

test('existing extra stop or independently terminal stays untouched', () => {
  const x = sub(); x.subscription.object.cancel_at_period_end = true;
  assert.equal(run(x).extras[0].decision,'no-action');
  x.subscription.object.cancel_at=end+100;
  assert.equal(extraReason(x),'existing-addon-stop-must-not-be-overwritten');
  x.subscription.object.status='canceled';
  assert.equal(extraReason(x),'addon-already-terminal');
  x.claim.state='cancelled';
  assert.equal(extraReason(x),'cancelled-claim-is-terminal');
});

test('session must be bound, unpaid, open, and re-observed: completion/expiry race cannot be ignored', () => {
  const x = checkout();
  assert.deepEqual(run(x).extras[0],{
    decision:'candidate-expire-open-checkout',reason:'only-unpaid-and-open',checkoutSessionId:'cs_test_sim',
  });
  x.checkout.object.status = 'complete'; x.checkout.object.subscription='sub_created';
  assert.equal(extraReason(x),'checkout-completed-or-payment-racing');
  x.checkout.object.status = 'expired'; x.checkout.object.subscription=null;
  assert.equal(extraReason(x),'checkout-already-expired');
  x.claim.checkoutSessionId=null;
  assert.equal(extraReason(x),'checkout-session-not-recorded');
});

test('duplicate claims and stale/cross-customer invoices never produce a candidate', () => {
  const x = sub(); x.latestInvoice.object.customer='cus_other';
  assert.equal(extraReason(x),'addon-invoice-unpaid-or-racing');
  assert.ok(run(null,base(),{extras:[sub(),sub()]}).extras.every(result=>result.reason==='duplicate-addon-claim'));
  const y=sub(); y.latestInvoice.fetchedAt=now-60;
  assert.equal(extraReason(y),'addon-invoice-snapshot-stale');
});
