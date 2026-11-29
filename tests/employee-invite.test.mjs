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
  t.mock.method(globalThis,'fetch', async (input, options) => {
    const url = new URL(input);
    assert.equal(url.origin, db);
    if (url.pathname === '/auth/v1/user') return Response.json({id:'owner'});
    if (url.pathname === '/rest/v1/profiles') {
      if (url.searchParams.get('select') === 'must_change_password') {
        assert.equal(url.searchParams.get('company_id'), 'eq.' + company);
        return Response.json([{must_change_password:!opts.active}]);
      }
      return Response.json([{company_id:company,role:'owner',is_active:true}]);
    }
    if (url.pathname === '/rest/v1/staff') {
      assert.equal(url.searchParams.get('company_id'), 'eq.' + company);
      if(options.method === 'PATCH') {
        assert(outbound); assert(!opts.mailError);
        marked = true;
        return Response.json([]);
      }
      return Response.json([{email,profile_id:opts.unlinked ? null : profile,invitation_sent_at:null}]);
    }
    if (url.pathname === '/auth/v1/admin/users') {
      provisioned = true;
      const body = JSON.parse(options.body);
      assert.equal(body.email,email);
      assert.equal(body.app_metadata.cleanma_company_id, company);
      assert.equal(body.app_metadata.cleanma_employee_id, staff);
      assert.match(body.password,/^Cm!9-/);
      return Response.json({id:profile});
    }
    if (url.pathname === '/auth/v1/admin/users/' + profile) {
      return Response.json({email,app_metadata:{cleanma_employee_id:staff}});
    }
    if(url.pathname === '/auth/v1/admin/generate_link') {
      generated = true;
      assert.equal(options.headers.Authorization,'Bearer test-service');
      assert.deepEqual(JSON.parse(options.body),{type:'recovery',email,redirect_to:redirect});
      return Response.json({action_link:opts.setupUrl || action});
    }
    if(url.pathname === '/functions/v1/cleaner-mail') {
      assert.equal(options.headers['X-CleanMa-Mail-Key'], env.CLEANMA_INVITE_MAIL_SECRET);
      outbound = JSON.parse(options.body);
      if (opts.mailError) return Response.json({message:opts.mailError},{status:503});
      return Response.json({message:'ACCEPTED_BY_SMTP'});
    }
    assert.fail('Unexpected route: ' + url.pathname);
  });
  const res={setHeader(){},end(v){this.body=JSON.parse(v);}};
  await invite({method:'POST', headers:{origin,authorization:'Bearer valid-owner'}, body:{id:staff}}, res);
  return {res,outbound,marked,generated,provisioned};
}

test('Zoho replaces Resend and sends only a one-time password setup link in both branded formats', async t => {
  const {res,outbound,marked,generated,provisioned}=await run(t,{unlinked:true,env:{RESEND_API_KEY:undefined}});
  assert.equal(res.statusCode,200); assert.deepEqual(res.body,{status:'sent'});
  assert(marked && generated && provisioned);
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
  assert.deepEqual(res.body,{status:'email_unconfigured'}); assert.equal(marked||generated||provisioned,false);
});
test('an unexpected Auth redirect cannot be emailed',async t=>{
  const {res,outbound,marked}=await run(t,{setupUrl:action.replace(encodeURIComponent(redirect),encodeURIComponent(origin))});
  assert.equal(res.statusCode,502); assert.equal(outbound,undefined); assert(!marked);
});
test('a provider failure does not record the invitation as sent',async t=>{
  const {res,marked}=await run(t,{mailError:'MAIL_UNCONFIGURED'});
  assert.deepEqual(res.body,{status:'email_unconfigured'}); assert(!marked);
});
test('an active cleaner account is never sent a new password link',async t=>{
  const {res,generated,outbound}=await run(t,{active:true});
  assert.deepEqual(res.body,{status:'already_active'}); assert(!generated); assert.equal(outbound,undefined);
});
