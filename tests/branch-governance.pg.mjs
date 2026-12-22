import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { PGlite } = await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const db = new PGlite();
const id = i => '40000000-0000-4000-8000-' + String(i).padStart(12, '0');
const [otherCompany, company, owner, manager, another, customer, staff, branch, otherBranch, team, extra, otherOwner, otherRequest] = Array.from({ length:13 }, (_,i) => id(i+1));
const scalar = async (q,p=[]) => Object.values((await db.query(q,p)).rows[0])[0];
const assume = async (role,uid='') => { await db.exec('reset role; set role '+role); await scalar("select set_config('test.uid',$1,false)",[uid]); };
const call = (fn,...params) => scalar('select public.' + fn + '('+params.map((_,i)=>'$'+(i+1)).join(',')+')',params);
const tomorrow = new Date(Date.now()+48*60*60*1000);
const later = new Date(Date.now()+50*60*60*1000);
const clock = new Date(Date.now()+5*24*60*60*1000).toISOString().slice(0,10);
await db.exec([
  'create role anon;create role authenticated;create role service_role;create schema auth;create schema private;',
  'grant usage on schema private to authenticated;',
  "create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;",
  'create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz, is_anonymous boolean default false, banned_until timestamptz);',
  'create table public.companies(id uuid primary key,owner_user_id uuid,capacity integer default 1);',
  'create table public.profiles(id uuid primary key);',
  'create table public.clients(id uuid primary key,company_id uuid,name text,is_archived boolean default false,unique(company_id,id));',
  'create table public.staff(id uuid primary key,company_id uuid,profile_id uuid,name text,is_active boolean default true,unique(company_id,id));',
  "create table public.jobs(id uuid primary key default gen_random_uuid(),company_id uuid,client_id uuid,staff_id uuid,title text,scheduled_date timestamptz,duration_minutes integer,status text default 'scheduled',check_in_at timestamptz,unique(company_id,id));",
  'create table public.staff_absences(company_id uuid,staff_id uuid,status text,start_date date,end_date date);',
  'create function private.company_addon_quantity_unchecked(c uuid,sku text) returns integer language sql stable as $$select capacity from public.companies where id=c$$;',
  'create function private.is_company_owner(c uuid) returns boolean language sql stable as $$select exists(select 1 from public.companies where id=c and owner_user_id=auth.uid())$$;',
  'create function private.get_my_company_id() returns uuid language sql stable as $$select id from public.companies where owner_user_id=auth.uid()$$;',
  "create function private.staff_shift_window(t timestamptz,minutes integer) returns tstzrange language sql immutable as $$select tstzrange(t,t+make_interval(mins=>minutes),'[)')$$;",
].join('\n'));
await db.exec(await readFile('supabase/migrations/20261220060200_advanced_multibranch.sql','utf8'));
await db.exec(await readFile('supabase/migrations/20261222005756_cleanma_branch_governance.sql','utf8'));
await db.query('insert into public.companies(id,owner_user_id) values($1,$2),($3,$4)',[company,owner,otherCompany,otherOwner]);
await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'manager@example.test',now()),($2,'another@example.test',now()),($3,'outsider@example.test',now())",[manager,another,extra]);
await db.query("insert into public.clients(id,company_id,name) values($1,$2,'Case Accounts')",[customer,company]);
await db.query("insert into public.staff(id,company_id,name) values($1,$2,'Case Cleaner')",[staff,company]);
await db.query("insert into private.cleanma_branches(id,company_id,name) values($1,$2,'North'),($3,$4,'Foreign')",[branch,company,otherBranch,otherCompany]);
await db.query("insert into private.cleanma_branch_teams(id,branch_id,name) values($1,$2,'Team A')",[team,branch]);
await db.query('insert into private.cleanma_branch_customers values($1,$2,$3)',[company,branch,customer]);
await db.query('insert into private.cleanma_branch_roster values($1,$2,$3,$4)',[company,branch,team,staff]);
await db.query('insert into private.cleanma_branch_managers values($1,$2),($1,$3),($4,$5)',[branch,manager,another,otherBranch,extra]);
const governance = b => call('cleanma_branch_governance',b);
const permission = (b,m,c,e,s) => call('cleanma_set_manager_permissions',b,m,c,e,s);
const schedule = (title,when,existing=null) => call('cleanma_save_branch_visit',branch,team,customer,staff,title,when,60,existing);
const submit = (key,b=branch,amount=2350,title='Equipment replacement') => call('cleanma_submit_branch_approval',b,key,'expense',title,'Replacement needed before the next service.',amount,null,null);
const decide = (b,request,state='approved') => call('cleanma_decide_branch_approval',b,request,state,'Decision recorded for next review.');
await assume('anon');
await assert.rejects(()=>governance(branch),/permission denied/);
await assume('authenticated',manager);
assert.deepEqual((await governance(branch)).permissions,{create_visits:true,edit_visits:true,submit_requests:false});
await assert.rejects(()=>governance(otherBranch),/Branch access denied/);
await assert.rejects(()=>permission(branch,manager,false,false,true),/Branch access denied/);
await assert.rejects(()=>submit(id(30)),/cannot submit/);
await assert.rejects(()=>scalar('select private.cleanma_save_branch_visit_original($1,$2,$3,$4,$5,$6,60,null)',[branch,team,customer,staff,'Bypass',tomorrow]),/permission denied/);
await assert.rejects(()=>scalar('select count(*) from private.cleanma_branch_approvals'),/permission denied/);
const job = await schedule('Original visit',tomorrow);
assert.ok(job);
await assert.rejects(()=>schedule('Overlapping visit',tomorrow),/already has a visit/);
await assume('authenticated',owner);
assert.equal((await governance(branch)).activity[0].action,'visit_created');
assert.equal(await permission(branch,manager,false,false,true),true);
assert.equal(await permission(branch,another,true,true,true),true);
await assert.rejects(()=>permission(branch,extra,true,true,true),/existing manager/);
await assert.rejects(()=>governance(otherBranch),/Branch access denied/);
await assume('authenticated',manager);
assert.equal((await governance(branch)).activity.length,0);
await assert.rejects(()=>schedule('May not create',later),/does not have permission/);
await assert.rejects(()=>schedule('May not edit',later,job),/does not have permission/);
const expense = await submit(id(30));
assert.equal(await submit(id(30)),expense);
await assert.rejects(()=>submit(id(30),branch,3000),/different request/);
await assert.rejects(()=>submit(id(31),branch,-1),/claim amount/);
await assert.rejects(()=>decide(branch,expense),/Branch access denied/);
const leave = await call('cleanma_submit_branch_approval',branch,id(32),'leave','July leave','Annual leave for team member.',null,clock,clock);
const change = await call('cleanma_submit_branch_approval',branch,id(33),'change','Change routines','Proposed update to local routine.',null,null,null);
assert.ok(leave && change);
await assume('authenticated',another);
assert.equal((await governance(branch)).requests.length,0);
await assume('authenticated',extra);
const foreign = await governance(otherBranch);
assert.equal(foreign.requests.length,0);
await assert.rejects(()=>decide(otherBranch,expense),/Branch access denied/);
await assume('authenticated',owner);
const state = await governance(branch);
assert.equal(state.requests.length,3);
assert.equal(state.activity.filter(e=>e.action==='approval_requested').length,3);
assert.equal(await decide(branch,otherRequest),false);
assert.equal(await decide(branch,expense),true);
assert.equal(await decide(branch,expense,'declined'),false);
assert.equal(await decide(branch,leave),true);
assert.equal(await decide(branch,change,'declined'),true);
assert.equal(await permission(branch,manager,false,true,true),true);
await assume('authenticated',manager);
assert.equal((await governance(branch)).requests.find(r=>r.id===expense).status,'approved');
assert.equal((await governance(branch)).requests.find(r=>r.id===change).status,'declined');
assert.equal(await schedule('Permitted edit',later,job),job);
await assume('authenticated',owner);
assert.equal((await governance(branch)).activity.filter(e=>e.action==='visit_edited').length,1);
await db.exec('reset role');
assert.equal(Number(await scalar('select count(*) from public.staff_absences')),0);
assert.equal(Number(await scalar('select count(*) from public.jobs')),1);
await db.query('delete from private.cleanma_branch_managers where branch_id=$1 and user_id=$2',[branch,manager]);
await assume('authenticated',manager);
await assert.rejects(()=>governance(branch),/Branch access denied/);
await db.close();
console.log('Pass: actual legacy scheduling routine, permissions and membership isolation, owner-only one-way approvals, read/private data boundaries, idempotency and audit.');
