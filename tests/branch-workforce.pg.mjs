import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
const id = n => `10000000-0000-4000-8000-${String(n).padStart(12,"0")}`;
const [company, outsider, owner, foreignOwner, guest, branch, source, foreignBranch, client, team, sourceTeam,
  original, local, remote, off, busy, intruder, future, overdue, checked, overlap, done1, done2, open]
  = Array.from({length:24},(_,i)=>id(i+1));
const sql = (name,args) => db.query("select public."+name+"("+args.map((_,i)=>"$"+(i+1)).join(",")+") as result",args)
  .then(res=>res.rows[0].result);
const set = actor => db.exec(`reset role; set role authenticated; set test.uid = '${actor}'`);
const root = () => db.exec("reset role");
await db.exec(`
create role anon; create role authenticated; create role service_role; create publication supabase_realtime; create schema auth; create schema private; grant usage on schema private to authenticated;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
create table auth.users (id uuid primary key,email_confirmed_at timestamptz,email text,is_anonymous bool default false,banned_until timestamptz);
create table public.companies (id uuid primary key,owner_user_id uuid,seats integer default 2);
create table public.profiles (id uuid primary key,company_id uuid,role text,is_active bool);
create function private.get_my_company_id() returns uuid language sql stable security definer set search_path='' as $$ select p.company_id from public.profiles p where p.id=auth.uid() $$;
create function private.is_company_owner(c uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.profiles p where p.id=auth.uid() and p.company_id=c and p.role='owner' and p.is_active) $$;
create function private.company_addon_quantity_unchecked(c uuid,slug text) returns integer language sql stable security definer set search_path='' as $$ select x.seats from public.companies x where x.id=c $$;
create table public.clients(id uuid primary key,company_id uuid,name text,is_archived bool default false,unique(company_id,id));
create table public.staff(id uuid primary key,company_id uuid,name text,profile_id uuid,is_active bool default true,weekly_hours numeric(5,2),unique(company_id,id));
create table public.jobs(id uuid primary key,company_id uuid,client_id uuid,staff_id uuid,title text,scheduled_date timestamptz,duration_minutes integer,status text,check_in_at timestamptz,check_out_at timestamptz,unique(company_id,id));
insert into auth.users(id,email_confirmed_at,email) values ('${owner}',now(),'local-owner@example.invalid'),('${foreignOwner}',now(),'other-owner@example.invalid'),('${guest}',now(),'guest@example.invalid');
insert into public.companies(id,owner_user_id) values ('${company}','${owner}'),('${outsider}','${foreignOwner}');
insert into public.profiles values ('${owner}','${company}','owner',true),('${foreignOwner}','${outsider}','owner',true);
insert into public.clients(id,company_id,name) values ('${client}','${company}','Synthetic client');
insert into public.staff(id,company_id,name,weekly_hours) values
('${original}','${company}','Original',0),('${local}','${company}','Same team',null),
('${remote}','${company}','Other branch',null),('${off}','${company}','Approved absence',null),
('${busy}','${company}','Overlapping book',null),('${intruder}','${outsider}','Foreign staff',null);
`);
for (const migration of ["20261109155341_staff_absences.sql","20261220060200_advanced_multibranch.sql","20261222001400_branch_workforce.sql","20261222005756_cleanma_branch_governance.sql"]) {
  await db.exec(await readFile(new URL("../supabase/migrations/"+migration,import.meta.url),"utf8"));
}
await db.exec(`
insert into private.cleanma_branches(id,company_id,name,created_at) values
('${branch}','${company}','Primary fixture',now()-interval '1 day'),
('${source}','${company}','Second fixture',now()),
('${foreignBranch}','${outsider}','Isolated fixture',now());
insert into private.cleanma_branch_teams(id,branch_id,name) values ('${team}','${branch}','Destination team'),('${sourceTeam}','${source}','Home team');
insert into private.cleanma_branch_managers values ('${branch}','${guest}');
insert into private.cleanma_branch_customers values ('${company}','${branch}','${client}');
insert into private.cleanma_branch_roster values
('${company}','${branch}','${team}','${original}'),('${company}','${branch}','${team}','${local}'),
('${company}','${source}','${sourceTeam}','${remote}'),('${company}','${source}','${sourceTeam}','${off}'),
('${company}','${source}','${sourceTeam}','${busy}');
insert into public.jobs values
('${future}','${company}','${client}','${original}','Future',now()+interval '1 hour',30,'scheduled',null,null),
('${overdue}','${company}','${client}','${original}','No check-in',now()-interval '1 hour',30,'scheduled',null,null),
('${checked}','${company}','${client}','${original}','Checked in',now()-interval '1 hour',30,'scheduled',now()-interval '50 minutes',null),
('${overlap}','${company}','${client}','${busy}','Elsewhere',now()+interval '70 minutes',60,'scheduled',null,null),
('${done1}','${company}','${client}','${original}','Complete one',now()-interval '45 minutes',15,'completed',now()-interval '45 minutes',now()-interval '20 minutes'),
('${done2}','${company}','${client}','${original}','Complete two',now()-interval '35 minutes',15,'completed',now()-interval '35 minutes',now()-interval '15 minutes'),
('${open}','${company}','${client}','${original}','Open',now()-interval '2 hours',15,'in_progress',now()-interval '2 hours',null);
insert into private.cleanma_branch_visits select '${company}','${branch}','${team}',id from public.jobs
where id in ('${future}','${overdue}','${checked}');
insert into public.staff_absences(company_id,staff_id,absence_type,start_date,end_date,reason,status)
values ('${company}','${off}','folga',(now() at time zone 'Europe/London')::date,
((now()+interval '2 hours') at time zone 'Europe/London')::date,'Fixture','approved');
`);
const get = branchId => sql("cleanma_branch_workforce",[branchId]);
const suggestions = () => sql("cleanma_branch_workforce_candidates",[branch,future]);
const cover = (previous,next,job=future) => sql("cleanma_branch_assign_cover",[branch,job,previous,next]);
await set(guest);
await assert.rejects(()=>get(branch),/Branch access denied/);
await assert.rejects(()=>cover(original,remote),/Branch access denied/);
await set(foreignOwner);
await assert.rejects(()=>get(branch),/Branch access denied/);
await set(owner);
await assert.rejects(()=>get(foreignBranch),/Branch access denied/);
const data = await get(branch);
assert.equal(data.overdue.map(row=>row.id).join(","),overdue);
assert.equal(data.upcoming[0].id,future);
const elapsed = Number((await db.query(`select round(greatest(0,extract(epoch from
  (now()-interval '15 minutes' - greatest(now()-interval '45 minutes',
     date_trunc('week',now() at time zone 'Europe/London') at time zone 'Europe/London'))))/3600,2) as h`)).rows[0].h);
