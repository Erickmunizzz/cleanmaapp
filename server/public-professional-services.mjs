import {createHmac} from 'node:crypto';
import {isIP} from 'node:net';
import {env,origin,platform,request,stripe} from './payments.mjs';

const catalog=Object.freeze({
 'custom-reporting':'CUSTOM_REPORTING',
 'new-website':'NEW_WEBSITE',
 'website-modernisation':'WEBSITE_MODERNISATION',
});
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const numeric=amount=>Number.isSafeInteger(amount)&&amount>=1&&amount<=99999999;
const stripeId=(value,prefix)=>typeof value==='string'&&value.startsWith(prefix)&&/^[A-Za-z0-9_]+$/.test(value);
const validContact=email=>typeof email==='string'&&email.length<=254&&/^[^\s@<>"\\]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i.test(email);
export const publicServiceActions=new Set(['public_service_catalog','public_service_submit']);
const checkoutEvents=new Set(['checkout.session.completed','checkout.session.expired','checkout.session.async_payment_succeeded',
 'checkout.session.async_payment_failed']);

function operatorIdentity(){
 const id=process.env.CLEANMA_PUBLIC_SERVICE_OPERATOR_ID?.trim();
 return uuid.test(id||'')?id.toLowerCase():null;
}
function canAccept(){
 return Boolean((operatorIdentity()||process.env.CLEANMA_PUBLIC_SERVICE_REVIEW_IN_SUPABASE==="true")&&
   process.env.CLEANMA_PUBLIC_SERVICE_RATE_KEY?.length>=32);
}
function configured(service){
 if(!canAccept()||process.env.CLEANMA_PUBLIC_SERVICE_CHECKOUT_ENABLED!=='true'||
    !process.env.CLEANMA_STANDALONE_WEBHOOK_SECRET)return null;
 const mode=process.env.CLEANMA_SERVICES_STRIPE_MODE;
 if(!['test','live'].includes(mode)||!new RegExp('^(sk|rk)_'+mode+'_').test(process.env.STRIPE_SECRET_KEY||''))return null;
 const suffix=catalog[service];
 const price=process.env['CLEANMA_SERVICES_'+suffix+'_PRICE_ID'];
 const amount=Number(process.env['CLEANMA_SERVICES_'+suffix+'_AMOUNT_PENCE']);
 return stripeId(price,'price_')&&numeric(amount)?{mode,price,amount}:null;
}
async function db(action,data={}){
 const key=env('SUPABASE_SERVICE_ROLE_KEY');
 return request(env('SUPABASE_URL')+'/rest/v1/rpc/cleanma_public_service_store',{
  method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
  body:JSON.stringify({action,data}),
 });
}
function parse(input){
 if(!Object.hasOwn(catalog,input.service)||!uuid.test(input.requestId||'')||
    typeof input.brief!=='string'||Object.keys(input).some(k=>!['action','service','brief','email','website','amount','requestId'].includes(k)))
   throw new Error('PUBLIC_SERVICE_INVALID');
 const email=typeof input.email==='string'?input.email.trim().toLowerCase():'';
 const brief=input.brief.trim();
 if(!validContact(email)||brief.length<20||brief.length>1150||/[\u0000-\u0008\u000b-\u000c\u000e-\u001f\u007f]/.test(brief)||
   ('amount' in input&&input.amount!==null&&!numeric(input.amount)))
   throw new Error('PUBLIC_SERVICE_INVALID');
 if(input.service!=='custom-reporting'&&!/^Website name:\s*[^\s\r\n][^\r\n]{0,159}(?:\r?\n|$)/i.test(brief))
   throw new Error('PUBLIC_SERVICE_INVALID');
 let website=null;
 if(input.service==='website-modernisation'){
   if(typeof input.website!=='string'||input.website.length>254)throw new Error('PUBLIC_SERVICE_INVALID');
   try{
    const url=new URL(input.website.trim());
    if(!['http:','https:'].includes(url.protocol)||!url.hostname.includes('.')||url.username||url.password||
      url.search||url.hash||url.href.length>254)throw new Error();
    website=url.href;
   }catch{throw new Error('PUBLIC_SERVICE_INVALID');}
 }else if(input.website!=null)throw new Error('PUBLIC_SERVICE_INVALID');
 return {id:input.requestId.toLowerCase(),service:input.service,email,brief,website,amount:input.amount??null};
}
async function verifyItem(item){
 const product=await stripe('prices/'+item.price+'?expand%5B%5D=product');
 return product?.id===item.price&&product.type==='one_time'&&!product.recurring&&product.active===true&&
   product.product?.active===true&&product.currency==='gbp'&&product.unit_amount===item.amount&&product.livemode===(item.mode==='live');
}
async function publicCatalog(){
 const prices={};
 const candidates=Object.entries(catalog).map(([key])=>[key,configured(key)]).filter(([,item])=>item);
 if(!candidates.length)return {prices,accepting:canAccept()};
 try{await platform();}catch{return {prices,accepting:canAccept()};}
 await Promise.all(candidates.map(async ([key,item])=>{
  try{if(await verifyItem(item))prices[key]=item.amount;}catch{}
 }));
 return {prices,accepting:canAccept()};
}
function validateSession(session,order){
 if(!stripeId(session?.id,'cs_'+order.mode+'_')||session.livemode!==(order.mode==='live')||
    session.mode!=='payment'||session.currency!=='gbp'||session.amount_total!==order.amount||
    session.client_reference_id!==order.id||session.metadata?.cleanma_public_service_brief!==order.id||
    (order.session&&session.id!==order.session))throw new Error('PUBLIC_SERVICE_SESSION_MISMATCH');
}
async function checkout(record,item){
 if(record.amount===null||!item)return {payment:'not_available'};
 if(record.amount!==item.amount)return {payment:'price_changed'};
 await platform();
 if(!await verifyItem(item))return {payment:'not_available'};
 const order=await db('reserve',{id:record.id,...item});
 if(!order||order.price!==item.price||order.mode!==item.mode||order.amount!==item.amount)
   return {payment:'price_changed'};
 if(order.payment!=='pending')return {payment:'processing'};
 let session;
 if(order.session){
   if(!stripeId(order.session,'cs_'+order.mode+'_'))throw new Error('PUBLIC_SERVICE_SESSION_MISMATCH');
   session=await stripe('checkout/sessions/'+order.session);
 }else{
   const opened=Date.parse(order.opened);
   if(!Number.isFinite(opened)||Date.now()-opened>23*3600000)return {payment:'processing'};
   const landing=origin+'/?service_order=';
   session=await stripe('checkout/sessions',{
    mode:'payment',locale:'en',customer_email:record.email,client_reference_id:record.id,
    'payment_method_types[0]':'card','automatic_tax[enabled]':'false',
    'line_items[0][price]':item.price,'line_items[0][quantity]':'1','adaptive_pricing[enabled]':'false',
    'metadata[cleanma_public_service_brief]':record.id,
    success_url:landing+'returned#add-ons',cancel_url:landing+'cancelled#add-ons',
   },undefined,'cleanma-public-service-'+record.id);
 }
 validateSession(session,order);
 if(!await db('bind',{id:record.id,mode:order.mode,session:session.id}))throw new Error('PUBLIC_SERVICE_BIND_FAILED');
 if(session.status!=='open'||session.payment_status!=='unpaid')return {payment:'processing'};
 const url=new URL(session.url);
 if(url.origin!=='https://checkout.stripe.com'||url.username||url.password||
   !['/c/pay/'+session.id,'/g/pay/'+session.id].includes(url.pathname))throw new Error('PUBLIC_SERVICE_URL');
 return {payment:'available',url:url.href};
}
export async function handlePublicService(input,rawIp){
 if(input.action==='public_service_catalog'){
   if(Object.keys(input).length!==1)throw new Error('PUBLIC_SERVICE_INVALID');
   return publicCatalog();
 }
 const {amount,...record}=parse(input);
 if(!canAccept()||typeof rawIp!=='string'||!isIP(rawIp))throw new Error('PUBLIC_SERVICE_UNAVAILABLE');
 const ip_tag=createHmac('sha256',env('CLEANMA_PUBLIC_SERVICE_RATE_KEY')).update(rawIp).digest('hex');
 const saved=await db('save',{...record,ip_tag});
 if(saved?.error==='rate_limit')throw new Error('PUBLIC_SERVICE_RATE_LIMIT');
 if(saved?.error==='conflict')throw new Error('PUBLIC_SERVICE_CONFLICT');
 if(saved?.id!==record.id)throw new Error('PUBLIC_SERVICE_UNAVAILABLE');
 let payment;
 try{payment=await checkout({...record,amount},configured(record.service));}
 catch{payment={payment:'not_available'};}
 return {saved:true,reference:record.id,...payment};
}
export async function operatorServiceRequests(ctx,input){
 const allowed=operatorIdentity();
 if(!allowed||allowed!==ctx.user.id.toLowerCase()||!ctx.user.email_confirmed_at)throw new Error('PUBLIC_SERVICE_OPERATOR_REQUIRED');
 if(Object.keys(input).length!==1)throw new Error('PUBLIC_SERVICE_INVALID');
 return {briefs:await db('list')};
}
export function isPublicServiceEvent(event){
 return !event?.account&&checkoutEvents.has(event?.type)&&Boolean(event?.data?.object?.metadata?.cleanma_public_service_brief);
}
export async function reconcilePublicService(event){
 const object=event.data.object;
 const id=object.metadata.cleanma_public_service_brief;
 const mode=event.livemode===true?'live':event.livemode===false?'test':null;
 if(!uuid.test(id)||!mode||mode!==process.env.CLEANMA_SERVICES_STRIPE_MODE||!stripeId(object.id,'cs_'+mode+'_'))
   throw new Error('PUBLIC_SERVICE_EVENT_INVALID');
 const order=await db('snapshot',{id});
 if(!order||order.mode!==mode||order.session!==object.id)throw new Error('PUBLIC_SERVICE_NOT_BOUND');
 const session=await stripe('checkout/sessions/'+object.id+'?expand%5B%5D=line_items&expand%5B%5D=payment_intent');
 validateSession(session,order);
 const line=session.line_items;
 if(line?.has_more||line?.data?.length!==1||line.data[0].price?.id!==order.price||line.data[0].quantity!==1)
   throw new Error('PUBLIC_SERVICE_PRICE_MISMATCH');
 const intent=session.payment_intent;
 const payment=session.status==='expired'?'expired':
   session.status==='complete'&&session.payment_status==='paid'&&stripeId(intent?.id,'pi_')&&intent.status==='succeeded'&&
    intent.currency==='gbp'&&intent.amount_received===order.amount&&intent.livemode===event.livemode?'paid':
   event.type==='checkout.session.async_payment_failed'&&session.status==='complete'&&session.payment_status==='unpaid'?'failed':null;
 if(session.payment_status==='paid'&&payment!=='paid')throw new Error('PUBLIC_SERVICE_NOT_SETTLED');
 if(payment&&!await db('update',{id,mode,session:object.id,payment}))throw new Error('PUBLIC_SERVICE_UPDATE_FAILED');
}
