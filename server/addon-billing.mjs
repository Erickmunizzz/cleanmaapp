import { env, platform, request, stripe } from './payments.mjs';

export const addonDefinitions = Object.freeze({
  branded_client_portal: Object.freeze({ envKey: 'STRIPE_BRANDED_CLIENT_PORTAL_PRICE_ID', amount: 2900, cap: 1 }),
  advanced_multibranch: Object.freeze({ envKey: 'STRIPE_ADVANCED_MULTIBRANCH_PRICE_ID', amount: 3900, cap: 50 }),
});
const stripeId = (v, prefix) => {
  const id = typeof v === 'string' ? v : v?.id;
  return typeof id === 'string' && id.startsWith(prefix) && /^[A-Za-z0-9_]+$/.test(id) ? id : null;
};
const isUuid = v => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const allowed = key => typeof key === 'string' && Object.hasOwn(addonDefinitions, key) ? addonDefinitions[key] : null;
const known = ['OWNER_REQUIRED','INVALID_ADDON_REQUEST','BASE_PLAN_REQUIRED','ADDON_SUBSCRIPTION_EXISTS',
  'ADDON_CHECKOUT_PENDING','INVALID_ADDON_SNAPSHOT','UNKNOWN_ADDON_CHECKOUT','ADDON_SUBSCRIPTION_CONFLICT'];
