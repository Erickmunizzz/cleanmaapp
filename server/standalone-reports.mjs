import {timingSafeEqual} from 'node:crypto';
import {reportPdf} from '../src/lib/report-pdf.mjs';

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
function httpsUrl(raw){
  const u=new URL(raw);
  if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search) throw Error('Invalid private endpoint');
  return u.toString();
}
const validSecret=s=>typeof s==='string'&&s.length>=32;
export async function runReportRequest(input, env=process.env, send=globalThis.fetch){
  const fail=(status,code)=>({status,body:{error:code}});
  if(input.method!=='POST') return fail(405,'METHOD_NOT_ALLOWED');
  if(env.CLEANMA_REPORT_WORKER_ENABLED!=='true'||!validSecret(env.CLEANMA_REPORT_CRON_SECRET)) return fail(503,'WORKER_DISABLED');
  const expected=Buffer.from('Bearer '+env.CLEANMA_REPORT_CRON_SECRET);
  const actual=Buffer.from(typeof input.authorization==='string'?input.authorization:'');
  if(actual.length!==expected.length||!timingSafeEqual(actual,expected)) return fail(401,'UNAUTHORISED');
  let base,relay;
  const key=env.CLEANMA_REPORT_SUPABASE_SERVICE_ROLE_KEY,relayKey=env.CLEANMA_REPORT_RELAY_TOKEN;
  try{
    base=httpsUrl(env.CLEANMA_REPORT_SUPABASE_URL).replace(/\/$/,'');
    relay=httpsUrl(env.CLEANMA_REPORT_RELAY_URL);
    if(!validSecret(key)||!validSecret(relayKey)||new Set([key,relayKey,env.CLEANMA_REPORT_CRON_SECRET]).size!==3) throw Error();
  }catch{return fail(503,'WORKER_NOT_CONFIGURED');}
  async function rpc(name,args={}){
    const r=await send(base+'/rest/v1/rpc/'+name,{method:'POST',redirect:'error',signal:AbortSignal.timeout(3000),
      headers:{apikey:key,authorization:'Bearer '+key,'content-type':'application/json'},body:JSON.stringify(args)});
    if(!r.ok) throw Error('RPC unavailable');
    return r.json();
  }
  const out={claimed:0,accepted:0,uncertain:0,skipped:0,empty:0,persistenceFailures:0};
  let ids;
  try{ids=await rpc('cleanma_claim_scheduled_reports');}catch{return fail(502,'REPORT_STORE_UNAVAILABLE');}
  if(!Array.isArray(ids)||ids.length>5||ids.some(id=>typeof id!=='string'||!uuid.test(id))) return fail(502,'INVALID_REPORT_STORE_OUTPUT');
  out.claimed=ids.length;
  await Promise.all(ids.map(async id=>{
    let state='uncertain';
    try{
      const s=await rpc('cleanma_open_scheduled_report',{p_claim:id});
      if(!s || s.over_limit || !/^[^\s,;<>@]+@[^\s,;<>@]+\.[a-z]{2,}$/i.test(s.recipient??'') || !Array.isArray(s.rows)) state='skipped';
      else if(!s.rows.length) state='empty';
      else{
        const monthly=s.kind==='portal_monthly';
        const pdf=Buffer.from(reportPdf(s)).toString('base64');
        const r=await send(relay,{method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),
          headers:{authorization:'Bearer '+relayKey,'content-type':'application/json','idempotency-key':id},
          body:JSON.stringify({
            to:s.recipient,
            subject:monthly?'Your monthly visit report':'Your weekly branch report',
            text:monthly?'Your monthly report of published cleaning visits is attached. For changes to report delivery, contact your cleaning provider.':'Your weekly report of branch-linked jobs is attached. You can turn it off in CleanMa.',
            attachments:[{filename:monthly?'monthly-visit-report.pdf':'weekly-branch-report.pdf',contentType:'application/pdf',base64:pdf}]
          })});
        // The relay contract must acknowledge durable acceptance, not delivery.
        const reply=r.ok?await r.json():null;
        if(reply?.accepted===true&&reply?.idempotencyKey===id) state='accepted';
      }
    }catch{ /* Fail closed: outbox reservation prevents another submission on ambiguity. */ }
    out[state]++;
    try{if(await rpc('cleanma_finish_scheduled_report',{p_claim:id,p_state:state})!==true)out.persistenceFailures++;}
    catch{out.persistenceFailures++;}
  }));
  return {status:200,body:out};
}
