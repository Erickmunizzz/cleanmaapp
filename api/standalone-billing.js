import {body,json,origin,owner} from '../server/payments.mjs';
import {beginStandalonePayment} from '../server/standalone-billing.mjs';
import {beginStandaloneTrial} from '../server/standalone-trial.mjs';
import {initiateServiceCheckout,professionalServicePrices} from '../server/professional-services.mjs';

import {handlePortalInvoicePayment,portalInvoiceActions} from '../server/portal-invoice-payments.mjs';

import {handlePublicService,operatorServiceRequests,publicServiceActions} from '../server/public-professional-services.mjs';

const trialAppOrigin='https://app.cleanmaapp.com';

export default async function handler(req,res){
 if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
 const requestOrigin=req.headers.origin;
 if(requestOrigin!==origin&&requestOrigin!==trialAppOrigin)return json(res,403,{error:'Origin not allowed'});
 let input,bodyError;
 try{input=await body(req);}catch(error){bodyError=error;}
 if(input?.action==='start_trial')return beginStandaloneTrial(req,res,input);
 if(publicServiceActions.has(input?.action)){
  if(requestOrigin!==origin)return json(res,403,{error:'Origin not allowed'});
  try{
   const result=await handlePublicService(input,req.headers['x-vercel-forwarded-for']);
   return json(res,200,result);
  }catch(error){
   const status={PUBLIC_SERVICE_INVALID:400,PUBLIC_SERVICE_CONFLICT:409,PUBLIC_SERVICE_RATE_LIMIT:429}[error.message]??503;
   return json(res,status,{error:status===400?'Check your brief and contact details.':
    status===409?'This reference belongs to a different brief. Reload and try again.':
    status===429?'Too many requests. Please try again later.':'Briefs are temporarily unavailable.'});
  }
 }
 if(input?.action==='public_service_operator_list'){
  try{return json(res,200,await operatorServiceRequests(await owner(req),input));}
  catch(error){return json(res,['UNAUTHORISED','OWNER_REQUIRED','PUBLIC_SERVICE_OPERATOR_REQUIRED'].includes(error.message)?403:503,{error:'Requests unavailable'});}
 }

 if(portalInvoiceActions.has(input?.action)){
  try{
   const result=await handlePortalInvoicePayment(input);
   return json(res,result.blocked?409:200,result);
  }catch(error){
   return json(res,error.message==='INVALID_PORTAL_INVOICE'?400:503,{error:'Invoice Checkout unavailable'});
  }
 }
 // Owner SaaS and bespoke-service billing keep the original canonical-origin gate.
 if(requestOrigin!==origin)return json(res,403,{error:'Origin not allowed'});
 try{
  const ctx=await owner(req);
  if(bodyError)throw bodyError;
  if(input?.action==='professional_service_prices'&&Object.keys(input).length===1)return json(res,200,professionalServicePrices());
  const result=input?.action==='professional_service_checkout'?await initiateServiceCheckout(ctx,input):await beginStandalonePayment(ctx,input);
  return json(res,result.blocked?409:200,result);
 }catch(e){
  if(['UNAUTHORISED','OWNER_REQUIRED','SERVICE_OWNER_REQUIRED'].includes(e.message))return json(res,401,{error:'Sign in as owner'});
  if(e.message==='INVALID_SERVICE_BRIEF')return json(res,400,{error:'Invalid service brief'});
  if(['SERVICE_BRIEF_CONFLICT','SERVICE_PRICE_CHANGED'].includes(e.message))return json(res,409,{error:e.message});
  if(e.message==='INVALID_STANDALONE_REQUEST')return json(res,400,{error:'Invalid product selection'});
  return json(res,503,{error:'Checkout unavailable'});
 }
}
