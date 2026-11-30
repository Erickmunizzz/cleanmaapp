import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import activate from '../api/cleaner-activate.js';

const profile='00000000-0000-4000-8000-000000000004', token='A'.repeat(43), password='fixture-123!';
const email='fixture@example.invalid';
const host='https://example.invalid',origin='https://cleanmaapp.com';
async function run(t,{method='POST',site=origin,data={token,password,confirmation:password},valid=true,weak=false}={}) {
  const keys={SUPABASE_URL:host,SUPABASE_SERVICE_ROLE_KEY:'test-service'};
  const before={...process.env};
  Object.assign(process.env,keys);
  t.after(()=>{for(const k of Object.keys(keys)) if(before[k]===undefined) delete process.env[k]; else process.env[k]=before[k];});
  const calls=[];
  let reservation;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    calls.push(new URL(url).pathname);
    assert.equal(options.headers.Authorization,'Bearer test-service');
    const body=JSON.parse(options.body);
    if(url.endsWith('/cleaner_activation_claim')){
      assert.equal(body.p_hash,createHash('sha256').update(token).digest('hex'));
      reservation=body.p_claim;
      return Response.json(valid?profile:null);
    }
    if(url.endsWith('/cleaner_activation_release')){
      assert.equal(body.p_claim,reservation); return new Response(null,{status:204});
    }
    assert(url.endsWith('/admin/users/'+profile));
    assert.equal(options.method,'PUT');
    assert.deepEqual(body,{password,app_metadata:{cleanma_first_access_claim:reservation}});
    return weak?Response.json({message:'secret fixture'},{status:422}):Response.json({id:profile,email});
  });
  const headers={};
  const response={setHeader(k,v){headers[k]=v;},end(s){this.data=JSON.parse(s);}};
  await activate({method,headers:{origin:site,'content-type':'application/json'},body:data},response);
  return {response,calls,headers};
}
test('two link-preview GET requests do not talk to Supabase or mutate state', async t=>{
  const {response,calls,headers}=await run(t,{method:'GET'});
  assert.equal(response.statusCode,405); assert.equal(headers.Allow,'POST'); assert.deepEqual(calls,[]);
  await activate({method:'GET',headers:{}},{setHeader(){},end(){}});
  assert.deepEqual(calls,[]);
});
test('POST atomically reserves, updates Auth on the server, then returns only ordinary login details',async t=>{
  const {response,calls,headers}=await run(t);
  assert.equal(response.statusCode,200); assert.equal(headers['Cache-Control'],'no-store');
  assert.deepEqual(response.data,{status:'activated',email,profile});
  assert.deepEqual(calls,['/rest/v1/rpc/cleaner_activation_claim','/auth/v1/admin/users/'+profile]);
});
test('revoked or used token does not call Auth Admin',async t=>{
  const {response,calls}=await run(t,{valid:false});
  assert.equal(response.statusCode,409);
  assert.deepEqual(calls,['/rest/v1/rpc/cleaner_activation_claim']);
});
test('wrong password confirmation cannot claim an invite',async t=>{
  const {response,calls}=await run(t,{data:{token,password,confirmation:'different'}});
  assert.equal(response.statusCode,400); assert.deepEqual(calls,[]);
});
test('password policy rejection releases only this claim and conceals provider payload',async t=>{
  const {response,calls}=await run(t,{weak:true});
  assert.equal(response.statusCode,422); assert.doesNotMatch(response.data.error,/secret fixture/);
  assert.equal(calls.at(-1),'/rest/v1/rpc/cleaner_activation_release');
});
