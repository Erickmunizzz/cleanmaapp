import {env,origin,platform,request,stripe} from './payments.mjs';
export const products = Object.freeze({
 branded_client_portal: Object.freeze({slug:'branded-client-portal',amount:2900,env:'CLEANMA_STANDALONE_PORTAL_PRICE_ID'}),
 advanced_multibranch: Object.freeze({slug:'advanced-multi-branch',amount:3900,env:'CLEANMA_STANDALONE_BRANCH_PRICE_ID'}),
});
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isId=(s,p)=>typeof s==='string' && /^[A-Za-z0-9_]+$/.test(s) && s.startsWith(p);
const ref=(s,p)=>isId(typeof s==='string'?s:s?.id,p)?(typeof s==='string'?s:s.id):null;
const enabled=()=>process.env.CLEANMA_STANDALONE_CHECKOUT_ENABLED==='true';
function mode(){
 const selected=env('CLEANMA_STANDALONE_STRIPE_MODE');
 if(!['test','live'].includes(selected))throw new Error('CONFIGURATION_REQUIRED');
 return selected;
}
function configuredPrice(sku){
 const id=env(products[sku].env);
 if(!isId(id,'price_'))throw new Error('CONFIGURATION_REQUIRED');
 return id;
}
function rpc(name,args){
 const key=env('SUPABASE_SERVICE_ROLE_KEY');
 return request(env('SUPABASE_URL')+'/rest/v1/rpc/cleanma_standalone_'+name,{method:'POST',
  headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(args)});
}
function destination(url, host, session){
 let u;try{u=new URL(url);}catch{}
 if(!u||u.origin!=='https://'+host||u.username||u.password||
   (session&&!['/c/pay/'+session,'/g/pay/'+session].includes(u.pathname))) throw new Error('INVALID_PROVIDER_URL');
 return u.href;
}
export function checkoutPayload({orderId,email,sku,price,quantity}){
 const p=products[sku];
 if(!Object.hasOwn(products,sku)||!uuid.test(orderId)||!isId(price,'price_')||typeof email!=='string'||
  !email.includes('@')||!Number.isInteger(quantity)||quantity<1||quantity>50||
  (sku==='branded_client_portal'&&quantity!==1))throw new Error('INVALID_STANDALONE_REQUEST');
 const base=origin+'/admin/standalone-products?extra='+p.slug;
 return {
  mode:'subscription',locale:'en',currency:'gbp',customer_email:email,client_reference_id:orderId,
  'payment_method_types[0]':'card',
  'automatic_tax[enabled]':'false','adaptive_pricing[enabled]':'false',
  'line_items[0][price]':price,'line_items[0][quantity]':String(quantity),
  'metadata[cleanma_standalone_order]':orderId,
  'subscription_data[metadata][cleanma_standalone_order]':orderId,
  success_url:base+'&checkout=returned',cancel_url:base,
 };
}
function validatePrice(price, sku, id, live){
 const expected=products[sku];
 if(price?.id!==id||price.livemode!==live||price.currency!=='gbp'||price.unit_amount!==expected.amount||
  price.tax_behavior!=='inclusive'||price.recurring?.interval!=='month'||price.recurring?.interval_count!==1)throw new Error('INVALID_STANDALONE_PRICE');
}
export async function beginStandalonePayment(ctx,input){
 const sku=input?.product,quantity=input?.quantity;
 if(!Object.hasOwn(products,sku)||(input?.action!==undefined&&input.action!=='manage')||!Number.isInteger(quantity)||quantity<1||quantity>50||
  (sku==='branded_client_portal'&&quantity!==1)||Object.keys(input).some(k=>!['product','quantity','action'].includes(k)))
  throw new Error('INVALID_STANDALONE_REQUEST');
 const stripeMode=mode(),live=stripeMode==='live';
 await platform();
 if(input.action==='manage'){
  const customer=await rpc('management_customer',{target_company:ctx.company,actor:ctx.user.id,sku,stripe_mode:stripeMode});
  if(!isId(customer,'cus_'))return {blocked:'no-subscription'};
  return standalonePortal(customer,sku);
 }
 if(!enabled())throw new Error('STANDALONE_CHECKOUT_DISABLED');
 const price=configuredPrice(sku);
 const canonical=await stripe('prices/'+price+'?expand%5B%5D=product');
 validatePrice(canonical,sku,price,live);
 if(!canonical.active||!canonical.product?.active)throw new Error('STANDALONE_CHECKOUT_DISABLED');
 const params={target_company:ctx.company,actor:ctx.user.id,sku,qty:quantity,configured_price:price,stripe_mode:stripeMode};
 for(let i=0;i<2;i++){
  const order=await rpc('reserve_checkout',params);
  if(['active','past_due'].includes(order?.state)&&isId(order.customer,'cus_')){
   return standalonePortal(order.customer,sku);
  }
  if(order?.state!=='pending'||!uuid.test(order?.id||''))return {blocked:order?.state??'retry'};
  let session;
  if(order.session){
   if(!isId(order.session,'cs_'+stripeMode+'_'))throw new Error('CHECKOUT_MISMATCH');
   session=await stripe('checkout/sessions/'+order.session);
  } else {
   const time=Date.parse(order.createdAt);
   // Do not blindly create another checkout after Stripe can forget the idempotency key.
   if(!Number.isFinite(time)||Date.now()-time>23*3600*1000)return {blocked:'reconciliation-required'};
   session=await stripe('checkout/sessions',checkoutPayload({orderId:order.id,email:ctx.user.email,sku,price,quantity}),
      undefined,'cleanma-standalone-'+order.id);
  }
  if(!isId(session?.id,'cs_'+stripeMode+'_')||session.livemode!==live||session.mode!=='subscription'||
   session.client_reference_id!==order.id||session.metadata?.cleanma_standalone_order!==order.id)
    throw new Error('CHECKOUT_MISMATCH');
  if(!order.session&&!(await rpc('bind_checkout',{order_id:order.id,stripe_mode:stripeMode,session_id:session.id})))
    throw new Error('CHECKOUT_BIND_FAILED');
  if(session.status==='expired'){
   await rpc('expire_order',{order_id:order.id,stripe_mode:stripeMode,session_id:session.id});continue;
  }
  if(session.status!=='open')return {blocked:'checkout-in-progress'};
  return {url:destination(session.url,'checkout.stripe.com',session.id)};
 }
 return {blocked:'retry'};
}
async function standalonePortal(customer,sku){
 const portal=await stripe('billing_portal/sessions',{customer,
  return_url:origin+'/admin/standalone-products?extra='+products[sku].slug,
  configuration:env('CLEANMA_STANDALONE_BILLING_PORTAL_CONFIG')});
 return {url:destination(portal?.url,'billing.stripe.com')};
}
function statusFrom(sub,invoice,period,now){
 if(['canceled','incomplete_expired'].includes(sub.status))return 'closed';
 if(['past_due','unpaid','paused'].includes(sub.status))return 'past_due';
 if(sub.status==='active'&&invoice?.status==='paid'&&invoice?.currency==='gbp'&&
  ref(invoice.customer,'cus_')===ref(sub.customer,'cus_')&&
  (ref(invoice.parent?.subscription_details?.subscription,'sub_')||ref(invoice.subscription,'sub_'))===sub.id&&
  Number.isSafeInteger(period)&&period*1000>now)return 'active';
 return null;
}
export async function reconcileStandaloneEvent(event){
 if(event?.account)return;
 const stripeMode=mode(),live=stripeMode==='live';
 if(event?.livemode!==live)return;
 const object=event?.data?.object, type=event?.type;
 // Do not refetch existing Starter or Connect payments when the signed payload
 // already identifies this event as belonging to a different billing flow.
 const signedMetadata=type?.startsWith('invoice.')?object?.parent?.subscription_details?.metadata:object?.metadata;
 if(signedMetadata && !uuid.test(signedMetadata.cleanma_standalone_order||''))return;
 if(type==='checkout.session.expired'){
  const id=object?.metadata?.cleanma_standalone_order;
  if(!uuid.test(id||'')||!isId(object.id,'cs_'+stripeMode+'_'))return;
  const session=await stripe('checkout/sessions/'+object.id);
  if(session.status==='expired'&&session.client_reference_id===id&&session.livemode===live)
   await rpc('expire_order',{order_id:id,stripe_mode:stripeMode,session_id:session.id});
  return;
 }
 const subId=type?.startsWith('customer.subscription.')?ref(object,'sub_'):
  type?.startsWith('invoice.')?(ref(object?.parent?.subscription_details?.subscription,'sub_')||ref(object?.subscription,'sub_')):
  type?.startsWith('checkout.session.')?ref(object?.subscription,'sub_'):null;
 if(!subId)return;
 const observedAt=new Date().toISOString(), now=Date.parse(observedAt);
 const sub=await stripe('subscriptions/'+subId+'?expand%5B%5D=latest_invoice');
 const orderId=sub?.metadata?.cleanma_standalone_order;
 if(!uuid.test(orderId||''))return;
 const order=await rpc('checkout_record',{order_id:orderId,stripe_mode:stripeMode});
 const customer=ref(sub.customer,'cus_');
 if(!order||!isId(order.session,'cs_'+stripeMode+'_')||order.mode!==stripeMode||
  sub.id!==subId||sub.livemode!==live||!customer||
  (order.subscription&&order.subscription!==subId)||(order.customer&&order.customer!==customer))
   throw new Error('CHECKOUT_MISMATCH');
 const session=await stripe('checkout/sessions/'+order.session);
 if(session?.id!==order.session||session.livemode!==live||session.status!=='complete'||
   ref(session.subscription,'sub_')!==subId||ref(session.customer,'cus_')!==customer||
   session.client_reference_id!==orderId||session.metadata?.cleanma_standalone_order!==orderId)
   throw new Error('CHECKOUT_MISMATCH');
 const item=sub.items?.data?.[0];
 if(!Object.hasOwn(products,order.product)||sub.items?.data?.length!==1||sub.items?.has_more||
  item.quantity!==order.quantity||order.price!==configuredPrice(order.product))throw new Error('CHECKOUT_MISMATCH');
 validatePrice(item.price,order.product,order.price,live);
 const period=item.current_period_end??sub.current_period_end;
 const newStatus=statusFrom(sub,sub.latest_invoice,period,now);
 if(!newStatus)return;
 await rpc('record_snapshot',{order_id:orderId,stripe_mode:stripeMode,session_id:order.session,payer:customer,
  subscription:subId,sku:order.product,qty:order.quantity,price:order.price,new_status:newStatus,
  coverage_end:newStatus==='active'?new Date(period*1000).toISOString():null,snapshot_at:observedAt});
}
