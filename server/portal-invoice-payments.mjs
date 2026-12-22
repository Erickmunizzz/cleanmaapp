import {env,origin,platform,request,stripe} from './payments.mjs';

const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const ids=(value,prefix)=>typeof value==='string'&&value.startsWith(prefix)&&/^[A-Za-z0-9_]+$/.test(value);
export const portalInvoiceEvents=new Set(['checkout.session.completed','checkout.session.expired',
  'checkout.session.async_payment_succeeded','checkout.session.async_payment_failed']);
export const portalInvoiceActions=new Set(['portal_invoice_payment_availability','portal_invoice_begin_payment']);
const mode=()=>process.env.CLEANMA_PORTAL_INVOICE_STRIPE_MODE;
function checkoutEnabled(){
 const connect=process.env.CLEANMA_PORTAL_CONNECT_WEBHOOK_SECRET?.trim();
 const standalone=process.env.CLEANMA_STANDALONE_WEBHOOK_SECRET?.trim();
 return process.env.CLEANMA_PORTAL_INVOICE_PAYMENTS_ENABLED==='true'&&['test','live'].includes(mode())&&
   new RegExp('^(sk|rk)_'+mode()+'_').test(process.env.STRIPE_SECRET_KEY||'')&&Boolean(connect&&standalone&&connect!==standalone);
}
async function store(action,payload){
 const key=env('SUPABASE_SERVICE_ROLE_KEY');
 return request(env('SUPABASE_URL')+'/rest/v1/rpc/cleanma_portal_invoice_payment_store',{
   method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
   body:JSON.stringify({action,payload}),
 });
}
function validateCanonical(session,order){
 if(!ids(session?.id,'cs_'+order.mode+'_')||session.mode!=='payment'||session.livemode!==(order.mode==='live')||
    session.currency!=='gbp'||session.amount_total!==order.amount||session.client_reference_id!==order.id||
    session.metadata?.cleanma_portal_invoice_order!==order.id||(order.session&&session.id!==order.session))
   throw new Error('PORTAL_INVOICE_SESSION_MISMATCH');
}
export function isPortalInvoiceEvent(event){
 return Boolean(event?.account&&portalInvoiceEvents.has(event?.type)&&event?.data?.object?.metadata?.cleanma_portal_invoice_order);
}
export async function handlePortalInvoicePayment(input, deps={stripe,platform,store}){
 if(!input||!portalInvoiceActions.has(input.action)||!uuid.test(input.token||'')||
   Object.keys(input).some(k=>!['action','token','invoice_number'].includes(k)))
    throw new Error('INVALID_PORTAL_INVOICE');
 if(input.action==='portal_invoice_payment_availability'){
   if('invoice_number' in input)throw new Error('INVALID_PORTAL_INVOICE');
   return {enabled:checkoutEnabled()&&Boolean((await deps.store('availability',{token:input.token}))?.enabled)};
 }
 if(typeof input.invoice_number!=='string'||input.invoice_number.length<1||input.invoice_number.length>80||
    !input.invoice_number.trim()||/[\u0000-\u001f\u007f]/.test(input.invoice_number))
   throw new Error('INVALID_PORTAL_INVOICE');
 if(!checkoutEnabled())return {blocked:'unavailable'};
 const scope={token:input.token,invoice_number:input.invoice_number,mode:mode()};
 const preview=await deps.store('preview',scope);
 if(!ids(preview?.account,'acct_'))return {blocked:'unavailable'};
 const platformAccount=await deps.platform();
 if(preview.account===platformAccount.id)return {blocked:'unavailable'};
 const merchant=await deps.stripe('accounts/'+preview.account);
 if(merchant?.id!==preview.account||!['standard','express'].includes(merchant.type)||merchant.country!=='GB'||
    merchant.charges_enabled!==true||merchant.details_submitted!==true||merchant.capabilities?.card_payments!=='active'||
    (merchant.type==='express'&&(merchant.metadata?.app!=='cleanma'||merchant.metadata?.company_id!==preview.company)))
   return {blocked:'unavailable'};
 const order=await deps.store('reserve',{...scope,account:preview.account});
 if(!uuid.test(order?.id||'')||order.account!==preview.account||order.company!==preview.company||
    order.mode!==mode()||order.state!=='open'||!Number.isSafeInteger(order.amount)||order.amount<100||order.amount>99999999)
   return {blocked:'unavailable'};
 const context={order_id:order.id,account:order.account,mode:order.mode};
 let session;
 if(order.session){
   if(!ids(order.session,'cs_'+order.mode+'_'))throw new Error('PORTAL_INVOICE_SESSION_MISMATCH');
   session=await deps.stripe('checkout/sessions/'+order.session,undefined,order.account);
 }else{
   const created=Date.parse(order.createdAt);
   if(!Number.isFinite(created)||Date.now()-created>12*60_000)return {blocked:'review-required'};
   session=await deps.stripe('checkout/sessions',{
    mode:'payment',locale:'en','adaptive_pricing[enabled]':'false',client_reference_id:order.id,
    'line_items[0][price_data][currency]':'gbp','line_items[0][price_data][unit_amount]':String(order.amount),
    'line_items[0][price_data][product_data][name]':'Invoice '+input.invoice_number,'line_items[0][quantity]':'1',
    'metadata[cleanma_portal_invoice_order]':order.id,expires_at:String(Math.floor(created/1000)+45*60),
    success_url:origin+'/client-payment-result?status=returned',cancel_url:origin+'/client-payment-result?status=cancelled',
   },order.account,'cleanma-portal-invoice-'+order.id);
 }
 validateCanonical(session,order);
 if(!await deps.store('bind',{...context,session_id:session.id}))throw new Error('PORTAL_INVOICE_BIND_FAILED');
 if(session.status==='expired'){
   await deps.store('settle',{...context,session_id:session.id,state:'expired'});return {blocked:'expired'};
 }
 if(session.status!=='open'||session.payment_status!=='unpaid')return {blocked:'processing'};
 const url=new URL(session.url);
 if(url.origin!=='https://checkout.stripe.com'||url.username||url.password||
    !['/c/pay/'+session.id,'/g/pay/'+session.id].includes(url.pathname))throw new Error('BAD_CHECKOUT_URL');
 return {url:url.href};
}

