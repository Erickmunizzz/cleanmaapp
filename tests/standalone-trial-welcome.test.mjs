import assert from 'node:assert/strict';
import { test } from 'node:test';
import handler from '../api/standalone-billing.js';
import { welcomeMail } from '../supabase/functions/standalone-trial-mail/message.ts';

const company = '10000000-0000-4000-8000-000000000001';
const uid = '20000000-0000-4000-8000-000000000001';
const sku = 'branded_client_portal';
const email = 'owner@example.invalid';
const endsAt = '2026-12-29T10:00:00.000Z';
function response() {
  return {statusCode:0, setHeader(){}, end(body){this.body=JSON.parse(body);}};
}
function mock(t, overrides = {}) {
  process.env.SUPABASE_URL = 'https://supabase.example.invalid';
  process.env.SUPABASE_ANON_KEY = 'public-placeholder';
  process.env.CLEANMA_INVITE_MAIL_SECRET = 'x'.repeat(43);
  const calls = [];
  let activated = false;
  t.mock.method(globalThis, 'fetch', async (address, init) => {
    const url = new URL(address);
    calls.push(url.pathname);
    assert.equal(url.origin, 'https://supabase.example.invalid');
    if (url.pathname === '/auth/v1/user') {
      const user = { id:uid, email, email_confirmed_at: '2026-12-16T00:00:00Z', ...overrides.user };
      assert.equal(init.headers.Authorization,'Bearer fake.jwt.token');
      return Response.json(user);
    }
    if (url.pathname === '/rest/v1/profiles') {
      assert.equal(url.searchParams.get('id'),'eq.'+uid);
      return Response.json([{id:uid,role:'owner',is_active:true,company_id:company,...overrides.profile}]);
    }
    if (url.pathname === '/rest/v1/rpc/cleanma_standalone_activate_trial') {
      assert.deepEqual(JSON.parse(init.body), { sku });
      assert.equal(init.headers.Authorization,'Bearer fake.jwt.token');
      if (overrides.denyTrial) return Response.json({code:'42501'},{status:403});
      const created = !activated;
      activated = true;
      return Response.json({ endsAt, created });
    }
    if (url.pathname === '/functions/v1/standalone-trial-mail') {
      assert.equal(init.headers['X-CleanMa-Mail-Key'],'x'.repeat(43));
      const request = JSON.parse(init.body);
      assert.equal(request.to,email);
      assert.equal(request.sku,sku);
      assert.equal(request.endsAt,endsAt);
      assert.match(request.id,/^[a-f0-9]{64}$/);
      if (overrides.failMail) return Response.json({message:'TEMPORARY'},{status:502});
      return Response.json({message:'ACCEPTED_BY_SMTP'});
    }
    throw new Error('Unexpected destination, no network permitted');
  });
  const post = async (body={action:'start_trial',sku}, origin='https://cleanmaapp.com') => {
    const res = response();
    await handler({method:'POST',body,headers:{origin,authorization:'Bearer fake.jwt.token'}},res);
    return res;
  };
  return {calls,post};
}

