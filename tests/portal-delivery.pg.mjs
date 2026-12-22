import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { PGlite } = await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const db = new PGlite();
const id = suffix => '40000000-0000-4000-8000-' + String(suffix).padStart(12, '0');
const [a,b,owner,outsider,cleaner,customer,other,foreignCustomer,site1,site2,otherSite,job1,job2,otherJob,foreignJob,visit1,visit2,otherVisit,foreignVisit,token,legacyToken,wrongToken] = Array.from({length:22}, (_,i)=>id(i+1));
const scalar = async (q, params=[]) => Object.values((await db.query(q, params)).rows[0])[0];
const assume=async (role, uid='') => { await db.exec('reset role; set role '+role); await scalar("select set_config('test.uid',$1,false)",[uid]); };
const call = (fn,...params) => scalar('select public.'+fn+'('+params.map((_,i)=>'$'+(i+1)).join(',')+')',params);
await db.exec([
  'create role anon; create role authenticated; create role service_role; create schema private; create schema auth;',
  "create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;",
  'grant usage on schema private to authenticated;',
  'create table public.companies(id uuid primary key, entitled boolean not null default true);',
  'create table public.profiles(id uuid primary key, company_id uuid not null, role text not null, is_active boolean not null);',
  'create table public.clients(id uuid primary key, company_id uuid not null, name text not null, is_archived boolean not null default false);',
  'create table public.client_locations(id uuid primary key default gen_random_uuid(), company_id uuid not null, customer_id uuid not null, label text not null, address text);',
  'create table public.jobs(id uuid primary key, company_id uuid not null, client_id uuid, title text, scheduled_date timestamptz, status text,',
  "  checklist jsonb not null default '[]', check_in_at timestamptz, check_out_at timestamptz, notes text, staff_id uuid, longitude numeric);",
  'create table private.cleanma_standalone_portal_visits(id uuid primary key, company_id uuid, customer_id uuid, title text, scheduled_date timestamptz, status text);',
  'create table public.client_portal_links(id uuid primary key default gen_random_uuid(), company_id uuid, client_id uuid, token uuid unique, revoked_at timestamptz, expires_at timestamptz);',
  'create table private.cleanma_standalone_portal_links(link_id uuid primary key);',
  "create function private.cleanma_standalone_product_quantity(c uuid,p text) returns integer language sql stable as $$ select entitled::int from public.companies where id=c and p='branded_client_portal' $$;",
  "create function private.cleanma_require_standalone_product(p text) returns uuid language plpgsql stable as $$ declare c uuid; begin",
  "  select company_id into c from public.profiles where id=auth.uid() and role='owner' and is_active;",
  "  if c is null or coalesce(private.cleanma_standalone_product_quantity(c,p),0)=0 then raise exception 'Active owner product required' using errcode='42501'; end if; return c; end; $$;",
].join('\n'));
await db.query('insert into public.companies(id) values($1),($2)',[a,b]);
await db.query("insert into public.profiles values($1,$2,'owner',true),($3,$4,'owner',true),($5,$2,'cleaner',true)",[owner,a,outsider,b,cleaner]);
await db.query("insert into public.clients(id,company_id,name) values($1,$2,'Riverside'),($3,$2,'Not Riverside'),($4,$5,'Other company')",[customer,a,other,foreignCustomer,b]);
await db.query("insert into public.client_locations values($1,$2,$3,'Riverside reception','private address'),($4,$2,$3,'Riverside kitchen',null),($5,$2,$6,'Other site',null)",[site1,a,customer,site2,otherSite,other]);
for(const [job,c,client] of [[job1,a,customer],[job2,a,customer],[otherJob,a,other],[foreignJob,b,foreignCustomer]]) {
  await db.query("insert into public.jobs values($1,$2,$3,'Internal job title',now(),'in_progress',$4,now()-interval '1 hour',null,'internal note',$5,42)",[
    job,c,client,JSON.stringify([{label:'Clean floors',done:true,internal:'sensitive'},{label:'Keep private',done:true}, {label:'Not done',done:false},{label:'String flag',done:'true'}]),cleaner,
  ]);
}
for(const [visit,c,client] of [[visit1,a,customer],[visit2,a,customer],[otherVisit,a,other],[foreignVisit,b,foreignCustomer]]) {
  await db.query("insert into private.cleanma_standalone_portal_visits values($1,$2,$3,'Published title',now(),'scheduled')",[visit,c,client]);
}
await db.query("insert into public.client_portal_links(company_id,client_id,token,expires_at) values($1,$2,$3,now()+interval '1 day'),($1,$2,$4,now()+interval '1 day')",[a,customer,token,legacyToken]);
await db.query('insert into private.cleanma_standalone_portal_links select id from public.client_portal_links where token=$1',[token]);
await db.exec(await readFile(process.env.PORTAL_DELIVERY_MIGRATION || 'supabase/migrations/20261221211058_cleanma_portal_delivery_evidence.sql','utf8'));

