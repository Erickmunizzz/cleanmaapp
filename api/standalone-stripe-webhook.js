import {json,verifySignature} from '../server/payments.mjs';
import {reconcileStandaloneEvent} from '../server/standalone-billing.mjs';
import {reconcileProfessionalService,serviceEvents} from '../server/professional-services.mjs';
import {isPortalInvoiceEvent,settlePortalInvoiceEvent} from '../server/portal-invoice-payments.mjs';
import {isPublicServiceEvent,reconcilePublicService} from '../server/public-professional-services.mjs';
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
  const signature=req.headers['stripe-signature'];
  // The invoice flow can only be reached by a distinct Connect endpoint secret.
  const standalone=process.env.CLEANMA_STANDALONE_WEBHOOK_SECRET;
  const connect=process.env.CLEANMA_PORTAL_CONNECT_WEBHOOK_SECRET;
  const verifiedStandalone=Boolean(standalone)&&verifySignature(raw,signature,standalone);
  const verifiedConnect=Boolean(connect)&&connect!==standalone&&verifySignature(raw,signature,connect);
  if(!verifiedStandalone&&!verifiedConnect)return json(res,400,{error:'Invalid signature'});
  let event;try{event=JSON.parse(raw);}catch{return json(res,400,{error:'Invalid event'});}
  if(verifiedConnect){
   if(isPortalInvoiceEvent(event))await settlePortalInvoiceEvent(event);
   return json(res,200,{received:true});
  }
  if(isPublicServiceEvent(event))await reconcilePublicService(event);
  else if(serviceEvents.has(event?.type)&&event?.data?.object?.metadata?.cleanma_service_order)
   await reconcileProfessionalService(event);
  else if(supported.has(event?.type))await reconcileStandaloneEvent(event);
  return json(res,200,{received:true});
 }catch{return json(res,503,{error:'Reconciliation unavailable'});}
}
