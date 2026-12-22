import {resolveCname,resolveTxt} from "node:dns/promises";
import {pathToFileURL} from "node:url";
import {validCustomHost} from "../server/portal-domain-gateway.mjs";
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export async function verifyPortalDomain(hostname,challenge,ingress,{txt=resolveTxt,cname=resolveCname}={}) {
  if(!validCustomHost(hostname) || !validCustomHost(ingress) || ingress===hostname || !uuid.test(challenge)) return false;
  try {
    const [records,aliases]=await Promise.all([txt("_cleanma-portal."+hostname),cname(hostname)]);
    return records.some(chunks=>chunks.join("")==="cleanma-portal="+challenge)
      && aliases.length===1 && aliases[0].toLowerCase().replace(/\.$/,"")===ingress;
  } catch {return false;}
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const [hostname="",challenge=""]=process.argv.slice(2);
  const e=process.env;
  const service=e.CLEANMA_PORTAL_SUPABASE_SERVICE_KEY;
  const db=e.CLEANMA_PORTAL_SUPABASE_URL;
  if(e.CLEANMA_CUSTOM_PORTAL_DOMAINS_ENABLED!=="true" || e.CLEANMA_PORTAL_TLS_ATTACHED_AND_VERIFIED!=="true"
     || !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(db||"") || !service
     || !await verifyPortalDomain(hostname,challenge,e.CLEANMA_PORTAL_INGRESS_HOST||"")){
    console.error("Portal activation not attempted: operator approval, TLS or DNS check is missing."); process.exitCode=1;
  }else{
    const headers={apikey:service,"content-type":"application/json"};
    if(!service.startsWith("sb_secret_")) headers.authorization="Bearer "+service;
    const result=await fetch(db+"/rest/v1/rpc/cleanma_portal_domain_verify",{method:"POST",redirect:"error",headers,
      body:JSON.stringify({p_hostname:hostname,p_challenge:challenge}),signal:AbortSignal.timeout(8000)});
    if(!result.ok || await result.json()!==true){console.error("Portal activation or renewal was declined.");process.exitCode=1;}
    else console.log("Portal ownership validated; the host lease is active for seven days.");
  }
}
