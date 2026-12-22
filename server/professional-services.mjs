import {env,origin,platform,request,stripe} from './payments.mjs';

const catalog=Object.freeze({
 'custom-reporting':'CUSTOM_REPORTING',
 'new-website':'NEW_WEBSITE',
 'website-modernisation':'WEBSITE_MODERNISATION',
});
const uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const stripeId=(id,prefix)=>typeof id==='string'&&id.startsWith(prefix)&&/^[A-Za-z0-9_]+$/.test(id);
const enabled=()=>process.env.CLEANMA_SERVICES_CHECKOUT_ENABLED==='true';
const returnPath=origin+'/admin/standalone-products?extra=branded-client-portal';
export const serviceEvents=new Set(['checkout.session.completed','checkout.session.async_payment_succeeded',
 'checkout.session.async_payment_failed','checkout.session.expired']);

function config(service){
 if(!Object.hasOwn(catalog,service))return null;
 const suffix=catalog[service];
 const mode=process.env.CLEANMA_SERVICES_STRIPE_MODE;
 const price=process.env['CLEANMA_SERVICES_'+suffix+'_PRICE_ID'];
 const amount=Number(process.env['CLEANMA_SERVICES_'+suffix+'_AMOUNT_PENCE']);
 if(!enabled()||!['test','live'].includes(mode)||!stripeId(price,'price_')||!Number.isSafeInteger(amount)||
   amount<1||amount>99999999)return null;
 return {price,amount,mode};
}

function db(action,args){
 const key=env('SUPABASE_SERVICE_ROLE_KEY');
 return request(env('SUPABASE_URL')+'/rest/v1/rpc/cleanma_service_'+action,{
  method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(args)
 },['SERVICE_BRIEF_CONFLICT','SERVICE_OWNER_REQUIRED']);
}

function cleanWebsite(input){
 if(typeof input!=='string'||input.length>254)throw new Error('INVALID_SERVICE_BRIEF');
 let parsed;
 try{parsed=new URL(input);}catch{}
 if(!parsed||!['http:','https:'].includes(parsed.protocol)||!parsed.hostname.includes('.')||parsed.username||
   parsed.password||parsed.search||parsed.hash)throw new Error('INVALID_SERVICE_BRIEF');
 return parsed.href;
}

export function validateServiceBrief(input){
 if(!input||typeof input.service!=='string'||!Object.hasOwn(catalog,input.service)||
    typeof input.brief!=='string'||!Number.isSafeInteger(input.amount)||!uuid.test(input.requestId||'')||
    Object.keys(input).some(k=>!['action','service','brief','website','amount','requestId'].includes(k)))throw new Error('INVALID_SERVICE_BRIEF');
 const brief=input.brief.trim();
 if(brief.length<20||brief.length>1150||/[\u0000-\u0008\u000b-\u000c\u000e-\u001f\u007f]/.test(brief))throw new Error('INVALID_SERVICE_BRIEF');
 const website=input.service==='website-modernisation'?cleanWebsite(input.website?.trim?.()):null;
 if(input.service!=='website-modernisation'&&input.website!=null)throw new Error('INVALID_SERVICE_BRIEF');
 return {service:input.service,brief,website,amount:input.amount,requestId:input.requestId};
}

function validateSameOrder(session,order){
 if(!stripeId(session?.id,'cs_'+order.mode+'_')||session.livemode!==(order.mode==='live')||
    session.client_reference_id!==order.id||session.metadata?.cleanma_service_order!==order.id||
    session.mode!=='payment'||session.currency!=='gbp'||session.amount_total!==order.amount)
    throw new Error('SERVICE_SESSION_MISMATCH');
}

function checkoutUrl(session){
 let url;
 try{url=new URL(session.url);}catch{}
 if(url?.origin!=='https://checkout.stripe.com'||url.username||url.password||
    !['/c/pay/'+session.id,'/g/pay/'+session.id].includes(url.pathname))throw new Error('INVALID_PROVIDER_URL');
 return url.href;
}

