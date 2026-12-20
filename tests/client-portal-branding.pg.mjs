import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// Run in a disposable in-memory PostgreSQL with PGlite, never against a hosted DB.
// Install @electric-sql/pglite in an isolated directory and pass its absolute
// dist/index.js path in CLEANMA_PGLITE_MODULE if not installed in this repo.
const { PGlite } = await import(process.env.CLEANMA_PGLITE_MODULE || "@electric-sql/pglite");
const migration = await readFile(new URL("../supabase/migrations/20261220060100_client_portal_branding.sql", import.meta.url), "utf8");
const seed = `
create role anon; create role authenticated;
create schema private; grant usage on schema private to authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid$$;
create table public.companies (id uuid primary key);
create table private.test_owners (company_id uuid primary key, owner_id uuid, active boolean);
create table private.test_addons (company_id uuid, addon text, quantity integer, primary key (company_id, addon));
create function private.is_company_owner(target uuid) returns boolean language sql stable security definer as $$
 select exists (select 1 from private.test_owners o where o.company_id=target and o.owner_id=auth.uid() and o.active)
$$;
grant execute on function private.is_company_owner(uuid) to authenticated;
create function private.company_addon_quantity_unchecked(target uuid, feature text) returns integer language sql stable security definer as $$
 select coalesce((select quantity from private.test_addons where company_id=target and addon=feature),0)
$$;
revoke all on function private.company_addon_quantity_unchecked(uuid,text) from public;
create function public.company_has_addon(target_company uuid, target_addon text) returns boolean language sql stable security definer as $$
 select private.is_company_owner(target_company) and private.company_addon_quantity_unchecked(target_company,target_addon)>0
$$;
grant execute on function public.company_has_addon(uuid,text) to authenticated;
create table public.clients (company_id uuid,id uuid,name text,primary key(company_id,id));
create table public.jobs (company_id uuid,client_id uuid,id uuid,title text,scheduled_date timestamptz,status text);
create table public.client_portal_links (company_id uuid,client_id uuid,token uuid,expires_at timestamptz,revoked_at timestamptz);
`;
const pg = new PGlite();
const id = n => "00000000-0000-0000-0000-"+String(n).padStart(12,"0");
const q = n => "'"+id(n)+"'";
const both = ["#223344", "#aabbcc"];
const logo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+bXH8AAAAASUVORK5CYII=";
async function run(sql,params) { return (await pg.query(sql,params)).rows; }
async function as(user,sql){
 await pg.exec("SET ROLE "+(user?"authenticated":"anon")+"; SELECT set_config('request.jwt.claim.sub', '"+(user?id(user):"")+"', false);");
 try { return await run(sql); }
 finally { await pg.exec("RESET ROLE"); }
}
await test("entitled owners manage own brand; portal remains token- and customer-scoped", async () => {
 await pg.exec(seed);
 await pg.exec(migration);
 await pg.exec(`
 insert into public.companies values (${q(1)}),(${q(2)}),(${q(3)});
 insert into private.test_owners values (${q(1)},${q(21)},true),(${q(2)},${q(22)},true),(${q(3)},${q(23)},false);
 insert into private.test_addons values (${q(1)},'branded_client_portal',1),(${q(3)},'branded_client_portal',1);
 insert into public.clients values (${q(1)},${q(31)},'ABC Ltd'),(${q(2)},${q(31)},'DEF Ltd'),(${q(1)},${q(32)},'Other customer');
 insert into public.jobs values
  (${q(1)},${q(31)},${q(71)},'Correct tenant and customer',now(),'completed'),
  (${q(2)},${q(31)},${q(72)},'Other tenant',now(),'completed'),
  (${q(1)},${q(32)},${q(73)},'Other customer',now(),'completed');
 insert into public.client_portal_links values
 (${q(1)},${q(31)},${q(41)},now()+interval '1 day',null),
 (${q(2)},${q(31)},${q(42)},now()+interval '1 day',null),
 (${q(1)},${q(31)},${q(43)},now()-interval '1 day',null),
 (${q(1)},${q(31)},${q(44)},now()+interval '1 day',now()),
 (${q(2)},${q(32)},${q(45)},now()+interval '1 day',null);
 `);
 const read = async n => (await as(0,"select public.read_client_portal("+q(n)+") as data"))[0].data;
 assert.equal((await read(41)).branding,null);
 const set = (company, input=logo) => "insert into public.client_portal_branding values ("+q(company)+",'"+input+"','"+both[0]+"','"+both[1]+"')";
 await as(21,set(1));
 await assert.rejects(as(21,set(2)),/row-level security/);
 await assert.rejects(as(22,set(2)),/row-level security/);
 await assert.rejects(as(23,set(3)),/row-level security/);
 await assert.rejects(as(0,"select * from public.client_portal_branding"),/permission denied/);
 assert.deepEqual(await as(22,"select * from public.client_portal_branding"),[]);
 await assert.rejects(as(21,"update public.client_portal_branding set logo_data='https://example.com/remote.png'"),/check constraint/);
 await assert.rejects(as(21,"update public.client_portal_branding set primary_color='red'"),/check constraint/);
 assert.equal((await read(41)).customer,"ABC Ltd");
 assert.deepEqual((await read(41)).jobs.map(j=>j.title),["Correct tenant and customer"]);
 assert.deepEqual((await read(41)).branding,{ logo_data:logo, primary_color:both[0], accent_color:both[1] });
 assert.equal((await read(42)).branding,null);
 assert.equal(await read(43),null);
 assert.equal(await read(44),null);
 assert.equal(await read(45),null);
 await pg.exec("update private.test_addons set quantity=0");
 assert.equal((await read(41)).branding,null);
 assert.deepEqual(await as(21,"select * from public.client_portal_branding"),[]);
});
await pg.close();
