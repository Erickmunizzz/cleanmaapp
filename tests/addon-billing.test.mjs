import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addonCheckout, addonReturnOrigin, interpretAddonSubscription, parseAddonRequest } from '../server/addon-billing.mjs';

const claim = '20000000-0000-4000-8000-000000000001';
const company = '10000000-0000-4000-8000-000000000001';
const period = 1799999999;
const args = () => ({
  subscriptionId:'sub_A', expectedLive:false, priceId:'price_P',
  event:{ id:'evt_A', livemode:false }, invoice:{id:'in_A', status:'paid',customer:'cus_A',
    parent:{subscription_details:{subscription:'sub_A'}}},
  sub:{ id:'sub_A',livemode:false,customer:'cus_A',status:'active',latest_invoice:'in_A',
    metadata:{cleanma_addon:'branded_client_portal',cleanma_addon_claim_id:claim,company_id:company},
    items:{has_more:false,data:[{quantity:1,current_period_end:period,price:{
      id:'price_P',currency:'gbp',unit_amount:2900,recurring:{interval:'month',interval_count:1},
    }}]},
  },
});
test('accepts only listed server-priced monthly add-ons with a valid quantity', () => {
  assert.equal(parseAddonRequest({ addon:'branded_client_portal',quantity:1 }).definition.amount,2900);
  assert.equal(parseAddonRequest({ addon:'advanced_multibranch',quantity:3 }).definition.amount,3900);
  for (const bad of [
    {addon:'branded_client_portal',quantity:2},
    {addon:'advanced_multibranch',quantity:1,amount:1},
    {addon:'advanced_multibranch',quantity:1,company_id:company},
    {addon:'advanced_multibranch',quantity:0},
    {addon:'advanced_multibranch',quantity:51},
    {addon:'advanced_multibranch',quantity:2.5},
    {addon:'__proto__',quantity:1},
  ]) assert.throws(()=>parseAddonRequest(bad),/INVALID_ADDON_REQUEST/);
});
test('checkout remains off by default before any provider request', async () => {
  if (process.env.CLEANMA_ADDON_CHECKOUT_ENABLED === 'true') throw new Error('Use a safe local test environment.');
  await assert.rejects(addonCheckout({},{}),/ADDON_CHECKOUT_DISABLED/);
});
test('canonical Stripe invoice gates paid access and handles cancellation', () => {
  const a=args();
  const good=interpretAddonSubscription(a);
  assert.equal(good.provider_status,'active');
  assert.equal(good.paid_period_end,new Date(period*1000).toISOString());
  assert.equal(good.target_company,company);
  a.invoice.status='open';
  assert.equal(interpretAddonSubscription(a).provider_status,'incomplete');
  a.sub.status='canceled';
  assert.equal(interpretAddonSubscription(a).provider_status,'cancelled');
});
test('mismatched Stripe identity, mode, line items or currencies cannot grant access', () => {
  const bad = [
    a=>{a.invoice.customer='cus_B'},
    a=>{a.invoice.parent.subscription_details.subscription='sub_B'},
    a=>{a.event.livemode=true},
    a=>{a.sub.items.has_more=true},
    a=>{a.sub.items.data[0].quantity=2},
    a=>{a.sub.items.data[0].price.unit_amount=1},
    a=>{a.sub.items.data[0].price.currency='usd'},
    a=>{a.sub.items.data[0].price.id='price_Q'},
    a=>{a.sub.items.data[0].current_period_end=0},
  ];
  for (const mutate of bad) { const a=args(); mutate(a); assert.throws(()=>interpretAddonSubscription(a),/INVALID_ADDON_/); }
});

test('signed sandbox add-on events use their own ledger; never update the base plan', async (t) => {
  const { createHmac } = await import('node:crypto');
  const { default: handler } = await import('../api/stripe-webhook.js');
  const envKeys = {
    STRIPE_WEBHOOK_SECRET:'test-addon-webhook', STRIPE_BRANDED_CLIENT_PORTAL_PRICE_ID:'price_P',
    CLEANMA_ADDON_STRIPE_MODE:'test', STRIPE_SECRET_KEY:'test-only',
    SUPABASE_URL:'https://database.example.invalid', SUPABASE_SERVICE_ROLE_KEY:'test-only',
  };
  const old = Object.fromEntries(Object.keys(envKeys).map(key => [key,process.env[key]]));
  Object.assign(process.env,envKeys);
  t.after(()=>{for(const [key,value] of Object.entries(old)) value===undefined?delete process.env[key]:(process.env[key]=value);});
  const calls=[];
  const a=args(); a.sub.latest_invoice=a.invoice;
  t.mock.method(global,'fetch',async(url,init)=>{
    if (url.includes('/subscriptions/sub_A?')) return Response.json(a.sub);
    if (url.endsWith('/checkout/sessions/cs_test_expired')) return Response.json({
      id:'cs_test_expired',livemode:false,mode:'subscription',status:'expired',payment_status:'unpaid',
      customer:'cus_A',subscription:null,client_reference_id:claim,metadata:a.sub.metadata,
    });
    calls.push({url,body:JSON.parse(init.body)});
    return Response.json(null);
  });
  async function dispatch(type,object,id) {
    const created=Math.floor(Date.now()/1000);
    const raw=Buffer.from(JSON.stringify({type,id,created,livemode:false,data:{object}}));
    const sig=createHmac('sha256',envKeys.STRIPE_WEBHOOK_SECRET).update(created+'.').update(raw).digest('hex');
    const req={method:'POST',headers:{'stripe-signature':'t='+created+',v1='+sig},async *[Symbol.asyncIterator](){yield raw;}};
    const res={setHeader(){},end(body){this.body=body;}};
    await handler(req,res);
    return res;
  }
  const paid=await dispatch('invoice.paid',{id:'in_A',parent:{subscription_details:{subscription:'sub_A'}}},'evt_paid');
  assert.equal(paid.statusCode,200);
  assert.equal(calls.length,1);
  assert(calls[0].url.endsWith('/rpc/apply_cleanma_addon_snapshot'));
  assert.equal(calls[0].body.provider_status,'active');
  assert.equal(calls[0].body.target_addon,'branded_client_portal');
  const expired=await dispatch('checkout.session.expired',{id:'cs_test_expired',metadata:a.sub.metadata},'evt_expired');
  assert.equal(expired.statusCode,200);
  assert.equal(calls.length,2);
  assert(calls[1].url.endsWith('/rpc/close_expired_cleanma_addon_checkout'));
  assert(calls.every(call=>!call.url.includes('cleanma_payment_store')));
});


