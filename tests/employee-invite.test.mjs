import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import invite from '../api/employee-invite.js';
import {cleanerAcceptedMail} from '../server/cleaner-invite-mail.mjs';

const company='00000000-0000-4000-8000-000000000001';
const staff='00000000-0000-4000-8000-000000000002';
const profile='00000000-0000-4000-8000-000000000003';
const ticket='00000000-0000-4000-8000-000000000004';
const origin='https://cleanmaapp.com';
const env = {
  SUPABASE_URL:'https://database.example.invalid', SUPABASE_ANON_KEY:'test-anon',
  SUPABASE_SERVICE_ROLE_KEY:'test-service', CLEANMA_INVITE_MAIL_SECRET:'a'.repeat(43),
  CLEANMA_INVITE_FROM:'CleanMa <invites@example.invalid>', CRON_SECRET:'test-cron', VERCEL_ENV:'production',
};
const db = opts => async (input, options = {}) => {
  const url = new URL(input), data = options.body ? JSON.parse(options.body) : null;
  assert.equal(url.origin, env.SUPABASE_URL);
  if (url.pathname === '/auth/v1/user') return Response.json({id:'test-owner'});
  if (url.pathname === '/rest/v1/profiles') {
    if (url.searchParams.get('select') === 'must_change_password') {
      assert.equal(url.searchParams.get('company_id'), 'eq.' + company);
      return Response.json([{must_change_password:true}]);
    }
    return Response.json([{company_id:company, role:'owner', is_active:true}]);
  }
  if (url.pathname === '/rest/v1/staff') {
    assert.equal(url.searchParams.get('company_id'), 'eq.' + company);
    return Response.json([{email:'cleaner@example.invalid', profile_id:opts.unlinked ? null : profile}]);
  }
  if (url.pathname === '/auth/v1/admin/users' || url.pathname === '/auth/v1/admin/users/' + profile) {
    return opts.auth(data, options.method);
  }
  if (url.pathname === '/rest/v1/rpc/cleanma_cleaner_invite_store') {
    assert.equal(options.headers.Authorization, 'Bearer test-service');
    return Response.json(await opts.store(data.action, data.payload));
  }
  if (url.pathname === '/functions/v1/cleaner-mail') {
    assert.equal(options.headers['X-CleanMa-Mail-Key'],env.CLEANMA_INVITE_MAIL_SECRET);
    assert.equal(data.from,env.CLEANMA_INVITE_FROM);
    return await opts.mail(data);
  }
  assert.fail('Unexpected mock URL: ' + url.href);
};

async function call(body, method='POST', headers={}, url='/api/employee-invite') {
  const res={headers:{},setHeader(k,v){this.headers[k]=v;},end(value){this.body=this.headers['Content-Type']==='application/json'?JSON.parse(value):value;}};
  await invite({method,body,url,headers:{origin,authorization:'Bearer test-owner',...headers}}, res);
  return res;
}

test('GET renders a no-store setup form without consuming anything; cron requires its secret', async t => {
  t.mock.method(globalThis,'fetch',() => assert.fail('No network needed'));
  const res=await call(undefined,'GET');
  assert.equal(res.statusCode,200);
  assert.match(res.body,/Create your password/);
  assert.match(res.body,/history.replaceState/);
  assert.match(res.headers['Content-Security-Policy'],/frame-ancestors 'none'/);
  assert.equal(res.headers['Referrer-Policy'],'no-referrer');
  assert.equal((await call(undefined,'GET',{},'/api/employee-invite?task=retry-notices')).statusCode,401);
  assert.equal((await call({id:staff},'POST',{origin:'https://example.invalid'})).statusCode,403);
});

function setup(t, mocks, overrides = {}) {
  const original = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  Object.assign(process.env,env,overrides);
  t.after(() => {
    for (const [key,value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key]; else process.env[key]=value;
    }
  });
  t.mock.method(globalThis,'fetch',db(mocks));
}

