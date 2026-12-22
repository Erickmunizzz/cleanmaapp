import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handlePortalInvoicePayment,settlePortalInvoiceEvent} from '../server/portal-invoice-payments.mjs';
const id='1ba80cd5-0000-4000-8000-000000000001',token='1ba80cd5-0000-4000-8000-000000000002';
const account='acct_Fixture',company='tenant-a',session='cs_test_Fixture';
const payload={action:'portal_invoice_begin_payment',invoice_number:'INV-2026-1',token};
const order={id,company,account,session:null,mode:'test',amount:12500,state:'open',createdAt:new Date().toISOString()};
const info={id:session,client_reference_id:id,metadata:{cleanma_portal_invoice_order:id},status:'open',
  payment_status:'unpaid',livemode:false,currency:'gbp',mode:'payment',amount_total:12500,
  url:'https://checkout.stripe.com/c/pay/'+session};
const fixture=({merchant={},result=info,snapshot={...order,session},available=true}={})=>{
 const calls=[];
 return {calls,platform:async()=>({id:'acct_Platform'}),stripe:async(path,data,acct,key)=>{
   calls.push({path,data,acct,key});if(path.startsWith('accounts/'))return {
     id:account,type:'standard',country:'GB',charges_enabled:true,details_submitted:true,capabilities:{card_payments:'active'},...merchant};
   return result;
 },store:async(action,data)=>{
   calls.push({action,data});
   if(action==='availability')return {enabled:available};
   if(action==='preview')return available?{account,company}:null;
   if(action==='reserve')return order;
   if(action==='snapshot')return snapshot;
   return true;
 }};
};
function enable(){
 process.env.CLEANMA_PORTAL_INVOICE_PAYMENTS_ENABLED='true';process.env.CLEANMA_PORTAL_INVOICE_STRIPE_MODE='test';
 process.env.CLEANMA_PORTAL_CONNECT_WEBHOOK_SECRET='fixture';process.env.CLEANMA_STANDALONE_WEBHOOK_SECRET='separate_fixture';process.env.STRIPE_SECRET_KEY='sk_test_fixture';
}
test('disabled, forged amount, unavailable invoice and unready merchant do not create a Checkout',async()=>{
 delete process.env.CLEANMA_PORTAL_INVOICE_PAYMENTS_ENABLED;
 let f=fixture();
 assert.deepEqual(await handlePortalInvoicePayment(payload,f),{blocked:'unavailable'});
 assert.deepEqual(f.calls,[]);
 enable();
 process.env.CLEANMA_STANDALONE_WEBHOOK_SECRET='fixture';
 assert.deepEqual(await handlePortalInvoicePayment(payload,f),{blocked:'unavailable'});
 assert.deepEqual(f.calls,[]);
 enable();
 await assert.rejects(handlePortalInvoicePayment({...payload,amount:1},f),/INVALID_PORTAL_INVOICE/);
 f=fixture({available:false});
 assert.deepEqual(await handlePortalInvoicePayment(payload,f),{blocked:'unavailable'});
 assert.equal(f.calls.length,1);
 f=fixture({merchant:{charges_enabled:false}});
 assert.deepEqual(await handlePortalInvoicePayment(payload,f),{blocked:'unavailable'});
 assert.ok(!f.calls.some(c=>c.action==='reserve'));
});
test('sends one connected-account payment for the stored GBP amount without fee, token or SaaS state',async()=>{
 enable();
 const f=fixture();
 assert.deepEqual(await handlePortalInvoicePayment(payload,f),{url:info.url});
 const created=f.calls.find(c=>c.path==='checkout/sessions');
 assert.equal(created.acct,account);
 assert.equal(created.key,'cleanma-portal-invoice-'+id);
 assert.equal(created.data['line_items[0][price_data][unit_amount]'],'12500');
 assert.equal(created.data.mode,'payment');
 assert.ok(!JSON.stringify(created).includes(token));
 assert.equal(Object.keys(created.data).some(k=>k.includes('application_fee')),false);
 assert.ok(f.calls.some(c=>c.action==='bind'));
});
test('only canonical captured GBP payment settles, not browser redirects or an unpaid Checkout',async()=>{
 enable();
 const event={account,type:'checkout.session.completed',livemode:false,data:{object:{id:session,metadata:info.metadata}}};
 let f=fixture({result:{...info,status:'complete'}});
 await settlePortalInvoiceEvent(event,f);
 assert.ok(!f.calls.some(c=>c.action==='settle'));
 f=fixture({result:{...info,status:'complete',payment_status:'paid',payment_intent:{
   id:'pi_testFixture',status:'succeeded',currency:'gbp',amount_received:12500,livemode:false}}});
 await settlePortalInvoiceEvent(event,f);
 assert.equal(f.calls.at(-1).data.state,'paid');
 assert.equal(f.calls.find(c=>c.path).acct,account);
 await assert.rejects(settlePortalInvoiceEvent({...event,account:'acct_Other'},f),/NOT_BOUND/);
 f=fixture({result:{...info,status:'complete',payment_status:'paid',payment_intent:{amount_received:1}}});
 await assert.rejects(settlePortalInvoiceEvent(event,f),/NOT_SETTLED/);
});

test('canonical and app portal origins may check unpublished payment availability; owner actions stay canonical',async()=>{
 const {default:handler}=await import("../api/standalone-billing.js");
 delete process.env.CLEANMA_PORTAL_INVOICE_PAYMENTS_ENABLED;
 async function send(origin, input){
   const result={statusCode:0,data:null,setHeader(){},end(value){this.data=JSON.parse(value);}};
   await handler({method:"POST",headers:{origin},body:input},result);
   return [result.statusCode,result.data];
 }
 const request={action:"portal_invoice_payment_availability",token};
 assert.deepEqual(await send("https://app.cleanmaapp.com",request),[200,{enabled:false}]);
 assert.deepEqual(await send("https://cleanmaapp.com",request),[200,{enabled:false}]);
 assert.equal((await send("https://cleanmaapp.com.example.invalid",request))[0],403);
 assert.equal((await send("https://app.cleanmaapp.com",{action:"professional_service_prices"}))[0],403);
});
