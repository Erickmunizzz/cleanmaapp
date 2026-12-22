import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const {PGlite}=await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const db=new PGlite();
const companyA='11111111-1111-4111-8111-111111111111',companyB='22222222-2222-4222-8222-222222222222';
const ownerA='10000000-0000-4000-8000-000000000001',ownerB='20000000-0000-4000-8000-000000000002',manager='30000000-0000-4000-8000-000000000003';
const branchA='aaaa0000-0000-4000-8000-000000000000',branchB='bbbb0000-0000-4000-8000-000000000000',branchSecond='cccc0000-0000-4000-8000-000000000000',disabledBranch='eeee0000-0000-4000-8000-000000000000';
const month='2025-06-01', date='2025-06-10';
const ids=['53000000-0000-4000-8000-000000000000','54000000-0000-4000-8000-000000000000','55000000-0000-4000-8000-000000000000','56000000-0000-4000-8000-000000000000'];
await db.exec([
 "create role anon; create role authenticated; create schema auth; create schema private;",
 "create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;",
 "create table auth.users(id uuid primary key);",
 "create table private.cleanma_branches(company_id uuid,id uuid unique,name text,enabled bool,primary key(company_id,id));",
 "create table private.owners(user_id uuid primary key,company_id uuid,eligible bool);",
 "create function private.cleanma_require_standalone_product(product text) returns uuid language plpgsql stable security definer as $$ declare team uuid; begin select company_id into team from private.owners where user_id=auth.uid() and eligible and product='advanced_multibranch'; if team is null then raise exception 'Active product and owner access required.' using errcode='42501'; end if; return team; end $$;",
 "create function private.cleanma_branch_enabled(company uuid,branch uuid) returns bool language sql stable security definer as $$ select exists(select 1 from private.cleanma_branches where company_id=company and id=branch and enabled) $$;",
].join('\n'));
for(const id of [ownerA,ownerB,manager])await db.query('insert into auth.users values($1)',[id]);
await db.query('insert into private.owners values($1,$2,true),($3,$4,true)',[ownerA,companyA,ownerB,companyB]);
for(const p of [[companyA,branchA,'Alpha',true],[companyA,branchSecond,'Two',true],[companyB,branchB,'Beta',true],[companyA,disabledBranch,'Inactive',false]]){
  await db.query('insert into private.cleanma_branches values($1,$2,$3,$4)',p);
}
await db.exec(await readFile(new URL('../supabase/migrations/20261222005801_cleanma_standalone_branch_financials.sql',import.meta.url),'utf8'));
const role=async(name,id="")=>db.exec("reset role; set role "+name+"; set test.uid='"+id+"';");
const scalar=async(sql,params=[])=>Object.values((await db.query(sql,params)).rows[0])[0];
const summary=()=>scalar("select public.cleanma_branch_financial_overview($1)",[month]);
const entry=(b,i,d,k,desc,amount=null,mins=null,rate=null)=>scalar("select public.cleanma_branch_financial_record($1,$2,$3,$4,$5,$6,$7,$8)",[b,i,d,k,desc,amount,mins,rate]);
const detail=(b,offset=0)=>scalar("select public.cleanma_branch_financial_entries($1,$2,$3)",[b,month,offset]);
const review=(b,done=true,period=month)=>scalar("select public.cleanma_branch_financial_review($1,$2,$3)",[b,period,done]);
const plan=(b,budget,target,margin)=>scalar("select public.cleanma_branch_financial_plan($1,$2,$3,$4,$5)",[b,month,budget,target,margin]);
await role('anon');
await assert.rejects(summary,/permission denied/);
await role('authenticated',manager);
await assert.rejects(summary,/Owner|owner/);
await assert.rejects(()=>entry(branchA,ids[0],date,"revenue","Out-of-scope",20000),/Owner|owner/);
await role('authenticated',ownerA);
assert.deepEqual((await summary()).map(x=>x.branch_name),["Alpha","Two"]);
assert.equal((await summary())[0].net_pence,null);
await assert.rejects(()=>scalar('select * from private.cleanma_branch_finance_entries'),/permission denied/);
await assert.rejects(()=>detail(branchB),/Financial branch access denied/);
await assert.rejects(()=>plan(branchB,50000,199990,5500),/Financial branch access denied/);
await assert.rejects(()=>detail(disabledBranch),/Financial branch access denied/);
await assert.rejects(()=>review(branchA,true,'2099-05-01'),/Future months/);
await plan(branchA,30000,220000,4000);
let row=(await summary())[0];
assert.equal(row.revenue_pence,'0');assert.equal(row.net_pence,null);assert.equal(row.cost_budget_pence,'30000');
await assert.rejects(()=>entry(branchA,ids[0],date,"revenue","Invalid",0),/positive recorded/);
await assert.rejects(()=>entry(branchA,ids[0],date,"labour","Invalid",null,1,1),/positive recorded/);
await assert.rejects(()=>entry(branchA,ids[0],'2099-06-10',"revenue","Future",200000),/already occurred/);
assert.equal(await entry(branchA,ids[0],date,"revenue","Office cleaning",200000),ids[0]);
assert.equal(await entry(branchA,ids[0],date,"revenue","Office cleaning",200000),ids[0]);
await assert.rejects(()=>entry(branchA,ids[0],date,"revenue","Not the same",200000),/could not be reused/);
await entry(branchA,ids[1],date,"expense","Supplies",25000);
await entry(branchA,ids[2],date,"labour","Time recorded",null,90,1250);
row=(await summary())[0];
assert.equal(row.entry_count,3);
assert.equal(row.revenue_pence,"200000");assert.equal(row.labour_pence,"1875");assert.equal(row.expense_pence,"25000");
assert.equal(row.cost_pence,"26875");assert.equal(row.net_pence,null);assert.equal(row.margin_bps,null);
assert.equal((await detail(branchA)).find(e=>e.kind==="labour").amount_pence,"1875");
assert.equal((await detail(branchA,30)).length,0);
assert.deepEqual(await detail(branchSecond),[]);
await review(branchA);await review(branchSecond);
let [a,other]=await summary();
assert.equal(a.net_pence,"173125");assert.equal(a.margin_bps,"8656");assert.ok(a.reviewed_at);
assert.equal(other.net_pence,"0");assert.equal(other.margin_bps,null);assert.ok(other.reviewed_at);
await entry(branchA,ids[0],date,"revenue","Office cleaning",200000);
assert.ok((await summary())[0].reviewed_at,'idempotent request does not reopen review');
await entry(branchA,ids[3],date,"expense","Other actuals",3000);
assert.equal((await summary())[0].net_pence,null,'new actuals reopen review');
await review(branchA);
assert.equal(await scalar('select public.cleanma_branch_financial_void($1,$2)',[branchA,ids[3]]),true);
assert.equal(await scalar('select public.cleanma_branch_financial_void($1,$2)',[branchA,ids[3]]),false);
assert.equal((await summary())[0].entry_count,3);
assert.equal((await summary())[0].reviewed_at,null);
await review(branchA);await plan(branchA,null,null,null);
assert.ok((await summary())[0].reviewed_at,'planning changes do not change reviewed actuals');
await review(branchA,false);
assert.equal((await summary())[0].net_pence,null);
await role('authenticated',ownerB);
assert.deepEqual((await summary()).map(x=>x.branch_name),["Beta"]);
await assert.rejects(()=>detail(branchA),/Financial branch access denied/);
await assert.rejects(()=>review(branchA),/Financial branch access denied/);
await assert.rejects(()=>entry(branchA,ids[0],date,"revenue","Other company",2000),/Financial branch access denied/);
await assert.rejects(()=>scalar('select public.cleanma_branch_financial_void($1,$2)',[branchA,ids[0]]),/Financial branch access denied/);
await db.exec('reset role');
assert.equal(await scalar('select count(*)::int from private.cleanma_branch_finance_entries where voided_at is not null'),1);
await db.query('update private.owners set eligible=false where user_id=$1',[ownerA]);
await role('authenticated',ownerA);await assert.rejects(summary,/Owner|owner/);
await db.close();
console.log('PASS: scoped GBP actuals, reviewed zero vs missing, targets, labour, pence, replay, recalculation, removals, and tenant/role isolation.');
