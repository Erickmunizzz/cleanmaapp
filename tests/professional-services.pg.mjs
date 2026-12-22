import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const pglite=process.env.PGLITE_MODULE;
const sql=readFileSync(new URL('../supabase/migrations/20261221213000_cleanma_professional_service_orders.sql',import.meta.url),'utf8');
test('service order migration restricts briefs, binds one checkout, and protects paid state',{skip:!pglite},async()=>{
 const {PGlite}=await import(pglite);
 const db=new PGlite();
 try{
  await db.exec("create schema private; create role anon; create role authenticated; create role service_role;"+
   "create table public.profiles (id uuid primary key, company_id uuid, role text, is_active boolean);");
  await db.exec(sql);
  const company='12345678-1234-1234-1234-1234567890aa',owner='12345678-1234-1234-1234-1234567890bb',
   other='12345678-1234-1234-1234-1234567890cc',order='12345678-1234-1234-1234-1234567890dd',
   second='12345678-1234-1234-1234-1234567890ee',session='cs_test_Fixture';
  await db.query("insert into public.profiles values($1,$2,'owner',true)",[owner,company]);
  const base=[order,company,owner,'website-modernisation','Keep the logo; rebuild our gallery.','https://site.test/','price_X',15000,'test'];
  const reserve=(args)=>db.query('select public.cleanma_service_reserve($1,$2,$3,$4,$5,$6,$7,$8,$9) as data',args).then(r=>r.rows[0].data);
  const bind=(args)=>db.query('select public.cleanma_service_bind($1,$2,$3,$4) as data',args).then(r=>r.rows[0].data);
  const update=(status)=>db.query('select public.cleanma_service_update($1,$2,$3,$4) as data',[order,session,'test',status]).then(r=>r.rows[0].data);
  await assert.rejects(reserve([order,company,other,...base.slice(3)]),/SERVICE_OWNER_REQUIRED/);
  await assert.rejects(reserve([...base.slice(0,4),'short',...base.slice(5)]),/check constraint/);
  assert.equal((await reserve(base)).state,'pending');
  assert.equal((await reserve([second,...base.slice(1)])).id,order);
  await assert.rejects(reserve([second,...base.slice(1,4),'A different brief needs a new checkout.',...base.slice(5)]),/SERVICE_BRIEF_CONFLICT/);
  assert.equal(await bind([order,'cs_live_Fixture','price_X','test']).catch(()=>false),false);
  assert.equal(await bind([order,session,'price_X','test']),true);
  assert.equal(await bind([order,'cs_test_Other','price_X','test']),false);
  assert.equal(await update('paid'),true);
  assert.equal(await update('expired'),true);
  assert.equal((await reserve(base)).state,'paid');
  assert.equal((await reserve([second,...base.slice(1)])).id,second);
  await db.exec('set role authenticated');
  await assert.rejects(reserve(base),/permission denied/);
  await assert.rejects(db.query('select brief from private.cleanma_service_orders'),/permission denied/);
 }finally{await db.close();}
});