const save=(...params)=>call('cleanma_save_portal_delivery',...params);
const read=token=>call('cleanma_read_portal_delivery',token);
const options=visit=>call('cleanma_portal_delivery_options',visit);
await assume('anon');
assert.equal(await read(wrongToken),null);
assert.equal(await read(legacyToken),null);
assert.deepEqual(await read(token),[]);
await assert.rejects(()=>options(visit1),/permission denied/);
await assert.rejects(()=>call('cleanma_add_portal_site',visit1,'Should not be allowed'),/permission denied/);
await assert.rejects(()=>save(visit1,site1,job1,['Clean floors']),/permission denied/);
await assert.rejects(()=>scalar('select count(*) from private.cleanma_portal_delivery'),/permission denied/);

await assume('authenticated',cleaner);
await assert.rejects(()=>options(visit1),/Active owner product required/);
await assume('authenticated',outsider);
await assert.rejects(()=>options(visit1),/active customer visit/);
await assert.rejects(()=>save(visit1,site1,job1,[]),/active customer visit/);
await assume('authenticated',owner);
await assert.rejects(()=>call('cleanma_add_portal_site',foreignVisit,'Cross company'),/active customer visit/);
await assert.rejects(()=>call('cleanma_add_portal_site',visit1,'\n\u000b Private'),/site label/);
const added = await call('cleanma_add_portal_site',visit1,'Warehouse');
assert.ok(added);
assert.equal(await call('cleanma_add_portal_site',visit1,' warehouse '),added);
const choices = await options(visit1);
assert.deepEqual(choices.locations.map(x=>x.id).sort(),[site1,site2,added].sort());
assert.deepEqual(choices.jobs.map(x=>x.id).sort(),[job1,job2]);
assert.deepEqual(choices.jobs[0].tasks,['Clean floors','Keep private']);
await assert.rejects(()=>save(visit1,otherSite,job1,[]),/site belonging/);
await assert.rejects(()=>save(visit1,site1,otherJob,[]),/matching job/);
await assert.rejects(()=>save(visit1,site1,foreignJob,[]),/matching job/);
await assert.rejects(()=>save(visit1,site1,null,['Clean floors']),/marked done/);
await assert.rejects(()=>save(visit1,site1,job1,['Not done']),/marked done/);
assert.equal(await save(visit1,site1,job1,['Clean floors','Clean floors']),true);
assert.equal(await save(visit2,site2,null,[]),true);
assert.equal(await save(otherVisit,otherSite,otherJob,[]),true);
await assume('anon');
let entries = await read(token);
assert.equal(entries.length,2);
const running=entries.find(x=>x.visit_id===visit1);
assert.equal(running.status,'in_progress');
assert.equal(running.proof,null);
assert.deepEqual(running.completed_tasks,['Clean floors']);
assert.deepEqual(running.location,{id:site1,label:'Riverside reception'});
assert.deepEqual(entries.find(x=>x.visit_id===visit2).location,{id:site2,label:'Riverside kitchen'});
assert.doesNotMatch(JSON.stringify(entries),/Keep private|Not done|String flag|internal note|Internal job title|private address|staff|longitude|sensitive/);

await db.exec('reset role');
await db.query("update public.jobs set status='completed',check_out_at=now() where id=$1",[job1]);
await assume('anon');
entries = await read(token);
const proof=entries.find(x=>x.visit_id===visit1).proof;
assert.equal(new Date(proof.check_out)-new Date(proof.check_in)>0,true);
assert.deepEqual(Object.keys(proof).sort(),['check_in','check_out']);

await db.exec('reset role');
await db.query("update public.jobs set checklist='[]', check_out_at=now()+interval '1 hour' where id=$1",[job1]);
await assume('anon');
assert.equal((await read(token)).find(x=>x.visit_id===visit1).proof,null);
assert.deepEqual((await read(token)).find(x=>x.visit_id===visit1).completed_tasks,[]);
await db.exec('reset role');
await db.query('update public.jobs set client_id=$2 where id=$1',[job1,other]);
await db.query('update public.client_locations set customer_id=$2 where id=$1',[site1,other]);
await assume('anon');
assert.equal((await read(token)).some(x=>x.visit_id===visit1),false);
await db.exec('reset role');
await db.query('update public.companies set entitled=false where id=$1',[a]);
await assume('anon');
assert.equal(await read(token),null);
await db.exec('reset role');
await db.query('update public.companies set entitled=true where id=$1',[a]);
await db.query('update public.client_portal_links set revoked_at=now() where token=$1',[token]);
await assume('anon');
assert.equal(await read(token),null);
await db.exec('reset role');
await db.query("update public.client_portal_links set revoked_at=null,expires_at=now()-interval '1 minute' where token=$1",[token]);
await assume('anon');
assert.equal(await read(token),null);
await db.close();
console.log('Pass: receipt provenance, owner/tenant scope, allowed evidence, revocation/expiry, customer site isolation.');
