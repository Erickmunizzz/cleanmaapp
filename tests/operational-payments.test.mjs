import test from 'node:test';
import assert from 'node:assert/strict';
import {quickLink, connectionStatus} from '../server/payments.mjs';
import xeroCallback from '../api/xero/callback.js';

const ctx={company:'00000000-0000-4000-8000-000000000001',user:{id:'00000000-0000-4000-8000-000000000002'}};
const input={gateway:'stripe',amount:10000,description:'Cleaning',request_id:'00000000-0000-4000-8000-000000000003',client_id:'00000000-0000-4000-8000-000000000004'};

function configure(t){
 const values={SUPABASE_URL:'https://database.example.invalid',SUPABASE_SERVICE_ROLE_KEY:'test-service',STRIPE_SECRET_KEY:'test-stripe',STRIPE_PLATFORM_ACCOUNT_ID:'acct_platform'};
 const previous=Object.fromEntries(Object.keys(values).map(key=>[key,process.env[key]]));
 Object.assign(process.env,values);
 t.after(()=>{for(const [key,value] of Object.entries(previous)){if(value===undefined)delete process.env[key];else process.env[key]=value;}});
}
function mockConnect(t,{client=true,card='active',bound='acct_cleaner'}={}){
 configure(t);
 return t.mock.method(globalThis,'fetch',async(url,options)=>{
  const parsed=new URL(url);
  if(parsed.pathname.endsWith('/cleanma_payment_store')){
   const {action}=JSON.parse(options.body);
   if(action==='status')return Response.json([]);
   if(action==='subscription')return Response.json({plan:'growth',status:'active',current_period_end:null});
  }
  if(parsed.pathname.endsWith('/clients')){
   assert.equal(parsed.searchParams.get('company_id'),'eq.'+ctx.company);
   assert.equal(parsed.searchParams.get('id'),'eq.'+input.client_id);
   assert.equal(parsed.searchParams.get('is_archived'),'eq.false');
   return Response.json(client?[{id:input.client_id}]:[]);
  }
  if(parsed.pathname.endsWith('/cleanma_stripe_express_store'))return Response.json({stripe_account_id:bound});
  if(parsed.pathname==='/v1/account')return Response.json({id:'acct_platform'});
  if(parsed.pathname==='/v1/accounts/'+bound)return Response.json({id:bound,type:'standard',charges_enabled:true,details_submitted:true,payouts_enabled:true,capabilities:{card_payments:card}});
  assert.fail('Checkout must not start for this case: '+url);
 });
}

test('one-off Checkout rejects a client outside the active workspace before calling Stripe', async t=>{
 const mock=mockConnect(t,{client:false});
 await assert.rejects(()=>quickLink(ctx,input),/CLIENT_NOT_AVAILABLE/);
 assert.equal(mock.mock.calls.some(call=>String(call.arguments[0]).startsWith('https://api.stripe.com/')),false);
});

test('one-off Checkout and status both respect pending card capability', async t=>{
 mockConnect(t,{card:'pending'});
 await assert.rejects(()=>quickLink(ctx,input),/STRIPE_ACCOUNT_NOT_READY/);
 const [stripe]=await connectionStatus(ctx);
 assert.equal(stripe.connected,true);
 assert.equal(stripe.card_payments_active,false);
});

test('one-off Checkout never treats the platform Stripe account as its merchant', async t=>{
 mockConnect(t,{bound:'acct_platform'});
 await assert.rejects(()=>quickLink(ctx,input),/STRIPE_ACCOUNT_MISMATCH/);
 const [stripe]=await connectionStatus(ctx);
 assert.equal(stripe.status_unavailable,true);
});

test('Xero expired links return safely to integration settings without provider side effects',async()=>{
 const headers={};
 const res={setHeader:(key,value)=>{headers[key]=value;},end(){}};
 await xeroCallback({method:'GET',url:'/api/xero/callback',headers:{}},res);
 assert.equal(res.statusCode,303);
 assert.equal(headers['Cache-Control'],'no-store');
 assert.equal(headers.Location,'https://cleanmaapp.com/admin/settings?finance=integrations&integration=xero_expired');
});

test('Xero deny and invalid-scope failures return safe notices without reflecting provider details',async t=>{
 configure(t);
 const state='a'.repeat(64);
 const mock=t.mock.method(globalThis,'fetch',async(url,options)=>{
  assert.ok(url.endsWith('/cleanma_payment_store'));
  assert.equal(JSON.parse(options.body).action,'consume_state');
  return Response.json({provider:'xero',company_id:ctx.company,user_id:ctx.user.id});
 });
 for(const [error,outcome] of [['access_denied','xero_cancelled'],['invalid_scope','xero_config_required']]){
  const headers={};
  const res={setHeader:(key,value)=>{headers[key]=value;},end(){}};
  await xeroCallback({method:'GET',url:'/api/xero/callback?state='+state+'&error='+error+'&error_description=private-provider-detail',headers:{cookie:'cleanma_oauth='+state}},res);
  assert.equal(res.statusCode,303);
  assert.equal(headers.Location,'https://cleanmaapp.com/admin/settings?finance=integrations&integration='+outcome);
  assert.match(headers['Set-Cookie'],/Max-Age=0; Path=\/api\/xero\/callback/);
 }
 assert.equal(mock.mock.callCount(),2);
});
