import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const {PGlite}=await import(process.env.PGLITE_MODULE||"@electric-sql/pglite");const db=new PGlite();
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const [one,two,a,b,client,worker]=[1,2,3,4,5,6].map(id);
await db.exec(`
 create schema private; create role anon; create role authenticated;
 create table public.companies(id uuid primary key);
 create table private.cleanma_branches(id uuid primary key,company_id uuid,name text,unique(company_id,id));
 create table private.cleanma_branch_teams(id uuid primary key,branch_id uuid);
 create table private.cleanma_branch_visits(company_id uuid,branch_id uuid,job_id uuid);
 create table public.jobs(id uuid primary key default gen_random_uuid(),company_id uuid,status text,title text,scheduled_date timestamptz,
   duration_minutes int, check_in_at timestamptz,check_out_at timestamptz,client_id uuid,staff_id uuid,site_latitude numeric,site_longitude numeric);
 create table public.clients(id uuid,company_id uuid,name text,is_archived bool,site_latitude numeric,site_longitude numeric);
 create table public.client_locations(company_id uuid,customer_id uuid);
 create table public.staff(id uuid,company_id uuid,name text,is_active bool);
 create function private.get_my_company_id() returns uuid language sql stable as $$select nullif(current_setting('test.company',true),'')::uuid$$;
 create function private.is_company_owner(c uuid) returns bool language sql stable as $$select private.get_my_company_id()=c and current_setting('test.owner',true)='yes'$$;
 create function private.company_addon_quantity_unchecked(uuid,text) returns int language sql stable as $$select 1$$;
 create function private.cleanma_branch_enabled(c uuid,b uuid) returns bool language sql stable as $$select c in ('${one}','${two}')$$;
 create function private.cleanma_require_branch(branch uuid,owners_only bool) returns uuid language plpgsql stable as $$
 declare c uuid := (select company_id from private.cleanma_branches where id=branch);
 begin if private.is_company_owner(c) is not true then raise exception 'Branch access denied'; end if; return c; end $$;
 insert into public.companies values ('${one}'),('${two}');
 insert into private.cleanma_branches values ('${a}','${one}','A'),('${b}','${two}','B');
 insert into public.clients values ('${client}','${one}','Customer',false,51.34,-0.45);
 insert into public.staff values ('${worker}','${one}','Cleaner',true);
 with inserted as (
  insert into public.jobs(company_id,status,title,scheduled_date,duration_minutes,client_id,staff_id) select
   '${one}','scheduled','Next visit',date_trunc('day',now() at time zone 'Europe/London')+interval '1 day',45,'${client}','${worker}' from generate_series(1,203)
  returning id
 ) insert into private.cleanma_branch_visits select '${one}','${a}',id from inserted;
`);
await db.exec(await readFile("supabase/migrations/20261222011500_cleanma_branch_control_centre.sql","utf8"));
const scalar=async(sql,param=[])=>Object.values((await db.query(sql,param)).rows[0])[0];
const day=await scalar("select to_char((now() at time zone 'Europe/London')::date+1,'YYYY-MM-DD')");
await db.exec(`set role authenticated;set test.company='${one}';set test.owner='yes'`);
const rows=await scalar("select public.cleanma_branch_control_overview()");
assert.equal(rows.length,1);assert.equal(rows[0].id,a);assert.equal(rows[0].upcoming,203);assert.equal(rows[0].scheduled_minutes,203*45);
assert.equal(await scalar("select public.cleanma_branch_franchise_save($1,'Operator','Agreement',29900,500,'active',current_date)",[a]),true);
assert.equal((await scalar("select public.cleanma_branch_franchise_read($1)",[a])).monthly_fee_pence,29900);
await assert.rejects(()=>scalar("select public.cleanma_branch_franchise_read($1)",[b]),/access denied/);
const route=await scalar("select public.cleanma_branch_route_stops($1,$2)",[a,day]);
assert.equal(route.stops.length,203);assert.equal(route.stops[0].latitude,51.34);
await assert.rejects(()=>scalar("select public.cleanma_branch_route_stops($1,$2)",[b,day]),/access denied/);
await db.exec("set test.owner='no'");
await assert.rejects(()=>scalar("select public.cleanma_branch_control_overview()"),/active multi-branch owner/i);
await db.exec("reset role;set role anon");
await assert.rejects(()=>scalar("select public.cleanma_branch_control_overview()"),/permission denied/);
await db.close();console.log("Branch dashboard and routing: scope, franchise register, and accurate counts beyond table display cap passed.");
