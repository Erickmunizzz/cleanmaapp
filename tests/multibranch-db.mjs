/**
 * Run against disposable local Postgres WASM; no application data/network.
 * Install @electric-sql/pglite in a temporary directory and set
 * PGLITE_IMPORT to the absolute path of its dist/index.js (or use the npm package).
 * This uses a minimal schema with legacy authorization predicates and entitlement fixtures.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_IMPORT || "@electric-sql/pglite");
const db = new PGlite();
const uuid = n => "00000000-0000-0000-0000-" + String(n).padStart(12,"0");
const [a,b,c,d,m,n,o,p,q,s,t,u,v,w,x] = Array.from({length:15},(_,i)=>uuid(i+1));
const times = (days) => new Date(Date.now()+days*86400000).toISOString();
const legacyAbsence = await readFile(new URL("../supabase/migrations/20261109155341_staff_absences.sql",import.meta.url),"utf8");
await db.exec(`
create role anon; create role authenticated;
create schema auth; create schema private;
grant usage on schema auth,public,private to authenticated;
create function auth.uid() returns uuid language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false,banned_until timestamptz);
create table public.companies(id uuid primary key, owner_user_id uuid);
create table public.profiles(id uuid primary key, company_id uuid, role text, is_active boolean default true);
create table public.clients(id uuid primary key,company_id uuid,name text,is_archived boolean default false,email text,unique(company_id,id));
create table public.staff(id uuid primary key,company_id uuid,name text,is_active boolean default true,profile_id uuid,hourly_rate numeric,unique(company_id,id));
create table public.jobs(id uuid primary key default gen_random_uuid(), company_id uuid, client_id uuid, staff_id uuid,
  title text, scheduled_date timestamptz, duration_minutes integer, status text default 'scheduled', check_in_at timestamptz, notes text, unique(company_id,id));
create table public.staff_absences(company_id uuid,staff_id uuid,status text,start_date date,end_date date);
create table private.entitlements(company_id uuid primary key,qty integer);
create function private.company_addon_quantity_unchecked(id uuid,feature text) returns integer
language sql stable security definer set search_path='' as $$ select coalesce((select qty from private.entitlements where company_id=id and feature='advanced_multibranch'),0) $$;
revoke all on function private.company_addon_quantity_unchecked(uuid,text) from public,anon,authenticated;
create function private.get_my_company_id() returns uuid language sql stable security definer set search_path=''
as $$ select company_id from public.profiles where id=auth.uid() and is_active $$;
create function private.is_company_owner(id uuid) returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.companies c where c.id=$1 and (c.owner_user_id=auth.uid()
 or exists(select 1 from public.profiles p where p.id=auth.uid() and p.company_id=c.id and p.role='owner' and p.is_active))) $$;
create function private.is_assigned_staff(staff_id uuid,company_id uuid) returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.staff s join public.profiles p on p.id=s.profile_id and p.company_id=s.company_id
where s.id=$1 and s.company_id=$2 and s.profile_id=auth.uid() and s.is_active and p.role='cleaner' and p.is_active) $$;
create function public.current_subscription_access() returns jsonb language sql stable security definer set search_path=''
as $$ select jsonb_build_object('role',role,'active',is_active) from public.profiles where id=auth.uid() and is_active $$;
alter table public.jobs enable row level security;
alter table public.staff enable row level security;
alter table public.clients enable row level security;
alter table public.companies enable row level security;
create policy jobs_owner_all on public.jobs for all to authenticated using (private.is_company_owner(company_id)) with check (private.is_company_owner(company_id));
create policy jobs_cleaner_select_assigned on public.jobs for select to authenticated using (private.is_assigned_staff(staff_id,company_id));
create policy clients_owner_select on public.clients for select to authenticated using (private.is_company_owner(company_id));
create policy staff_owner_select on public.staff for select to authenticated using (private.is_company_owner(company_id));
create policy companies_owner_select on public.companies for select to authenticated using (private.is_company_owner(id) or private.get_my_company_id()=id);
grant select,insert,update on public.jobs to authenticated;
grant select on public.clients,public.staff,public.companies to authenticated;
insert into auth.users(id,email,email_confirmed_at) values
  ('${c}','owner-a@example.invalid',now()),('${d}','owner-b@example.invalid',now()),
  ('${m}','manager-a@example.invalid',now()),('${n}','stranger@example.invalid',now()),
  ('${o}','unverified@example.invalid',null),('${p}','cleaner@example.invalid',now());
insert into public.companies values ('${a}','${c}'),('${b}','${d}');
insert into public.profiles values ('${c}','${a}','owner',true),('${d}','${b}','owner',true),('${p}','${a}','cleaner',true);
insert into private.entitlements values ('${a}',2),('${b}',1);
insert into public.clients values ('${q}','${a}','Customer A',false,'private@example.invalid'),
  ('${s}','${a}','Customer B',false,null),('${t}','${b}','Other company customer',false,null);
insert into public.staff values ('${u}','${a}','Cleaner A',true,'${p}',20),('${v}','${a}','Cleaner B',true,null,25),('${w}','${b}','Other company cleaner',true,null,30);
`);
await db.exec(legacyAbsence.slice(legacyAbsence.indexOf("create function private.staff_shift_window"),legacyAbsence.indexOf("create function private.guard_job_staff_absence")));
await db.exec(await readFile(new URL("../supabase/migrations/20261220060200_advanced_multibranch.sql",import.meta.url),"utf8"));
const read = async (sql, bindings = []) => (await db.query(sql,bindings)).rows[0]?.value;
const auth = async (user,role="authenticated") => {await db.exec("reset role");await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);await db.exec("set role "+role);};
const create = name => read("select public.cleanma_create_branch($1) as value",[name]);
const manage = (branch,action,target=null,team=null,label=null) => read("select public.cleanma_branch_owner_config($1,$2,$3,$4,$5) as value",[branch,action,target,team,label]);
const overview = () => read("select public.cleanma_branch_owner_overview() as value");
const schedule = branch => read("select public.cleanma_branch_schedule($1) as value",[branch]);
const save = (branch,team,customer,cleaner,time=times(1),existing=null) => read(
  "select public.cleanma_save_branch_visit($1,$2,$3,$4,'Scheduled visit',$5,60,$6) as value",[branch,team,customer,cleaner,time,existing]);
const deny = promise => assert.rejects(promise,e=>e.code==="42501");
await auth(c);
const A = await create("Branch A"), B=await create("Branch B");
await deny(create("Over capacity"));
assert.equal((await overview()).capacity,2);
await manage(A,"create_team",null,null,"Team A");
await manage(B,"create_team",null,null,"Team B");
const TA=(await schedule(A)).teams[0].id, TB=(await schedule(B)).teams[0].id;
await manage(A,"assign_customer",q);
await manage(B,"assign_customer",s);
await manage(A,"assign_staff",u,TA);
await manage(B,"assign_staff",v,TB);
await assert.rejects(manage(A,"assign_staff",w,TA),e=>e.code==="22023");
await assert.rejects(manage(A,"assign_customer",t),e=>e.code==="22023");
await assert.rejects(manage(A,"grant_manager",o),e=>e.code==="22023");
await assert.rejects(manage(A,"grant_manager",p),e=>e.code==="22023");
await manage(A,"grant_manager",m);
await auth(d);
const C=await create("Other tenant branch");
await deny(schedule(A));
await auth(m);
assert.deepEqual((await read("select public.cleanma_my_managed_branches() as value")).map(r=>r.id),[A]);
assert.equal(await read("select public.current_subscription_access() as value"),null);
for(const table of ["jobs","clients","staff","companies"]) assert.equal(Number(await read("select count(*) as value from public."+table)),0);
await deny(read("select count(*) as value from private.cleanma_branch_managers"));
await deny(read("select count(*) as value from private.cleanma_branch_roster"));
await deny(read("select private.company_addon_quantity_unchecked($1,'advanced_multibranch') as value",[a]));
await deny(overview());
await deny(create("Guest cannot create"));
await deny(manage(A,"grant_manager",n));
await deny(schedule(B));
await deny(schedule(C));
await deny(save(A,TA,s,u));
await deny(save(A,TB,q,v));
await deny(save(A,TA,t,u));
await deny(save(A,TA,q,v));
const sameTime=times(1);
const job=await save(A,TA,q,u,sameTime);
await assert.rejects(save(A,TA,q,u,sameTime), e=>e.code==="23514");
assert.equal(Number(await read("select count(*) as value from public.jobs")),0);
const branchData=await schedule(A);
assert.equal(branchData.visits[0].id,job);
assert.equal(branchData.customers[0].name,"Customer A");
assert.equal(branchData.customers[0].email,undefined);
assert.equal(branchData.teams[0].staff[0].hourly_rate,undefined);
assert.deepEqual(branchData.managers,[]);
assert.equal(await save(A,TA,q,u,times(3),job),job);
await auth(p);
assert.equal(await read("select id as value from public.jobs"),job);
await deny(schedule(A));
await auth(c);
assert.equal(await read("select id as value from public.jobs"),job);
const jobB=await save(B,TB,s,v);
await auth(m);
await deny(save(A,TA,q,u,times(2),jobB));
await db.exec("reset role");
await db.query("insert into public.staff_absences values ($1,$2,'approved',$3::timestamptz::date,$3::timestamptz::date)",[a,u,times(8)]);
await auth(m);
await assert.rejects(save(A,TA,q,u,times(8)),e=>e.code==="23514");
await db.exec("reset role");
await db.query("update private.entitlements set qty=0 where company_id=$1",[a]);
await auth(m);
await deny(schedule(A));
await deny(save(A,TA,q,u));
await auth(c);
await manage(A,"revoke_manager",m);
await db.exec("reset role");
await db.query("update private.entitlements set qty=1 where company_id=$1",[a]);
await auth(c);
assert.deepEqual((await overview()).branches.map(b=>b.enabled),[true,false]);
await deny(schedule(B));
await auth(m);
await deny(schedule(A));
await auth(n,"anon");
await deny(schedule(A));
await db.close();
console.log("Branch access, role separation, realised jobs, scope, quota, expiry & revocation passed.");

