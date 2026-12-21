import {body,json,origin,owner} from '../server/payments.mjs';
import {beginStandalonePayment} from '../server/standalone-billing.mjs';

export default async function handler(req,res){
 if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
 if(req.headers.origin!==origin)return json(res,403,{error:'Origin not allowed'});
 try{
  const ctx=await owner(req);
  const result=await beginStandalonePayment(ctx,await body(req));
  return json(res,result.blocked?409:200,result);
 }catch(e){
  if(['UNAUTHORISED','OWNER_REQUIRED'].includes(e.message))return json(res,401,{error:'Sign in as owner'});
  if(e.message==='INVALID_STANDALONE_REQUEST')return json(res,400,{error:'Invalid product selection'});
  return json(res,503,{error:'Checkout unavailable'});
 }
}
