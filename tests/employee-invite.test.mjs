import test from 'node:test';
import assert from 'node:assert/strict';
import invite from '../api/employee-invite.js';

const origin = 'https://cleanmaapp.com';
const db = 'https://database.example.invalid';
const company = '00000000-0000-4000-8000-000000000001';
const staff = '00000000-0000-4000-8000-000000000002';
const profile = '00000000-0000-4000-8000-000000000003';
const email = 'cleaner@example.invalid';
const redirect = origin + '/auth?mode=recovery&role=cleaner';
const action = db + '/auth/v1/verify?' + new URLSearchParams({token:'fixture', type:'recovery', redirect_to:redirect});
const env = {
  SUPABASE_URL:db, SUPABASE_ANON_KEY:'test-anon', SUPABASE_SERVICE_ROLE_KEY:'test-service',
  CLEANMA_INVITE_FROM:'CleanMa <contact@cleanmaapp.com>', CLEANMA_INVITE_MAIL_SECRET:'A'.repeat(43),
};

async function run(t, opts = {}) {
  const original = {...process.env};
  for (const [k,v] of Object.entries({...env, ...opts.env})) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  t.after(() => { for (const k of Object.keys({...env,...opts.env})) if (original[k] === undefined) delete process.env[k]; else process.env[k] = original[k]; });
  let outbound, marked = false, generated = false, provisioned = false;
  let staffBinding = opts.unlinked ? null : profile;
  let profileCreated = false;
  const authAccount = {id:staff,email,app_metadata:{cleanma_employee_id: staff, cleanma_company_id:opts.foreign ? profile : company}};
  t.mock.method(globalThis,'fetch', async (input, options) => {
    const url = new URL(input);
    assert.equal(url.origin, db);
    if (url.pathname === '/auth/v1/user') return Response.json({id:'owner'});
    if (url.pathname === '/rest/v1/profiles') {
      if (options.method === 'POST') {
        assert.equal(options.headers.Prefer, 'resolution=ignore-duplicates,return=representation');
        const data = JSON.parse(options.body);
        assert.deepEqual(data,{id:staff,company_id:company,role:'cleaner',full_name:'Test Cleaner',is_active:true,must_change_password:true});
        profileCreated = true;
        return Response.json([data]);
      }
      if (url.searchParams.get('select') === 'id,company_id,role,is_active,must_change_password') {
        assert(profileCreated);
        return Response.json([{id:staff,company_id:company,role:'cleaner',is_active:true,must_change_password:true}]);
      }
      if (url.searchParams.get('select') === 'must_change_password') {
        assert.equal(url.searchParams.get('company_id'), 'eq.' + company);
        return Response.json([{must_change_password:!opts.active}]);
      }
      return Response.json([{company_id:company,role:'owner',is_active:true}]);
    }
    if (url.pathname === '/rest/v1/staff') {
      assert.equal(url.searchParams.get('company_id'), 'eq.' + company);
      if(options.method === 'PATCH') {
        const body = JSON.parse(options.body);
        if (body.profile_id) {
          assert(profileCreated); assert(!staffBinding);
          assert.equal(url.searchParams.get('profile_id'),'is.null');
          assert.equal(url.searchParams.get('email'),'eq.' + email);
          staffBinding = body.profile_id;
          return Response.json([{profile_id:staffBinding}]);
        }
        assert(outbound); assert(!opts.mailError);
        marked = true;
        return Response.json([]);
      }
      return Response.json([{name:'Test Cleaner',email,profile_id:staffBinding,invitation_sent_at:null}]);
    }
    if (url.pathname === '/auth/v1/admin/users') {
      provisioned = true;
      const body = JSON.parse(options.body);
      assert.equal(body.email,email);
      assert.equal(body.app_metadata.cleanma_company_id, company);
      assert.equal(body.app_metadata.cleanma_employee_id, staff);
      assert.match(body.password,/^Cm!9-/);
      assert.equal(body.id,staff);
      if (opts.retry) return Response.json({message:'already exists'},{status:422});
      return Response.json(authAccount);
    }
    if (url.pathname === '/auth/v1/admin/users/' + staff) return Response.json(authAccount);
    if (url.pathname === '/auth/v1/admin/users/' + profile) {
      return Response.json({email,app_metadata:{cleanma_employee_id:staff,cleanma_company_id:company}});
    }
    if(url.pathname === '/auth/v1/admin/generate_link') {
      generated = true;
      assert.equal(options.headers.Authorization,'Bearer test-service');
      assert.deepEqual(JSON.parse(options.body),{type:'recovery',email,redirect_to:redirect});
      return Response.json({action_link:opts.setupUrl || action});
    }
    if(url.pathname === '/functions/v1/cleaner-mail') {
      assert.equal(options.headers['X-CleanMa-Mail-Key'], env.CLEANMA_INVITE_MAIL_SECRET);
      assert.equal(options.headers.apikey, env.SUPABASE_ANON_KEY);
      assert.equal(options.headers.Authorization, undefined);
      assert.equal(options.redirect, 'error');
      outbound = JSON.parse(options.body);
      if (opts.gatewayError) return new Response('Unauthorised',{status:401});
      if (opts.mailError) return Response.json({message:opts.mailError,diagnostic:opts.diagnostic},{status:opts.mailStatus ?? 503});
      return Response.json({message:'ACCEPTED_BY_SMTP'});
    }
    assert.fail('Unexpected route: ' + url.pathname);
  });
  const res={setHeader(){},end(v){this.body=JSON.parse(v);}};
  await invite({method:'POST', headers:{origin,authorization:'Bearer valid-owner'}, body:{id:staff}}, res);
  return {res,outbound,marked,generated,provisioned,staffBinding,profileCreated};
}