test('double activation makes one Zoho request from verified Auth identity only', async (t) => {
  const {calls,post}=mock(t);
  const replies=await Promise.all([post(),post()]);
  assert.ok(replies.every(reply=>reply.statusCode===200 && reply.body.endsAt===endsAt));
  assert.deepEqual(replies.map(reply=>reply.body.welcomeEmail).sort(),['accepted','not_attempted']);
  assert.equal(calls.filter(x=>x.endsWith('/standalone-trial-mail')).length,1);
});
test('bridge rejection keeps the trial active and does not resend on replay', async (t) => {
  const {calls,post}=mock(t,{failMail:true});
  assert.equal((await post()).body.welcomeEmail,'unavailable');
  assert.equal((await post()).body.welcomeEmail,'not_attempted');
  assert.equal(calls.filter(x=>x.endsWith('/standalone-trial-mail')).length,1);
});
test('invalid origin or a browser-chosen recipient cannot reach Auth, DB or mail', async (t) => {
  const {calls,post}=mock(t);
  assert.equal((await post({action:'start_trial',sku},'https://attacker.invalid')).statusCode,403);
  assert.equal((await post({action:'start_trial',sku,to:'other@example.invalid'})).statusCode,400);
  assert.equal((await post({action:'start_trial',sku:'unknown'})).statusCode,400);
  assert.deepEqual(calls,[]);
});
test('unconfirmed email never reaches activation or mail', async (t) => {
  const {calls,post}=mock(t,{user:{email_confirmed_at:null}});
  assert.equal((await post()).statusCode,401);
  assert.notEqual(calls.length,0);
  assert.equal(calls.filter(x=>x.endsWith('/cleanma_standalone_activate_trial')||x.endsWith('/standalone-trial-mail')).length,0);
});
test('failed verified-password DB guard never reaches mail', async (t) => {
  const {calls,post}=mock(t,{denyTrial:true});
  assert.equal((await post()).statusCode,401);
  assert.ok(calls.includes('/rest/v1/rpc/cleanma_standalone_activate_trial'));
  assert.equal(calls.filter(x=>x.endsWith('/standalone-trial-mail')).length,0);
});
test('welcome copy is product-specific, unbillable and uses a trusted owner deep link', () => {
  const base={id:'a'.repeat(64),to:email,endsAt,sku};
  const inputDate=new Date('2026-12-16T10:00:00Z');
  const mail=welcomeMail(base,'contact@cleanmaapp.com', inputDate.getTime());
  assert.equal(mail.to.address,email);
  assert.match(mail.text,/won’t be charged/);
  assert.match(mail.html,/\/admin\/standalone-products\?extra=branded-client-portal/);
  assert.match(welcomeMail({...base,sku:'advanced_multibranch'},'contact@cleanmaapp.com',inputDate.getTime()).text,/advanced-multi-branch/);
  assert.equal(welcomeMail({...base,to:'other@evil.invalid;'+email},'contact@cleanmaapp.com',inputDate.getTime()),null);
  assert.equal(welcomeMail({...base,sku:'__proto__'},'contact@cleanmaapp.com',inputDate.getTime()),null);
  assert.equal(welcomeMail({...base,endsAt:'2025-12-29T10:00:00Z'},'contact@cleanmaapp.com',inputDate.getTime()),null);
});


test('new trial action is allowed from app origin without widening billing origins', async (t) => {
  const {calls,post}=mock(t);
  const app='https://app.cleanmaapp.com';
  assert.equal((await post({product:sku,quantity:1,action:'manage'},app)).statusCode,403);
  assert.equal((await post({product:sku,quantity:1},app)).statusCode,403);
  assert.deepEqual(calls,[]);
  assert.equal((await post({action:'start_trial',sku},app)).statusCode,200);
  assert.ok(calls.some(path=>path.endsWith('/cleanma_standalone_activate_trial')));
});

test('canonical default and manage requests still dispatch only to billing', async (t) => {
  const {calls,post}=mock(t);
  process.env.CLEANMA_STANDALONE_STRIPE_MODE='live';
  process.env.CLEANMA_STANDALONE_CHECKOUT_ENABLED='true';
  process.env.CLEANMA_STANDALONE_PORTAL_PRICE_ID='price_Fixture';
  process.env.STRIPE_PLATFORM_ACCOUNT_ID='acct_Fixture';
  process.env.STRIPE_SECRET_KEY='test-placeholder';
  process.env.SUPABASE_SERVICE_ROLE_KEY='test-placeholder';
  const previous=globalThis.fetch;
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    const u=new URL(url);
    if(u.pathname==='/v1/account') return Response.json({id:'acct_Fixture'});
    if(u.pathname==='/v1/prices/price_Fixture') return Response.json({
      id:'price_Fixture',active:true,livemode:true,currency:'gbp',unit_amount:2900,tax_behavior:'inclusive',
      recurring:{interval:'month',interval_count:1},product:{active:true},
    });
    if(u.pathname.endsWith('_reserve_checkout')) {
      assert.equal(JSON.parse(init.body).sku,sku);
      return Response.json({state:'trial-required'});
    }
    if(u.pathname.endsWith('_management_customer')) {
      assert.equal(JSON.parse(init.body).sku,sku);
      return Response.json(null);
    }
    return previous(url,init);
  });
  const checkout=await post({product:sku,quantity:1});
  assert.equal(checkout.statusCode,409);
  assert.deepEqual(checkout.body,{blocked:'trial-required'});
  const manage=await post({product:sku,quantity:1,action:'manage'});
  assert.equal(manage.statusCode,409);
  assert.deepEqual(manage.body,{blocked:'no-subscription'});
  assert.equal(calls.some(path=>path.endsWith('/cleanma_standalone_activate_trial')||path.endsWith('/standalone-trial-mail')),false);
});
