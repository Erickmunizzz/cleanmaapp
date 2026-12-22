import assert from "node:assert/strict";
import test from "node:test";
import {createPortalDomainGateway,validCustomHost} from "../server/portal-domain-gateway.mjs";
import {verifyPortalDomain} from "../scripts/verify-portal-domain.mjs";
const env={CLEANMA_CUSTOM_PORTAL_DOMAINS_ENABLED:"true",CLEANMA_PORTAL_SUPABASE_URL:"https://abcdefghijklmnopqrst.supabase.co",CLEANMA_PORTAL_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_fixture"};
const host="portal.fixture-company.co.uk";
const challenge="40000000-0000-4000-8000-000000000001";
const ingress="portal.ingress-company.net";
const input=(path,init)=>new Request("https://"+host+path,init);
test("only owned valid custom host names can use the DNS proof",async()=>{
  const deps={txt:async name=>{assert.equal(name,"_cleanma-portal."+host);return [["cleanma-portal=",challenge]];},cname:async name=>{assert.equal(name,host);return [ingress+"."];}};
  assert.equal(await verifyPortalDomain(host,challenge,ingress,deps),true);
  assert.equal(await verifyPortalDomain(host,challenge,ingress,{...deps,cname:async()=>["wrong.ingress-company.net"]}),false);
  assert.equal(await verifyPortalDomain(host,challenge,ingress,{...deps,txt:async()=>[["wrong"]]}),false);
  for(const h of ["localhost","portal.cleanmaapp.com","portal.foo.vercel.app","port/foo.uk","example.com","a.example.com:444","a.example.com@b.net"]) assert.equal(validCustomHost(h),false);
});
test("portal ingress fails closed; authority/token mapped in DB, only restricted portal paths reach app",async()=>{
  const seen=[];
  const fetcher=async (url,init)=>{
    const u=new URL(url);seen.push([u,init]);
    if(u.hostname.endsWith("supabase.co")){
      const p=JSON.parse(init.body);
      return Response.json(p.p_hostname===host && p.p_token===challenge);
    }
    return new Response("<h1>Portal</h1>",{headers:{"content-type":"text/html; charset=utf-8","set-cookie":"session=private; Secure"}});
  };
  assert.equal((await createPortalDomainGateway({...env,CLEANMA_CUSTOM_PORTAL_DOMAINS_ENABLED:"false"},{fetcher})(input("/client-portal?token="+challenge))).status,404);
  const serve=createPortalDomainGateway(env,{fetcher});
  for(const path of ["/","/admin","/api/standalone-billing","/_serverFn/hi","/client-portal?token=bad","/client-portal?token="+challenge+"&x=y"]){
    assert.equal((await serve(input(path))).status,404);
  }
  assert.equal(seen.length,0);
  assert.equal((await serve(input("/client-portal?token=40000000-0000-4000-8000-000000000002"))).status,404);
  assert.equal(seen.length,1);
  const r=await serve(input("/client-portal?token="+challenge,{headers:{"x-forwarded-host":"evil.invalid","cookie":"auth=private","authorization":"Bearer fixture"}}));
  assert.equal(r.status,200);
  assert.equal(r.headers.get("set-cookie"),null);
  assert.equal(r.headers.get("referrer-policy"),"no-referrer");
  assert.equal(r.headers.get("cache-control"),"private, no-store");
  assert.equal(seen.at(-1)[0].origin,"https://app.cleanmaapp.com");
  assert.equal(seen.at(-1)[1].headers,undefined);
  assert.equal(await r.text(),"<h1>Portal</h1>");
});
test("cacheable content must actually be a permitted public asset media type",async()=>{
  const serve=createPortalDomainGateway(env,{fetcher:async()=>new Response("body",{headers:{"content-type":"text/html"}})});
  assert.equal((await serve(input("/assets/index-a.js"))).status,503);
  assert.equal((await serve(input("/assets/not-static.php"))).status,404);
  const asset=createPortalDomainGateway(env,{fetcher:async()=>new Response("body",{headers:{"content-type":"text/javascript"}})});
  assert.equal((await asset(input("/assets/index-a.js"))).status,200);
});