test('checkout redirects are fixed to production for live and an explicit preview for test', () => {
  assert.equal(addonReturnOrigin(true,''),'https://cleanmaapp.com');
  assert.equal(addonReturnOrigin(false,'https://cleanma-staging-123.vercel.app'),'https://cleanma-staging-123.vercel.app');
  assert.throws(()=>addonReturnOrigin(true,'https://cleanma-staging-123.vercel.app'),/CONFIGURATION_REQUIRED/);
  for (const input of ['', 'https://cleanmaapp.com', 'https://cleanmaapp.online',
    'https://cleanma-staging.vercel.app.evil.invalid', 'http://cleanma-staging.vercel.app',
    'https://cleanma-staging.vercel.app/path', 'https://user@cleanma-staging.vercel.app']) {
    assert.throws(()=>addonReturnOrigin(false,input),/CONFIGURATION_REQUIRED/);
  }
});

test('the two add-on checkouts display the exact GBP subtotal and use English', async (t) => {
  const cfg={
    CLEANMA_ADDON_CHECKOUT_ENABLED:'true',CLEANMA_ADDON_STRIPE_MODE:'test',
    CLEANMA_ADDON_CHECKOUT_ORIGIN:'https://cleanma-isolated.vercel.app',
    STRIPE_BRANDED_CLIENT_PORTAL_PRICE_ID:'price_P',
    STRIPE_ADVANCED_MULTIBRANCH_PRICE_ID:'price_B',
    STRIPE_PLATFORM_ACCOUNT_ID:'acct_Sandbox',
    STRIPE_SECRET_KEY:'test-only',SUPABASE_URL:'https://database.example.invalid',
    SUPABASE_SERVICE_ROLE_KEY:'test-only',
  };
  const old=Object.fromEntries(Object.keys(cfg).map(key=>[key,process.env[key]]));
  Object.assign(process.env,cfg);
  t.after(()=>{for(const [key,value] of Object.entries(old)) value===undefined?delete process.env[key]:(process.env[key]=value);});
  const owner='10000000-0000-4000-8000-000000000002';
  let currency='gbp', adjustment=0;
  t.mock.method(global,'fetch',async(url,init)=>{
    if (url.endsWith('/account')) return Response.json({id:cfg.STRIPE_PLATFORM_ACCOUNT_ID});
    if (url.includes('/prices/')) return Response.json({
      id:url.split('/').at(-1),active:true,livemode:false,currency:'gbp',
      unit_amount:url.endsWith('price_P')?2900:3900,recurring:{interval:'month',interval_count:1},
    });
    if (url.endsWith('/claim_cleanma_addon_checkout')) {
      const request=JSON.parse(init.body);
      return Response.json({id:claim,company_id:company,owner_id:owner,addon_key:request.target_addon,quantity:request.requested_quantity,
        price_id:request.configured_price,customer_id:'cus_Test',state:'open',created_at:new Date().toISOString()});
    }
    if (!url.endsWith('/checkout/sessions')) throw new Error('UNEXPECTED_PROVIDER_REQUEST');
    const data=init.body;
    assert.equal(data.get('locale'),'en');
    assert.equal(data.get('currency'),'gbp');
    assert.equal(data.get('adaptive_pricing[enabled]'),'false');
    const amount=(data.get('line_items[0][price]')==='price_P'?2900:3900)*Number(data.get('line_items[0][quantity]'));
    return Response.json({id:'cs_test_only',livemode:false,customer:'cus_Test',status:'open',
      client_reference_id:claim,currency,amount_subtotal:amount+adjustment,url:'https://checkout.stripe.com/c/pay/cs_test_only'});
  });
  const open=(addon,quantity)=>addonCheckout({company,user:{id:owner}},{addon,quantity});
  assert.match((await open('branded_client_portal',1)).url,/checkout\.stripe\.com/);
  assert.match((await open('advanced_multibranch',2)).url,/checkout\.stripe\.com/);
  currency='eur';
  await assert.rejects(open('branded_client_portal',1),/INVALID_ADDON_SESSION/);
  currency='gbp'; adjustment=-1;
  await assert.rejects(open('advanced_multibranch',2),/INVALID_ADDON_SESSION/);
});
