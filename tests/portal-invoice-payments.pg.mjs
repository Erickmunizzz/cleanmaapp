import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const pg=process.env.PGLITE_MODULE;
const ids=Array.from({length:9},(_,i)=>'eac443c2-0000-4000-8000-00000000000'+i);
test('tenant isolation, protected in-flight invoice and replay-safe settlement',{skip:!pg},async()=>{
 const {PGlite}=await import(pg);
 const db=new PGlite();
 const [company,customer,other,link,token,foreign,archived,invoice,cross]=ids;
 try{
  await db.exec("create schema private;create role anon; create role authenticated;create role service_role;"+
   "create table public.companies(id uuid primary key,stripe_account_id text);"+
   "create table public.clients(id uuid,company_id uuid,is_archived bool);"+
   "create table public.client_portal_links(id uuid,token uuid,company_id uuid,client_id uuid,expires_at timestamptz,revoked_at timestamptz);"+
   "create table private.cleanma_standalone_portal_links(link_id uuid);"+
   "create table public.invoices(id uuid primary key,company_id uuid,customer_id uuid,invoice_number text,amount numeric(12,2),status text);"+
   "create table private.cleanma_portal_invoice_publications(invoice_id uuid,company_id uuid,customer_id uuid);"+
   "create function private.cleanma_standalone_product_quantity(uuid,text) returns int language sql as $$ select 1 $$;");
  await db.query("insert into public.companies values($1,'acct_Fixture')",[company]);
  await db.query("insert into public.clients values($1,$2,false),($3,$2,false),($4,$2,true)",[customer,company,other,archived]);
  await db.query("insert into public.client_portal_links values($1,$2,$3,$4,now()+interval '1 day',null),($5,$5,$3,$6,now()+interval '1 day',null)",[link,token,company,customer,foreign,other]);
  await db.query("insert into private.cleanma_standalone_portal_links values($1),($2)",[link,foreign]);
  await db.query("insert into public.invoices values($1,$2,$3,'F-1',125,'sent'),($4,$2,$5,'F-2',100,'sent')",[invoice,company,customer,cross,other]);
  await db.query("insert into private.cleanma_portal_invoice_publications values($1,$2,$3),($4,$2,$5)",[invoice,company,customer,cross,other]);
  await db.exec(readFileSync(new URL('../supabase/migrations/20261221214000_cleanma_portal_invoice_payments.sql',import.meta.url),'utf8'));
  const store=(action,payload)=>db.query('select public.cleanma_portal_invoice_payment_store($1,$2) as data',[action,JSON.stringify(payload)]).then(r=>r.rows[0].data);
  const scope={token,invoice_number:'F-1',mode:'test',account:'acct_Fixture'};
  assert.equal(await store('preview',{...scope,invoice_number:'F-2'}),null);
  assert.equal(await store('preview',{...scope,token:foreign}),null);
  assert.equal(await store('reserve',{...scope,account:'acct_Other'}),null);
  const order=await store('reserve',scope);
  assert.equal(order.amount,12500);
  assert.equal((await store('reserve',scope)).id,order.id);
  await assert.rejects(db.query("update public.invoices set amount=3 where id=$1",[invoice]),/Invoice payment is pending/);
  const match={order_id:order.id,account:scope.account,mode:scope.mode,session_id:'cs_test_Fixture'};
  assert.equal(await store('bind',match),true);
  assert.equal(await store('bind',{...match,session_id:'cs_test_Different'}),false);
  assert.equal(await store('settle',{...match,account:'acct_Other',state:'paid'}),null);
  assert.equal((await db.query("select status from public.invoices where id=$1",[invoice])).rows[0].status,'sent');
  await db.query("update public.client_portal_links set revoked_at=now() where id=$1",[link]);
  assert.equal(await store('reserve',scope),null);
  assert.equal(await store('settle',{...match,state:'paid'}),true);
  assert.equal(await store('settle',{...match,state:'expired'}),true);
  assert.equal((await db.query("select status from public.invoices where id=$1",[invoice])).rows[0].status,'paid');
  await db.exec('set role anon');
  await assert.rejects(store('snapshot',match),/permission denied/);
 } finally {await db.close();}
});
