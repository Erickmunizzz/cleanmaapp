import {createHash,randomUUID} from 'node:crypto';
import {body,env,json,origin} from '../server/payments.mjs';

async function rpc(name, data) {
  const key=env('SUPABASE_SERVICE_ROLE_KEY');
  const response=await fetch(env('SUPABASE_URL')+'/rest/v1/rpc/cleaner_activation_'+name,{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify(data),
  });
  if(!response.ok) throw new Error('ACTIVATION_RPC_FAILED');
  return response.status===204?null:response.json();
}

export default async function handler(req,res) {
  const answer=(status,data)=>{
    res.setHeader('Referrer-Policy','no-referrer');
    return json(res,status,data);
  };
  if(req.method!=='POST') {res.setHeader('Allow','POST'); return answer(405,{error:'Method not allowed.'});}
  if(req.headers.origin!==origin || !/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))
    return answer(403,{error:'Request not allowed.'});
  let data;
  try {data=await body(req);} catch {return answer(400,{error:'Invalid request.'});}
  const {token,password,confirmation}=data||{};
  if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))
    return answer(400,{error:'This invitation is not available. Contact your manager for help.'});
  if(typeof password!=='string'||password.length<10||Buffer.byteLength(password)>72||password!==confirmation)
    return answer(400,{error:'Enter matching passwords of at least 10 characters and at most 72 bytes.'});

  const p_hash=createHash('sha256').update(token).digest('hex');
  const p_claim=randomUUID();
  let stage='claim';
  try {
    const profile=await rpc('claim',{p_hash,p_claim});
    if(typeof profile!=='string'||!/^[0-9a-f-]{36}$/.test(profile))
      return answer(409,{error:'This invitation has been used, revoked, or is being processed. If you just submitted a password, try signing in. Otherwise, contact your manager.'});
    stage='set_password';
    const key=env('SUPABASE_SERVICE_ROLE_KEY');
    const auth=await fetch(env('SUPABASE_URL')+'/auth/v1/admin/users/'+profile,{
      method:'PUT',redirect:'error',signal:AbortSignal.timeout(12000),
      headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({password,app_metadata:{cleanma_first_access_claim:p_claim}}),
    });
    const result=await auth.json().catch(()=>null);
    if(!auth.ok) {
      if([400,422].includes(auth.status)) {
        await rpc('release',{p_hash,p_claim});
        return answer(422,{error:'Supabase did not accept that password. Choose a stronger password and try again.'});
      }
      throw new Error('AUTH_UPDATE_FAILED');
    }
    if(result?.id!==profile || typeof result.email!=='string') throw new Error('AUTH_RESULT_UNEXPECTED');
    return answer(200,{status:'activated',email:result.email,profile});
  } catch {
    // Do not emit Auth messages or request bodies. If Auth's response is
    // uncertain, the transaction guard and short reservation handle retries.
    console.warn(JSON.stringify({event:'cleaner_activation_failed',stage}));
    return answer(503,{error:'We could not confirm activation. Try signing in with your new password, or wait two minutes and try the invitation again.'});
  }
}