assert.equal(Number(data.overtime[0]?.worked_hours??0),elapsed,"overlapping completed time is merged and open time excluded");
const available = await suggestions();
assert.deepEqual(available.map(row=>[row.staff_id,row.cross_branch]),[[local,false],[remote,true]]);
await assert.rejects(()=>cover(original,off),/no longer available/);
await assert.rejects(()=>cover(original,busy),/no longer available/);
await assert.rejects(()=>cover(original,intruder),/no longer available/);
await assert.rejects(()=>cover(original,remote,checked),/no longer eligible/);
await assert.rejects(()=>db.query("select * from private.cleanma_branch_visit_cover"),/permission denied/);
assert.equal(await cover(original,remote),future);
assert.equal((await get(branch)).upcoming[0].cover_from,"Second fixture");
await set(guest);
const managerSchedule=await sql("cleanma_branch_schedule",[branch]);
assert.equal(managerSchedule.visits.find(v=>v.id===future).staff_id,remote);
assert.ok(!managerSchedule.teams[0].staff.some(v=>v.id===remote),"temporary cover must not create destination membership");
await set(owner);
await assert.rejects(()=>cover(original,local),/changed/);
assert.equal(await cover(remote,local),future);
assert.equal((await get(branch)).upcoming[0].cover_from,null);
await root(); await db.exec(`update public.companies set seats=1 where id='${company}'`);
await set(owner);
assert.ok(!(await suggestions()).some(row=>row.staff_id===remote));
await root(); await db.exec(`update public.companies set seats=0 where id='${company}'`);
await set(owner);
await assert.rejects(()=>get(branch),/not covered/);
await db.close();
console.log("Pass: owner/tenant/entitlement gates, incomplete times excluded, overlap deduplication, expired alerts, cover membership, active source, and stale/absent/busy rejection.");
