import {test,describe} from 'node:test';
import assert from 'node:assert/strict';
import {initiateServiceCheckout,professionalServicePrices,reconcileProfessionalService,validateServiceBrief} from '../server/professional-services.mjs';

const id='12345678-1234-1234-1234-1234567890ab';
const sessionId='cs_test_Fixture';
const ctx={company:'company-a',user:{id:'owner-a',email:'owner@example.test',email_confirmed_at:'2026-12-21T12:00:00Z'}};
const custom={service:'custom-reporting',action:'professional_service_checkout',brief:'Weekly cleaning reports by site.',amount:12345,requestId:id};
const metadata={cleanma_service_order:id};
const item={id:'price_CustomFixture',livemode:false,active:true,product:{active:true},type:'one_time',currency:'gbp',unit_amount:12345};
const initial={id:sessionId,status:'open',payment_status:'unpaid',metadata,client_reference_id:id,
  mode:'payment',currency:'gbp',amount_total:12345,livemode:false,url:'https://checkout.stripe.com/c/pay/'+sessionId};
const prices={
 CLEANMA_SERVICES_STRIPE_MODE:'test',CLEANMA_SERVICES_CHECKOUT_ENABLED:'true',
 CLEANMA_SERVICES_CUSTOM_REPORTING_AMOUNT_PENCE:'12345',CLEANMA_SERVICES_CUSTOM_REPORTING_PRICE_ID:item.id
};
function withPrices(){
 for(const [key,value] of Object.entries(prices))process.env[key]=value;
}
function fake({price=item,session=initial,orderSession=null,bind=true}={}){
 const calls=[];
 return {calls,platform:async()=>calls.push(['platform']),stripe:async(path,data,_account,idempotency)=>{
  calls.push([path,data,idempotency]);
  if(path.startsWith('prices/'))return price;
  return session;
 },db:async(route,data)=>{
  calls.push([route,data]);
  if(route==='reserve')return {id,state:'pending',createdAt:new Date().toISOString(),session:orderSession};
  if(route==='get')return {session:sessionId,price:item.id,amount:12345};
  if(route==='bind')return bind;
  return true;
 }};
}

describe('professional service intake',()=>{
 test('all services need a meaningful brief; modernisation requires a public clean URL',()=>{
   assert.equal(validateServiceBrief(custom).brief,custom.brief);
   assert.throws(()=>validateServiceBrief({...custom,brief:'   small '}),/INVALID_SERVICE_BRIEF/);
   assert.throws(()=>validateServiceBrief({...custom,service:'website-modernisation'}),/INVALID_SERVICE_BRIEF/);
   assert.throws(()=>validateServiceBrief({...custom,service:'website-modernisation',website:'https://u:p@site.test/'}),/INVALID_SERVICE_BRIEF/);
   assert.throws(()=>validateServiceBrief({...custom,service:'website-modernisation',website:'https://site.test/?key=private'}),/INVALID_SERVICE_BRIEF/);
   assert.equal(validateServiceBrief({...custom,service:'website-modernisation',website:'https://site.test'}).website,'https://site.test/');
   assert.throws(()=>validateServiceBrief({...custom,price:'price_Attacker'}),/INVALID_SERVICE_BRIEF/);
 });
 test('not enabled and unverified attempts do not call Stripe or the database',async()=>{
   const deps=fake();
   delete process.env.CLEANMA_SERVICES_CHECKOUT_ENABLED;
   assert.deepEqual(professionalServicePrices(),{prices:{}});
   await assert.rejects(initiateServiceCheckout(ctx,custom,deps),/SERVICE_CHECKOUT_UNAVAILABLE/);
   await assert.rejects(initiateServiceCheckout({...ctx,user:{...ctx.user,email_confirmed_at:null}},custom,deps),/SERVICE_OWNER_REQUIRED/);
   assert.deepEqual(deps.calls,[]);
 });
 test('one-off GBP checkout only after a saved brief; the brief is not sent to Stripe',async()=>{
   withPrices();
   const deps=fake();
   assert.deepEqual(professionalServicePrices(),{prices:{'custom-reporting':12345}});
   assert.deepEqual(await initiateServiceCheckout(ctx,custom,deps),{url:initial.url});
   const [, ,reserve,create,bind]=deps.calls;
   assert.equal(reserve[0],'reserve');
   assert.equal(reserve[1].description,custom.brief);
   assert.equal(create[0],'checkout/sessions');
   assert.equal(create[1].mode,'payment');
   assert.equal(create[1].locale,'en');
   assert.equal(create[2],'cleanma-service-'+id);
   assert.ok(!JSON.stringify(create).includes(custom.brief));
   assert.equal(bind[0],'bind');
 });
 test('price tampering and mismatched provider configuration fail closed',async()=>{
   withPrices();
   for(const [input,provider,error] of [
    [{...custom,amount:1},item,/SERVICE_PRICE_CHANGED/],
    [custom,{...item,currency:'usd'},/SERVICE_CHECKOUT_UNAVAILABLE/],
    [custom,{...item,type:'recurring'},/SERVICE_CHECKOUT_UNAVAILABLE/],
    [custom,{...item,livemode:true},/SERVICE_CHECKOUT_UNAVAILABLE/],
   ]){
    const deps=fake({price:provider});
    await assert.rejects(initiateServiceCheckout(ctx,input,deps),error);
    assert.ok(!deps.calls.some(([p])=>p==='reserve'||p==='checkout/sessions'));
   }
 });
 test('resumes the bound Stripe session and validates destination/binding',async()=>{
   withPrices();
   const deps=fake({orderSession:sessionId});
   await initiateServiceCheckout(ctx,custom,deps);
   assert.ok(deps.calls.some(([p])=>p==='checkout/sessions/'+sessionId));
   assert.ok(!deps.calls.some(([p])=>p==='checkout/sessions'));
   await assert.rejects(initiateServiceCheckout(ctx,custom,fake({bind:false})),/SERVICE_SESSION_MISMATCH/);
   await assert.rejects(initiateServiceCheckout(ctx,custom,fake({session:{...initial,url:'https://stripe.example/c/pay/'+sessionId}})),/INVALID_PROVIDER_URL/);
 });
 test('only settled canonical Stripe payment marks an order paid; unpaid completes stay pending',async()=>{
   const event={type:'checkout.session.completed',livemode:false,data:{object:{id:sessionId,metadata}}};
   const line_items={data:[{quantity:1,price:{id:item.id}}],has_more:false};
   const unpaid=fake({session:{...initial,status:'complete',line_items}});
   await reconcileProfessionalService(event,unpaid);
   assert.ok(!unpaid.calls.some(([p])=>p==='update'));
   const paid=fake({session:{...initial,status:'complete',payment_status:'paid',line_items}});
   await reconcileProfessionalService({...event,type:'checkout.session.async_payment_succeeded'},paid);
   assert.equal(paid.calls.at(-1)[1].next_state,'paid');
   const wrong=fake({session:{...initial,status:'complete',payment_status:'paid',line_items:{...line_items,data:[{quantity:1,price:{id:'price_Other'}}]}}});
   await assert.rejects(reconcileProfessionalService(event,wrong),/SERVICE_PRICE_MISMATCH/);
   const connect=fake();
   await reconcileProfessionalService({...event,account:'acct_ConnectOnly'},connect);
   assert.deepEqual(connect.calls,[]);
 });
});