export async function initiateServiceCheckout(ctx,input,dependencies={stripe,platform,db}){
 if(!ctx.user.email_confirmed_at||!ctx.user.email)throw new Error('SERVICE_OWNER_REQUIRED');
 const brief=validateServiceBrief(input);
 const item=config(brief.service);
 if(!item)throw new Error('SERVICE_CHECKOUT_UNAVAILABLE');
 if(item.amount!==brief.amount)throw new Error('SERVICE_PRICE_CHANGED');
 await dependencies.platform();
 const price=await dependencies.stripe('prices/'+item.price+'?expand%5B%5D=product');
 if(price?.id!==item.price||price.livemode!==(item.mode==='live')||!price.active||!price.product?.active||
    price.type!=='one_time'||price.recurring||price.currency!=='gbp'||price.unit_amount!==item.amount)
   throw new Error('SERVICE_CHECKOUT_UNAVAILABLE');
 // The ledger, not the browser or Stripe metadata, stores the private project brief.
 const order=await dependencies.db('reserve',{order_id:brief.requestId,target_company:ctx.company,actor:ctx.user.id,
   service_slug:brief.service,description:brief.brief,current_website:brief.website,
   price_id:item.price,amount_pence:item.amount,stripe_mode:item.mode});
 if(order?.state!=='pending')return {blocked:order?.state??'unavailable'};
 if(!uuid.test(order.id||''))throw new Error('SERVICE_SESSION_MISMATCH');
 let session;
 if(order.session){
   if(!stripeId(order.session,'cs_'+item.mode+'_'))throw new Error('SERVICE_SESSION_MISMATCH');
   session=await dependencies.stripe('checkout/sessions/'+order.session);
 }else{
   const created=Date.parse(order.createdAt);
   if(!Number.isFinite(created)||Date.now()-created>23*3600*1000)return {blocked:'review-required'};
   session=await dependencies.stripe('checkout/sessions',{
     mode:'payment',locale:'en',customer_email:ctx.user.email,client_reference_id:order.id,
     'line_items[0][price]':item.price,'line_items[0][quantity]':'1',
     'adaptive_pricing[enabled]':'false',
     'metadata[cleanma_service_order]':order.id,
     success_url:returnPath+'&service_checkout=returned#professional-services',
     cancel_url:returnPath+'#professional-services'
   },undefined,'cleanma-service-'+order.id);
 }
 validateSameOrder(session,{id:order.id,mode:item.mode,amount:item.amount});
 if(!await dependencies.db('bind',{order_id:order.id,session_id:session.id,price_id:item.price,stripe_mode:item.mode}))
    throw new Error('SERVICE_SESSION_MISMATCH');
 if(session.status==='expired'){
    await dependencies.db('update',{order_id:order.id,session_id:session.id,stripe_mode:item.mode,next_state:'expired'});
    return {blocked:'expired'};
 }
 if(session.status!=='open'||session.payment_status!=='unpaid')return {blocked:'checkout-processing'};
 return {url:checkoutUrl(session)};
}

export function professionalServicePrices(){
 return {prices:Object.fromEntries(Object.keys(catalog).flatMap(key=>{
  const item=config(key);return item?[[key,item.amount]]:[];
 }))};
}

export async function reconcileProfessionalService(event,dependencies={stripe,db}){
 const input=event?.data?.object, id=input?.metadata?.cleanma_service_order;
 if(!uuid.test(id||'')||event?.account||!serviceEvents.has(event?.type))return;
 const mode=event.livemode===true?'live':event.livemode===false?'test':null;
 if(!mode||!stripeId(input.id,'cs_'+mode+'_'))throw new Error('SERVICE_SESSION_MISMATCH');
 const order=await dependencies.db('get',{order_id:id,stripe_mode:mode});
 if(!order?.session||order.session!==input.id)throw new Error('SERVICE_SESSION_NOT_BOUND');
 const session=await dependencies.stripe('checkout/sessions/'+input.id+'?expand%5B%5D=line_items');
 validateSameOrder(session,{id,mode,amount:order.amount});
 const items=session.line_items;
 if(items?.has_more||items?.data?.length!==1||items.data[0]?.quantity!==1||
    items.data[0]?.price?.id!==order.price)throw new Error('SERVICE_PRICE_MISMATCH');
 const state=session.status==='complete'&&session.payment_status==='paid'?'paid':
   session.status==='expired'?'expired':
   event.type==='checkout.session.async_payment_failed'&&session.status==='complete'&&session.payment_status==='unpaid'?'failed':null;
 if(state&&!await dependencies.db('update',{order_id:id,session_id:input.id,stripe_mode:mode,next_state:state}))
   throw new Error('SERVICE_STATUS_NOT_SAVED');
}