test('Zoho replaces Resend and sends only a one-time password setup link in both branded formats', async t => {
  const {res,outbound,marked,generated,provisioned,staffBinding}=await run(t,{unlinked:true,env:{RESEND_API_KEY:undefined}});
  assert.equal(res.statusCode,200); assert.deepEqual(res.body,{status:'sent'});
  assert(marked && generated && provisioned);
  assert.equal(staffBinding,staff);
  assert.equal(outbound.to,email); assert.equal(outbound.from,env.CLEANMA_INVITE_FROM);
  assert.match(outbound.messageId,/^cleaner-invite-[a-f0-9-]{36}$/);
  assert.match(outbound.text,/Set my password: https:\/\/database\.example\.invalid\/auth\/v1\/verify/);
  for(const format of [outbound.html,outbound.text]){
    assert.doesNotMatch(format,/Temporary password|Cm!9-/);
    assert.match(format,/14-day CleanMa trial/);
    assert.match(format,/Add to Home Screen/);
  }
  assert.match(outbound.html,/icon-192\.png/);
  assert.match(outbound.html,/mailto:contact@cleanmaapp\.com\?subject=CleanMa%20Support/);
  assert.match(outbound.html,/type=recovery&amp;redirect_to=/);
});
test('missing server sender or secret does not provision a login or consume a recovery link',async t=>{
  const {res,marked,generated,provisioned}=await run(t,{unlinked:true,env:{CLEANMA_INVITE_MAIL_SECRET:undefined}});
  assert.equal(res.body.status,'email_unconfigured'); assert.equal(marked||generated||provisioned,false);
});
test('an unexpected Auth redirect cannot be emailed',async t=>{
  const {res,outbound,marked}=await run(t,{setupUrl:action.replace(encodeURIComponent(redirect),encodeURIComponent(origin))});
  assert.equal(res.statusCode,502); assert.equal(outbound,undefined); assert(!marked);
});
test('a provider failure does not record the invitation as sent',async t=>{
  const {res,marked}=await run(t,{mailError:'MAIL_UNCONFIGURED'});
  assert.equal(res.body.status,'email_unconfigured'); assert(!marked);
});
test('an active cleaner account is never sent a new password link',async t=>{
  const {res,generated,outbound}=await run(t,{active:true});
  assert.deepEqual(res.body,{status:'already_active'}); assert(!generated); assert.equal(outbound,undefined);
});

test('retry safely resumes the previously provisioned identity even if the first request missed the binding', async t => {
  const {res,staffBinding,profileCreated,marked}=await run(t,{unlinked:true,retry:true});
  assert.deepEqual(res.body,{status:'sent'}); assert.equal(staffBinding,staff); assert(profileCreated&&marked);
});
test('an Auth identity with a different company cannot be linked or sent a link', async t => {
  const {res,generated,profileCreated,staffBinding}=await run(t,{unlinked:true,foreign:true});
  assert.equal(res.statusCode,409); assert(!generated&&!profileCreated); assert.equal(staffBinding,null);
});
test('a different bridge secret is distinguished from SMTP authentication failure', async t => {
  const {res,marked}=await run(t,{mailError:'MAIL_BRIDGE_UNAUTHORIZED',mailStatus:401});
  assert.equal(res.body.status,'email_unconfigured');
  assert.match(res.body.detail,/CLEANMA_INVITE_MAIL_SECRET must match/);
  assert(!marked);
});

test('a gateway 401 is distinguished from a bridge secret mismatch even without JSON', async t => {
  const {res,marked}=await run(t,{gatewayError:true});
  assert.equal(res.body.status,'email_unconfigured');
  assert.match(res.body.detail,/Verify JWT off.*SUPABASE_ANON_KEY/);
  assert(!marked);
});
test('whitespace from pasting the bridge secret is not sent as part of the key', async t => {
  const {res,marked}=await run(t,{env:{CLEANMA_INVITE_MAIL_SECRET:' ' + env.CLEANMA_INVITE_MAIL_SECRET + '\n'}});
  assert.deepEqual(res.body,{status:'sent'}); assert(marked);
});

test('returns and logs only the safe SMTP trace reference', async t => {
  const traceId = 'ea54f1b5-2e75-4bbc-af9e-b1a051af5db6';
  const warn = t.mock.method(console, 'warn', () => {});
  const {res,marked} = await run(t,{mailError:'MAIL_SMTP_CONNECTION_FAILED',mailStatus:502,
    diagnostic:{traceId,systemCode:'ENOTFOUND',raw:'private-fixture'}});
  assert.equal(res.statusCode,502);
  assert.equal(marked,false);
  assert.match(res.body.error,new RegExp(traceId));
  assert.doesNotMatch(res.body.error,/private-fixture|ENOTFOUND/);
  assert.deepEqual(JSON.parse(warn.mock.calls[0].arguments[0]),
    {event:'cleaner_invite_failed',stage:'zoho_smtp',code:'MAIL_SMTP_CONNECTION_FAILED',traceId});
});

test('points invalid SMTP host to its existing configuration field', async t => {
  const {res,marked}=await run(t,{mailError:'MAIL_SMTP_HOST_INVALID',mailStatus:503});
  assert.equal(res.statusCode,200);
  assert.equal(res.body.status,'email_unconfigured');
  assert.match(res.body.detail,/CLEANMA_ZOHO_SMTP_HOST/);
  assert.equal(marked,false);
});
