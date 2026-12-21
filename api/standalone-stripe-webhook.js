import {env,json,verifySignature} from '../server/payments.mjs';
import {reconcileStandaloneEvent} from '../server/standalone-billing.mjs';
export const config={api:{bodyParser:false}};
const supported=new Set(['checkout.session.completed','checkout.session.expired','checkout.session.async_payment_succeeded',
 'customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','customer.subscription.paused',
 'customer.subscription.resumed','invoice.paid','invoice.payment_failed']);
export default async function handler(req,res){
 if(req.method!=='POST')return json(res,405,{});
 try{
  const chunks=[];let bytes=0;
  for await(const chunk of req){const b=Buffer.from(chunk);bytes+=b.length;if(bytes>1048576)return json(res,413,{});chunks.push(b);}
  const raw=Buffer.concat(chunks,bytes);
  if(!verifySignature(raw,req.headers['stripe-signature'],env('CLEANMA_STANDALONE_WEBHOOK_SECRET')))
   return json(res,400,{error:'Invalid signature'});
  let event;try{event=JSON.parse(raw);}catch{return json(res,400,{error:'Invalid event'});}
  if(supported.has(event?.type))await reconcileStandaloneEvent(event);
  return json(res,200,{received:true});
 }catch{return json(res,503,{error:'Reconciliation unavailable'});}
}
