import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const {PGlite}=await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db=new PGlite();
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const [one,two,client,other,foreign,link,regular,token,legacy,bill,draft,otherBill,foreignBill]=Array.from({length:13},(_,i)=>id(i+1));
await db.exec(`
  create role anon; create role authenticated; create schema private;
  create table public.companies(id uuid primary key, entitled boolean);
  create table public.clients(company_id uuid,id uuid,name text,is_archived boolean not null default false,primary key(company_id,id));
  create table public.client_portal_links(id uuid primary key,company_id uuid,client_id uuid,token uuid unique,expires_at timestamptz,revoked_at timestamptz);
  create table private.cleanma_standalone_portal_links(link_id uuid primary key);
  create table private.cleanma_standalone_portal_visits(id uuid primary key default gen_random_uuid(),company_id uuid,customer_id uuid,title text,scheduled_date timestamptz,status text);
  create table public.invoices(id uuid primary key, company_id uuid,customer_id uuid,invoice_number text,amount numeric,status text,due_date date);
  create function private.cleanma_standalone_product_quantity(c uuid,s text) returns int language sql stable as $$select entitled::int from public.companies where id=c$$;
  create function private.cleanma_require_standalone_product(s text) returns uuid language plpgsql stable as $$
  declare result uuid := nullif(current_setting('test.company',true),'')::uuid;
  begin
    if result is null or not coalesce((select entitled from public.companies where id=result),false) then
      raise exception 'Active product required';
    end if;
    return result;
  end $$;
  insert into public.companies values ('${one}',true),('${two}',true);
  insert into public.clients values ('${one}','${client}','Customer 1',false),
    ('${one}','${other}','Customer 2',false),('${two}','${foreign}','Different company',false);
  insert into public.client_portal_links values ('${link}','${one}','${client}','${token}',now()+interval '1 day',null),
    ('${regular}','${one}','${client}','${legacy}',now()+interval '1 day',null);
  insert into private.cleanma_standalone_portal_links values ('${link}');
  insert into public.invoices values
    ('${bill}','${one}','${client}','INV-1',39,'sent',current_date),
    ('${draft}','${one}','${client}','INV-2',50,'draft',current_date),
    ('${otherBill}','${one}','${other}','INV-3',49,'paid',current_date),
    ('${foreignBill}','${two}','${foreign}','INV-4',39,'sent',current_date);
`);
for(const name of ["20261221212400_cleanma_portal_monthly_reports.sql","20261221212500_cleanma_portal_invoice_history.sql","20261221212600_cleanma_portal_documents.sql","20261221212700_cleanma_portal_visit_photos.sql"]){
  await db.exec(await readFile("supabase/migrations/"+name,"utf8"));
}
const scalar=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
const month=await scalar("select to_char(date_trunc('month',now() at time zone 'Europe/London')-interval '6 months','YYYY-MM-DD')");
await db.query(`insert into private.cleanma_standalone_portal_visits(company_id,customer_id,title,scheduled_date,status)
  values ($1,$2,'First London minute',$5::timestamp at time zone 'Europe/London','completed'),
  ($1,$2,'Previous London minute',($5::timestamp at time zone 'Europe/London')-interval '1 minute','completed'),
  ($1,$2,'Next London month',($5::timestamp+interval '1 month') at time zone 'Europe/London','scheduled'),
  ($1,$3,'Private to another customer',($5::timestamp+interval '1 day') at time zone 'Europe/London','completed'),
  ($4,$2,'Private to another company',($5::timestamp+interval '1 day') at time zone 'Europe/London','scheduled')`,[one,client,other,two,month]);
const monthly=(t=token,m=month)=>scalar("select public.cleanma_standalone_portal_monthly_report($1,$2)",[t,m]);
const invoices=(t=token)=>scalar("select public.cleanma_standalone_external_portal_invoices($1)",[t]);
const share=(i,value)=>scalar("select public.cleanma_standalone_share_portal_invoice($1,$2)",[i,value]);
const owner=()=>db.exec(`reset role; set role authenticated; set test.company='${one}'`);
const guest=()=>db.exec("reset role; set role anon");
const root=()=>db.exec("reset role");

