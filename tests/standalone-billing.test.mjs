import assert from 'node:assert/strict';
import {test} from 'node:test';
import {beginStandalonePayment,checkoutPayload,reconcileStandaloneEvent} from '../server/standalone-billing.mjs';
const id='12345678-9123-4123-8123-123456789abc',sku='branded_client_portal',price='price_Portal',
 company='11111111-1111-4111-8111-111111111111',user='22222222-2222-4222-8222-222222222222';
const livePrice={id:price,active:true,livemode:true,currency:'gbp',unit_amount:2900,tax_behavior:'inclusive',
 recurring:{interval:'month',interval_count:1},product:{active:true}};
const openSession={id:'cs_live_ABC',client_reference_id:id,livemode:true,mode:'subscription',status:'open',
 metadata:{cleanma_standalone_order:id},url:'https://checkout.stripe.com/c/pay/cs_live_ABC'};
test('checkout is a new paid subscription after the app trial, never a Stripe trial',()=>{
 const values=checkoutPayload({orderId:id,email:'owner@example.com',sku,price,quantity:1});
 assert.equal(values['subscription_data[trial_period_days]'],undefined);
 assert.equal(values['automatic_tax[enabled]'],'false');
 assert.equal(values['adaptive_pricing[enabled]'],'false');
 assert.equal(values.currency,'gbp');
 assert.equal(values['line_items[0][quantity]'],'1');
 assert.throws(()=>checkoutPayload({orderId:id,email:'owner@example.com',sku:'starter',price,quantity:1}),/INVALID_STANDALONE_REQUEST/);
 assert.throws(()=>checkoutPayload({orderId:id,email:'owner@example.com',sku,price,quantity:2}),/INVALID_STANDALONE_REQUEST/);
});
test('checkout respects trial guard; a repeat click reuses the bound session',async t=>{
 const env={CLEANMA_STANDALONE_CHECKOUT_ENABLED:'true',CLEANMA_STANDALONE_STRIPE_MODE:'live',
  CLEANMA_STANDALONE_PORTAL_PRICE_ID:price,SUPABASE_URL:'https://example.supabase.test',
  SUPABASE_SERVICE_ROLE_KEY:'fixture',STRIPE_SECRET_KEY:'fixture',STRIPE_PLATFORM_ACCOUNT_ID:'acct_Fixture'};
 for(const [k,v] of Object.entries(env)){const old=process.env[k];process.env[k]=v;t.after(()=>old===undefined?delete process.env[k]:process.env[k]=old);}
 let beforeExpiry=true,reservation=null,checkoutCalls=0;
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  const path=new URL(url).pathname;
  const response=x=>new Response(JSON.stringify(x));
  if(path==='/v1/account')return response({id:'acct_Fixture'});
  if(path==='/v1/prices/'+price)return response(livePrice);
  if(path.endsWith('_reserve_checkout')){
   const payload=JSON.parse(init.body);assert.equal(payload.target_company,company);assert.equal(payload.actor,user);
   return response(beforeExpiry?{state:'trial-required'}:{state:'pending',id,session:reservation,createdAt:new Date().toISOString()});
  }
  if(path==='/v1/checkout/sessions'&&init.method==='POST'){
   checkoutCalls++;assert.equal(init.headers['Idempotency-Key'],'cleanma-standalone-'+id);
   assert.equal(init.body.get('line_items[0][price]'),price);return response(openSession);
  }
  if(path.endsWith('_bind_checkout')){reservation=JSON.parse(init.body).session_id;return response(true);}
  if(path==='/v1/checkout/sessions/'+openSession.id)return response(openSession);
  throw new Error(path);
 });
 const ctx={company,user:{id:user,email:'owner@example.com'}};
 assert.deepEqual(await beginStandalonePayment(ctx,{product:sku,quantity:1}),{blocked:'trial-required'});
 assert.equal(checkoutCalls,0);beforeExpiry=false;
 assert.equal((await beginStandalonePayment(ctx,{product:sku,quantity:1})).url,openSession.url);
 assert.equal((await beginStandalonePayment(ctx,{product:sku,quantity:1})).url,openSession.url);
 assert.equal(checkoutCalls,1);
});
test('webhook binds canonical paid state and rejects a different Checkout customer',async t=>{
 const env={CLEANMA_STANDALONE_CHECKOUT_ENABLED:'true',CLEANMA_STANDALONE_STRIPE_MODE:'live',
  CLEANMA_STANDALONE_PORTAL_PRICE_ID:price,SUPABASE_URL:'https://example.supabase.test',
  SUPABASE_SERVICE_ROLE_KEY:'fixture',STRIPE_SECRET_KEY:'fixture'};
 for(const [k,v] of Object.entries(env)){const old=process.env[k];process.env[k]=v;t.after(()=>old===undefined?delete process.env[k]:process.env[k]=old);}
 let granted=[],wrong=false;
 const sub={id:'sub_Portal',customer:'cus_Portal',livemode:true,status:'active',
  metadata:{cleanma_standalone_order:id},items:{data:[{price:livePrice,quantity:1,current_period_end:Math.floor(Date.now()/1000)+10000}]},
  latest_invoice:{status:'paid',currency:'gbp',customer:'cus_Portal',parent:{subscription_details:{subscription:'sub_Portal'}}}};
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  const path=new URL(url).pathname;
  let v;
  if(path==='/v1/subscriptions/sub_Portal')v=sub;
  else if(path.endsWith('_checkout_record'))v={id,mode:'live',session:openSession.id,product:sku,quantity:1,price};
  else if(path==='/v1/checkout/sessions/'+openSession.id)v={...openSession,status:'complete',subscription:sub.id,customer:wrong?'cus_Other':sub.customer};
  else if(path.endsWith('_record_snapshot')){granted.push(JSON.parse(init.body));v=true;}
  else throw new Error(path);
  return new Response(JSON.stringify(v));
 });
 const event={type:'invoice.paid',livemode:true,data:{object:{parent:{subscription_details:{subscription:sub.id}}}}};
 await reconcileStandaloneEvent({...event,account:'acct_Connected'});assert.equal(granted.length,0);
 await reconcileStandaloneEvent(event);assert.equal(granted[0].new_status,'active');
 wrong=true;await assert.rejects(()=>reconcileStandaloneEvent(event),/CHECKOUT_MISMATCH/);assert.equal(granted.length,1);
 wrong=false;sub.status='canceled';await reconcileStandaloneEvent(event);assert.equal(granted[1].new_status,'closed');
});