test('invite sends an opaque one-time link to the employee, never a password, via the configured Zoho bridge', async t => {
  let hash, sent=false;
  setup(t,{
    unlinked:true,
    auth(data, method){
      assert.equal(method,'POST');
      assert.equal(data.email_confirm,false);
      assert.equal(data.app_metadata.cleanma_invite_required,true);
      assert.equal(data.app_metadata.cleanma_employee_id,staff);
      assert(!Object.hasOwn(data,'password'));
      return Response.json({id:profile});
    },
    store(action,payload){
      if(action==='issue'){
        assert.equal(payload.company_id,company);
        assert.equal(payload.staff_id,staff);
        hash=payload.token_hash;
        return {status:'issued',id:ticket};
      }
      assert.equal(action,'delivered');
      assert.equal(payload.invite_id,ticket);
      assert(sent);
      return null;
    },
    mail(mail){
      sent=true;
      assert.equal(mail.to,'cleaner@example.invalid');
      assert.equal(mail.subject,'Your invitation to CleanMa');
      assert.match(mail.text,/expires in 24 hours/);
      assert.match(mail.html,/Create my password/);
      assert.match(mail.text,/Add to Home Screen/);
      assert.doesNotMatch(mail.text,/Temporary password|Cm!9-/);
      const token=mail.text.match(/https:\/\/cleanmaapp\.com\/api\/employee-invite#token=([A-Za-z0-9_-]{43})/)[1];
      assert.equal(createHash('sha256').update(token).digest('hex'),hash);
      return Response.json({message:'ACCEPTED_BY_SMTP'});
    }
  });
  assert.deepEqual((await call({id:staff})).body,{status:'sent'});
});


test('acceptance sets the Cleaner’s own password, then queues/sends the Owner email; reuse is rejected', async t => {
  let accepted=false, notified=false;
  const password='Fictional-Accept-89!';
  setup(t,{
    auth(data,method){
      assert.equal(method,'PUT');
      assert.deepEqual(data.password,password);
      assert.equal(data.email_confirm,true);
      assert.equal(data.app_metadata.cleanma_accepted_invite,ticket);
      assert.match(data.app_metadata.cleanma_invite_accept_attempt,/^[a-f0-9-]{36}$/);
      accepted=true;
      return Response.json({id:profile});
    },
    store(action,payload){
      if(action==='lookup') return accepted?null:{id:ticket,profile_id:profile};
      assert(accepted);
      assert.equal(payload.invite_id,ticket);
      if(action==='claim_notice') return {id:ticket,staff_id:staff,to:'owner@example.invalid',name:'Taylor Example',email:'cleaner@example.invalid'};
      assert.equal(action,'sent_notice');
      assert(notified);
      return null;
    },
    mail(mail){
      notified=true;
      assert.equal(mail.to,'owner@example.invalid');
      assert.match(mail.text,/Taylor Example \(cleaner@example\.invalid\) accepted/);
      assert.match(mail.html,/View in Staff/);
      assert.match(mail.html,new RegExp('/admin/employees\\?q='+staff));
      assert(!mail.text.includes(password));
      return Response.json({message:'ACCEPTED_BY_SMTP'});
    }
  });
  const input={action:'accept',password,token:'b'.repeat(43)};
  assert.equal((await call({...input,password:'weak'})).statusCode,400);
  assert.equal((await call(input)).body.status,'accepted');
  assert.equal((await call(input)).statusCode,410);
});

test('SMTP outage leaves Owner notice pending without blocking acceptance',async t=>{
  let retry=false;
  setup(t,{
    auth:()=>Response.json({id:profile}),
    store(action,payload){
      if(action==='lookup') return {id:ticket,profile_id:profile};
      if(action==='claim_notice') return {id:ticket,staff_id:staff,to:'owner@example.invalid',name:'Taylor',email:'cleaner@example.invalid'};
      assert.equal(action,'retry_notice');
      assert.equal(payload.invite_id,ticket);
      retry=true;
      return null;
    },
    mail:()=>Response.json({message:'MAIL_DELIVERY_FAILED'},{status:502}),
  });
  assert.equal((await call({action:'accept',password:'Fictional-Secure-01',token:'b'.repeat(43)})).body.status,'accepted');
  assert(retry);
});

test('a still-valid invitation is not sent twice, and missing configuration does not provision an account',async t=>{
  setup(t,{store(action){assert.equal(action,'issue');return {status:'already_sent'};}});
  assert.equal((await call({id:staff})).body.status,'already_sent');
  delete process.env.CLEANMA_INVITE_MAIL_SECRET;
  assert.equal((await call({id:staff})).body.status,'email_unconfigured');
});

test('Owner mail HTML escapes the employee name and email details',()=>{
  const mail=cleanerAcceptedMail({name:'<script>',email:'cleaner@example.invalid',staff_id:staff});
  assert.match(mail.html,/&lt;script&gt;/);
  assert.doesNotMatch(mail.html,/<script>/);
});