await guest();
assert.equal(await monthly(legacy),null);
assert.equal(await monthly(id(440)),null);
assert.equal(await monthly(token,month.slice(0,8)+"02"),null);
assert.deepEqual((await monthly()).visits.map(v=>v.title),["First London minute"]);
assert.equal(await invoices(legacy),null);
assert.deepEqual(await invoices(),[]);
await assert.rejects(()=>share(bill,true),/permission denied/);
await assert.rejects(()=>db.query("select * from private.cleanma_portal_invoice_publications"),/permission denied/);
await owner();
assert.equal(await share(bill,true),true);
assert.equal(await share(otherBill,true),true);
assert.equal(await share(draft,true),false);
assert.equal(await share(foreignBill,true),false);
await guest();
assert.deepEqual((await invoices()).map(i=>i.invoice_number),["INV-1"]);
await root();
await db.query("update public.invoices set customer_id=$1 where id=$2",[other,bill]);
await db.query("update public.invoices set customer_id=$1 where id=$2",[client,bill]);
await guest();
assert.deepEqual(await invoices(),[]);
await owner();
assert.equal(await share(bill,true),true);
await root();
await db.query(`insert into private.cleanma_standalone_portal_visits(company_id,customer_id,title,scheduled_date,status)
  select $1,$2,'High-volume synthetic visit',$3::timestamp at time zone 'Europe/London','completed' from generate_series(1,500)`,[one,client,month]);
await guest();
assert.deepEqual(await monthly(),{customer:"Customer 1",month:month.slice(0,7),over_limit:true,visits:[]});
await owner();
const doc=(customer,title="Inspection certificate",data="JVBERi0xLjY=")=>scalar(
  "select public.cleanma_standalone_portal_upload_document($1,$2,'certificate',$3)",[customer,title,data]);
const getDoc=(t,d)=>scalar("select public.cleanma_standalone_portal_download_document($1,$2)",[t,d]);
const listDocs=(t)=>scalar("select public.cleanma_standalone_portal_client_documents($1)",[t]);
const ownedDoc=await doc(client);
const otherDoc=await doc(other,"Another customer’s document");
await assert.rejects(()=>doc(foreign),/Customer not available/);
await assert.rejects(()=>doc(client,"Not a PDF","aGVsbG8xMjM="),/Choose a PDF/);
await guest();
assert.deepEqual((await listDocs(token)).map(x=>x.title),["Inspection certificate"]);
assert.ok(!(await listDocs(token))[0].contents);
assert.equal(await listDocs(legacy),null);
assert.equal(await getDoc(token,otherDoc),null);
assert.equal(await getDoc(legacy,ownedDoc),null);
assert.equal((await getDoc(token,ownedDoc)).contents,"JVBERi0xLjY=");
await root();
const photoVisit=await scalar("select id from private.cleanma_standalone_portal_visits where title='First London minute'");
const otherVisit=await scalar("select id from private.cleanma_standalone_portal_visits where title='Private to another customer'");
const futureVisit=await scalar("select id from private.cleanma_standalone_portal_visits where title='Next London month'");
const jpeg=Buffer.from([255,216,255,224,0,1,255,217]).toString("base64");
const publish=(v,first=jpeg)=>scalar("select public.cleanma_standalone_portal_publish_photos($1,$2,$3)",[v,first,jpeg]);
const readPhoto=(t,v)=>scalar("select public.cleanma_standalone_portal_read_photos($1,$2)",[t,v]);
await owner();
assert.equal(await publish(photoVisit),true);
assert.equal(await publish(otherVisit),true);
assert.equal(await publish(futureVisit),false);
assert.equal(await publish(photoVisit,"aaaaaaaaaaaa"),false);
await guest();
assert.deepEqual(await scalar("select public.cleanma_standalone_portal_client_photo_pairs($1)",[token]),[photoVisit]);
assert.deepEqual(await readPhoto(token,photoVisit),{before:jpeg,after:jpeg});
assert.equal(await readPhoto(token,otherVisit),null);
assert.equal(await readPhoto(legacy,photoVisit),null);
await assert.rejects(()=>publish(photoVisit),/permission denied/);

await assert.rejects(()=>doc(client),/permission denied/);
await root();
await db.query("update public.companies set entitled=false where id=$1",[one]);
await guest();
assert.equal(await monthly(),null);
assert.equal(await invoices(),null);
assert.equal(await getDoc(token,ownedDoc),null);
await root();
await db.query("update public.companies set entitled=true where id=$1",[one]);
await db.query("update public.client_portal_links set revoked_at=now() where id=$1",[link]);
await guest();
assert.equal(await monthly(),null);
assert.equal(await invoices(),null);
assert.equal(await getDoc(token,ownedDoc),null);
assert.equal(await readPhoto(token,photoVisit),null);
await db.close();
console.log("Portal reports and invoice history: London month boundaries, cap, explicit sharing, isolation, downgrade, and revocation passed.");
