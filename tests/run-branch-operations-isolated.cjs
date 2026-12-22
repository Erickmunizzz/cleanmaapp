const { PGlite }=require(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const fs=require('node:fs');
(async()=>{
 const db=new PGlite();
 await db.exec(`
 create schema private; create role authenticated; create role anon;
 create table public.companies(id uuid primary key);
 create table private.cleanma_branches(id uuid primary key, company_id uuid references companies(id),name text,unique(company_id,id));
 create table public.clients(id uuid primary key,company_id uuid references companies(id),name text,is_archived boolean not null default false,unique(company_id,id));
 create table private.cleanma_branch_customers(company_id uuid not null,branch_id uuid not null,customer_id uuid not null);
 create function private.cleanma_require_branch(branch uuid, owners_only boolean) returns uuid language plpgsql as $$
 declare org uuid;
 begin
 select company_id into org from private.cleanma_branches where id=branch;
 if org is null or not coalesce(current_setting('fixture.owner_allowed', true)::boolean,false) or not owners_only then
 raise exception 'Branch access denied.' using errcode='42501'; end if;
 return org;
 end $$;
 insert into companies values('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
 insert into private.cleanma_branches values
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','Manchester'),
 ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','Leeds'),
 ('10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000002','Unrelated');
 insert into clients values
 ('10000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000001','Test customer',false),
 ('10000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000002','Unrelated customer',false);
 insert into private.cleanma_branch_customers values
 ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000004');
 select set_config('fixture.owner_allowed','true',false);
 `);
 await db.exec(fs.readFileSync('supabase/migrations/20261222092000_cleanma_branch_operations.sql','utf8'));
 await db.exec(fs.readFileSync('tests/branch-operations.sql','utf8'));
 await db.close();
 console.log('PASS branch operations migration and 14 isolated SQL assertions');
})().catch(e=>{console.error(e);process.exitCode=1});
