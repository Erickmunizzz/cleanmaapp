import { oauthCallback, json, origin } from '../server/payments.mjs';

export default async function handler(req,res) {
 if (req.method !== 'GET') return json(res,405,{error:'Method not allowed'});
 res.setHeader('Cache-Control','no-store');
 try {
  return await oauthCallback(req,res);
 } catch (error) {
  const outcome = {
   OAUTH_CANCELLED:'xero_cancelled',
   INVALID_OAUTH_STATE:'xero_expired',
   CONFIGURATION_REQUIRED:'xero_config_required',
   XERO_SCOPE_INVALID:'xero_config_required',
   XERO_TENANT_REQUIRED:'xero_tenant_required',
  }[error?.message] ?? 'xero_failed';
  res.statusCode=303;
  res.setHeader('Location',origin+'/admin/settings?finance=integrations&integration='+outcome);
  return res.end();
 }
}
