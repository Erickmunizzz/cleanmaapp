import assert from 'node:assert/strict';
import {test} from 'node:test';
import {reportPdf} from '../src/lib/report-pdf.mjs';
import {runReportRequest} from '../server/standalone-reports.mjs';

const key='0123456789abcdefghijklmnopqrstuv';
const env={CLEANMA_REPORT_WORKER_ENABLED:'true',CLEANMA_REPORT_CRON_SECRET:key,
  CLEANMA_REPORT_SUPABASE_SERVICE_ROLE_KEY:'supa'+key,CLEANMA_REPORT_RELAY_TOKEN:'relay'+key,
  CLEANMA_REPORT_SUPABASE_URL:'https://db.example.test',CLEANMA_REPORT_RELAY_URL:'https://mail.example.test/submissions'};
const id='00000000-0000-0000-0000-000000000001';
const input={method:'POST',authorization:'Bearer '+key};
const snapshot={kind:'portal_monthly',recipient:'user@example.test',customer:'Customer (A)',brand:'João (Cleaning)',start:'2026-10-01',
  end:'2026-11-01',accent:'#123476',rows:[{title:'Office \\ stairwell',status:'completed',scheduled_date:'2026-10-15T10:30:00Z'}]};
test('valid PDF has cross-reference offsets and escaped content, no external object or action',()=>{
  const pdf=Buffer.from(reportPdf(snapshot)).toString('ascii');
  assert.match(pdf,/^%PDF-1\.4/);
  assert.match(pdf,/Jo\\343o \\\(Cleaning\\\)/);
  assert.match(pdf,/Office \\\\ stairwell/);
  assert.equal(pdf.indexOf('xref\n'), Number(pdf.match(/startxref\n(\d+)/)[1]));
  for (const m of pdf.matchAll(/^(\d{10}) 00000 n /gm)) assert.match(pdf.slice(Number(m[1]),Number(m[1])+12),/^\d+ 0 obj/);
  assert.doesNotMatch(pdf,/JavaScript|\/URI/);
  assert.throws(()=>reportPdf({...snapshot,over_limit:true}),/Invalid/);
});
test('default disabled, unauthorised and wrongly configured requests make no calls',async()=>{
  const no=()=>{throw Error('Network not allowed');};
  assert.equal((await runReportRequest(input,{},no)).status,503);
  assert.equal((await runReportRequest({...input,authorization:'Bearer wrong'},env,no)).status,401);
  assert.equal((await runReportRequest(input,{...env,CLEANMA_REPORT_RELAY_URL:'http://mail.example.test'},no)).status,503);
});
function mock(capture,open,relay){
  return async (url,options)=>{
    const json=JSON.parse(options.body);
    capture.push({url,headers:options.headers,json});
    const resp=data=>new Response(JSON.stringify(data),{status:200});
    if(url.endsWith('/cleanma_claim_scheduled_reports'))return resp([id]);
    if(url.endsWith('/cleanma_open_scheduled_report'))return resp(open);
    if(url.endsWith('/cleanma_finish_scheduled_report'))return resp(true);
    if(url===env.CLEANMA_REPORT_RELAY_URL) return relay(options);
    throw Error('Unexpected destination');
  };
}
test('accepted relay used once for authorised snapshot; does not expose DB key or send body from source',async()=>{
  const calls=[];
  const answer=await runReportRequest(input,env,mock(calls,snapshot,()=>new Response(JSON.stringify({accepted:true,idempotencyKey:id}))));
  assert.equal(answer.body.accepted,1);
  const submission=calls.find(x=>x.url===env.CLEANMA_REPORT_RELAY_URL);
  assert.equal(submission.headers.authorization,'Bearer '+env.CLEANMA_REPORT_RELAY_TOKEN);
  assert.equal(submission.headers['idempotency-key'],id);
  assert.equal(submission.json.to,'user@example.test');
  assert.ok(Buffer.from(submission.json.attachments[0].base64,'base64').subarray(0,5).equals(Buffer.from('%PDF-')));
});
test('uncertain relay never retried within worker; revoked or empty snapshot never goes to relay',async()=>{
  for(const s of [null,{...snapshot,rows:[]},snapshot]){
    const calls=[];
    const answer=await runReportRequest(input,env,mock(calls,s,()=>{throw Error('Timeout');}));
    assert.equal(calls.filter(x=>x.url===env.CLEANMA_REPORT_RELAY_URL).length,s===snapshot?1:0);
    assert.equal(answer.body[s===null?'skipped':s===snapshot?'uncertain':'empty'],1);
  }
});