const rpc = (name, params) => request(env('SUPABASE_URL')+'/rest/v1/rpc/'+name, {
  method: 'POST',
  headers: {
    apikey: env('SUPABASE_SERVICE_ROLE_KEY'),
    Authorization: 'Bearer '+env('SUPABASE_SERVICE_ROLE_KEY'),
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(params),
}, known);

function addonMode() {
  const mode = process.env.CLEANMA_ADDON_STRIPE_MODE;
  if (!['test', 'live'].includes(mode)) throw new Error('CONFIGURATION_REQUIRED');
  return mode === 'live';
}
// The return URL is a deployment setting, never a request header or browser input.
export function addonReturnOrigin(live, configured = process.env.CLEANMA_ADDON_CHECKOUT_ORIGIN) {
  if (live) {
    if (configured && configured !== 'https://cleanmaapp.com') throw new Error('CONFIGURATION_REQUIRED');
    return 'https://cleanmaapp.com';
  }
  let url;
  try { url = new URL(configured); } catch { throw new Error('CONFIGURATION_REQUIRED'); }
  if (url.protocol !== 'https:' || configured !== url.origin ||
    !/^[a-z0-9][a-z0-9-]{0,62}\.vercel\.app$/.test(url.hostname) || url.port) {
    throw new Error('CONFIGURATION_REQUIRED');
  }
  return url.origin;
}
export function parseAddonRequest(input) {
  if (!input || typeof input !== 'object' ||
    Object.keys(input).some(key => !['action','addon','quantity'].includes(key))) throw new Error('INVALID_ADDON_REQUEST');
  const definition = allowed(input.addon);
  if (!definition || !Number.isSafeInteger(input.quantity) || input.quantity < 1 || input.quantity > definition.cap) {
    throw new Error('INVALID_ADDON_REQUEST');
  }
  return { addon: input.addon, quantity: input.quantity, definition };
}

function checkPrice(price, expected, id) {
  return price?.id === id && price.currency === 'gbp' && price.unit_amount === expected.amount &&
    price.recurring?.interval === 'month' && price.recurring?.interval_count === 1;
}

export function interpretAddonSubscription({sub, invoice, event, subscriptionId, expectedLive, priceId}) {
  const md = sub?.metadata;
  const definition = allowed(md?.cleanma_addon);
  const item = sub?.items?.data?.[0];
  if (!definition || !isUuid(md?.cleanma_addon_claim_id) || !isUuid(md?.company_id) ||
    !stripeId(subscriptionId,'sub_') || sub.id !== subscriptionId || sub.livemode !== expectedLive ||
    event.livemode !== expectedLive || !stripeId(sub.customer,'cus_') ||
    sub.items?.has_more !== false || sub.items?.data?.length !== 1 ||
    !Number.isSafeInteger(item?.quantity) || item.quantity < 1 || item.quantity > definition.cap ||
    !checkPrice(item?.price,definition,priceId)) throw new Error('INVALID_ADDON_SNAPSHOT');

  const invoiceMatches = Boolean(invoice && stripeId(invoice,'in_') &&
    stripeId(invoice,'in_') === stripeId(sub.latest_invoice,'in_') &&
    stripeId(invoice.customer,'cus_') === stripeId(sub.customer,'cus_') &&
    (stripeId(invoice.parent?.subscription_details?.subscription,'sub_') ||
      stripeId(invoice.subscription,'sub_')) === subscriptionId);

  let status;
  switch (sub.status) {
    case 'active':
      if (!invoiceMatches) throw new Error('INVALID_ADDON_INVOICE');
      status = invoice.status === 'paid' ? 'active' : 'incomplete';
      break;
    case 'canceled':
    case 'incomplete_expired': status = 'cancelled'; break;
    case 'past_due':
    case 'unpaid':
    case 'paused': status = 'past_due'; break;
    case 'trialing':
    case 'incomplete': status = 'incomplete'; break;
    default: throw new Error('INVALID_ADDON_SNAPSHOT');
  }

  const period = item.current_period_end ?? sub.current_period_end;
  const periodOk = Number.isSafeInteger(period) && period > 0 && period < 5000000000;
  if (status === 'active' && !periodOk) throw new Error('INVALID_ADDON_SNAPSHOT');
  return {
    event_id: event.id,
    claim_id: md.cleanma_addon_claim_id,
    target_company: md.company_id,
    target_addon: md.cleanma_addon,
    customer_id: stripeId(sub.customer,'cus_'),
    price_id: priceId,
    quantity: item.quantity,
    provider_subscription: subscriptionId,
    provider_status: status,
    paid_period_end: periodOk ? new Date(period * 1000).toISOString() : null,
  };
}

export async function reconcileAddonSubscription(sub, event, subscriptionId, observedAt) {
  const definition = allowed(sub.metadata?.cleanma_addon);
  if (!definition) throw new Error('INVALID_ADDON_SNAPSHOT');
  const invoiceId = stripeId(sub.latest_invoice, 'in_');
  const invoice = typeof sub.latest_invoice === 'string' && invoiceId
    ? await stripe('invoices/' + invoiceId)
    : sub.latest_invoice;
  // Refetched invoice and subscription sometimes settle in separate writes; allow Stripe's retry to fix this.
  if (event.type === 'invoice.paid' && invoice?.id === event.data?.object?.id &&
    invoice.status === 'paid' && ['incomplete','past_due','unpaid'].includes(sub.status)) {
    throw new Error('STRIPE_STATE_NOT_SETTLED');
  }
  const snapshot = interpretAddonSubscription({sub, invoice, event, subscriptionId, expectedLive:addonMode(), priceId:env(definition.envKey)});
  await rpc('apply_cleanma_addon_snapshot',{...snapshot,observed_at:observedAt});
}

export async function addonCheckout(ctx,input) {
  if (process.env.CLEANMA_ADDON_CHECKOUT_ENABLED !== 'true') throw new Error('ADDON_CHECKOUT_DISABLED');
  const { addon, quantity, definition } = parseAddonRequest(input);
  const live = addonMode();
  const returnOrigin = addonReturnOrigin(live);
  const priceId = env(definition.envKey);
  await platform();
  const price = await stripe('prices/'+priceId);
  if (!price?.active || price.livemode !== live || !checkPrice(price,definition,priceId)) throw new Error('INVALID_ADDON_PRICE');
  const claim = await rpc('claim_cleanma_addon_checkout',{
    target_company:ctx.company,target_owner:ctx.user.id,target_addon:addon,
    requested_quantity:quantity,configured_price:priceId,
  });
  if (!isUuid(claim?.id) || claim.company_id !== ctx.company || claim.owner_id !== ctx.user.id ||
    claim.addon_key !== addon || claim.quantity !== quantity || claim.price_id !== priceId ||
    !stripeId(claim.customer_id,'cus_') || claim.state !== 'open') throw new Error('INVALID_ADDON_CLAIM');
  // Do not retry a checkout beyond the provider's minimum idempotency retention.
  // An abandoned or expired claim requires an audited recovery; never risk a second charge.
  const start = Math.floor(Date.parse(claim.created_at)/1000);
  const age = Math.floor(Date.now()/1000) - start;
  if (!Number.isSafeInteger(start) || age < -30 || age >= 22*3600) throw new Error('ADDON_CHECKOUT_PENDING');
  const metadata = { company_id:ctx.company,cleanma_addon:addon,cleanma_addon_claim_id:claim.id };
  const data = {
    mode:'subscription',customer:claim.customer_id,client_reference_id:claim.id,currency:'gbp',locale:'en',
    'adaptive_pricing[enabled]':'false',
    'line_items[0][price]':priceId,'line_items[0][quantity]':String(quantity),
    success_url:returnOrigin+'/planos?addon_checkout=returned',
    cancel_url:returnOrigin+'/planos?addon_checkout=cancelled',
  };
  for (const [k,v] of Object.entries(metadata)) { data['metadata['+k+']']=v; data['subscription_data[metadata]['+k+']']=v; }
  const session = await stripe('checkout/sessions',data,undefined,'cleanma-addon-'+claim.id);
  let url;
  try { url = new URL(session.url); } catch { throw new Error('ADDON_CHECKOUT_PENDING'); }
  if (!stripeId(session.id,'cs_') || session.livemode !== live ||
    stripeId(session.customer,'cus_') !== claim.customer_id ||
    session.client_reference_id !== claim.id || session.status !== 'open' ||
    session.currency !== 'gbp' || session.amount_subtotal !== definition.amount * quantity ||
    url.origin !== 'https://checkout.stripe.com' || url.username || url.password) throw new Error('INVALID_ADDON_SESSION');
  return { url:url.href };
}

export async function reconcileExpiredAddonCheckout(event) {
  const id = stripeId(event?.data?.object?.id,'cs_');
  if (!id || !stripeId(event?.id,'evt_')) throw new Error('INVALID_ADDON_SESSION');
  const session = await stripe('checkout/sessions/'+id);
  const info = session.metadata;
  if (session.id !== id || session.livemode !== addonMode() || event.livemode !== session.livemode ||
    session.mode !== 'subscription' || session.status !== 'expired' || session.payment_status !== 'unpaid' ||
    session.subscription != null || !stripeId(session.customer,'cus_') ||
    !isUuid(info?.cleanma_addon_claim_id) || session.client_reference_id !== info.cleanma_addon_claim_id ||
    !isUuid(info?.company_id) || !allowed(info?.cleanma_addon)) throw new Error('INVALID_ADDON_SESSION');
  await rpc('close_expired_cleanma_addon_checkout',{
    event_id:event.id,claim_id:info.cleanma_addon_claim_id,target_company:info.company_id,
    target_addon:info.cleanma_addon,customer_id:stripeId(session.customer,'cus_'),
  });
}

export async function addonBillingOptions(ctx) {
  const enabled = process.env.CLEANMA_ADDON_CHECKOUT_ENABLED === 'true' &&
    Object.values(addonDefinitions).every(definition => stripeId(process.env[definition.envKey],'price_'));
  if (!enabled) return { enabled:false, addOns:[] };
  addonMode();
  const status = await rpc('get_cleanma_addon_status',{ target_company:ctx.company,target_owner:ctx.user.id });
  return { enabled:true, addOns:Object.entries(addonDefinitions).map(([id,definition])=>({
    id, amount:definition.amount, maximum:definition.cap,
    quantity:status[id]?.quantity ?? 0, state:status[id]?.state ?? 'available',
  })) };
}
