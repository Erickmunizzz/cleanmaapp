import {body,json,origin,owner} from '../server/payments.mjs';
import {beginStandalonePayment} from '../server/standalone-billing.mjs';
import {beginStandaloneTrial} from '../server/standalone-trial.mjs';

const trialAppOrigin='https://app.cleanmaapp.com';

export default async function handler(req,res){
 if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
 const requestOrigin=req.headers.origin;
 if(requestOrigin!==origin&&requestOrigin!==trialAppOrigin)return json(res,403,{error:'Origin not allowed'});
 let input,bodyError;
 try{input=await body(req);}catch(error){bodyError=error;}
 if(input?.action==='start_trial')return beginStandaloneTrial(req,res,input);
 // The app subdomain may start a trial; only the canonical origin may open any
 // Checkout or management session, as before.
 if(requestOrigin!==origin)return json(res,403,{error:'Origin not allowed'});
 try{
  const ctx=await owner(req);
  if(bodyError)throw bodyError;
  const result=await beginStandalonePayment(ctx,input);
  return json(res,result.blocked?409:200,result);
 }catch(e){
  if(['UNAUTHORISED','OWNER_REQUIRED'].includes(e.message))return json(res,401,{error:'Sign in as owner'});
  if(e.message==='INVALID_STANDALONE_REQUEST')return json(res,400,{error:'Invalid product selection'});
  return json(res,503,{error:'Checkout unavailable'});
 }
}