export async function settlePortalInvoiceEvent(event,deps={stripe,store}){
 if(!isPortalInvoiceEvent(event))return;
 const object=event.data.object, orderId=object.metadata.cleanma_portal_invoice_order;
 const eventMode=event.livemode===true?'live':event.livemode===false?'test':null;
 if(!eventMode||eventMode!==mode()||!ids(event.account,'acct_')||!uuid.test(orderId)||!ids(object.id,'cs_'+eventMode+'_'))
   throw new Error('INVALID_PORTAL_INVOICE_EVENT');
 const scope={order_id:orderId,account:event.account,mode:eventMode,session_id:object.id};
 const order=await deps.store('snapshot',scope);
 if(!order||order.session!==object.id||order.account!==event.account||order.mode!==eventMode||order.id!==orderId)
   throw new Error('PORTAL_INVOICE_NOT_BOUND');
 const session=await deps.stripe('checkout/sessions/'+object.id+'?expand%5B%5D=payment_intent',undefined,event.account);
 validateCanonical(session,order);
 const intent=session.payment_intent;
 const state=session.status==='expired'?'expired':
   (session.status==='complete'&&session.payment_status==='paid'&&ids(intent?.id,'pi_')&&intent.status==='succeeded'&&
     intent.currency==='gbp'&&intent.amount_received===order.amount&&intent.livemode===event.livemode)?'paid':
   (event.type==='checkout.session.async_payment_failed'&&session.status==='complete'&&session.payment_status==='unpaid'&&
      ['requires_payment_method','canceled'].includes(intent?.status))?'failed':null;
 if(session.payment_status==='paid'&&state!=='paid')throw new Error('PORTAL_INVOICE_AMOUNT_NOT_SETTLED');
 if(state&&!await deps.store('settle',{...scope,state}))throw new Error('PORTAL_INVOICE_SETTLEMENT_FAILED');
}
