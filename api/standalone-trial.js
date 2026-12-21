import { createHash } from 'node:crypto';
import { body, env, json, origin, owner } from '../server/payments.mjs';

const productionOrigins = new Set([origin, 'https://app.cleanmaapp.com']);
const skuValues = new Set(['branded_client_portal', 'advanced_multibranch']);
const mailbox = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const authFailure = new Set(['UNAUTHORISED', 'OWNER_REQUIRED', 'Verified owner required.', 'A verified email and password are required to start this trial.']);

async function welcome(user, company, sku, endsAt) {
  try {
    const secret = env('CLEANMA_INVITE_MAIL_SECRET').trim();
    if (!/^[A-Za-z0-9_-]{43,}$/.test(secret)) return 'unavailable';
    const id = createHash('sha256').update('cleanma-standalone-trial:' + company + ':' + sku).digest('hex');
    const response = await fetch(env('SUPABASE_URL') + '/functions/v1/standalone-trial-mail', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12500),
      headers: { 'Content-Type': 'application/json', apikey: env('SUPABASE_ANON_KEY'), 'X-CleanMa-Mail-Key': secret },
      body: JSON.stringify({ to: user.email, sku, endsAt, id }),
    });
    if (response.ok) {
      const result = await response.json();
      if (result?.message === 'ACCEPTED_BY_SMTP') return 'accepted';
    }
    console.warn(JSON.stringify({ event: 'standalone_trial_welcome_not_accepted', status: response.status }));
  } catch {
    console.warn(JSON.stringify({ event: 'standalone_trial_welcome_unavailable' }));
  }
  return 'unavailable';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  if (!productionOrigins.has(req.headers.origin)) return json(res, 403, { error: 'Origin not allowed' });
  let input;
  try { input = await body(req); } catch { return json(res, 400, { error: 'Invalid product selection' }); }
  if (!input || !skuValues.has(input.sku) || Object.keys(input).length !== 1) {
    return json(res, 400, { error: 'Invalid product selection' });
  }
  try {
    const { user, company } = await owner(req);
    if (!uuid.test(user?.id || '') || !uuid.test(company) || !mailbox.test(user?.email || '') || !user.email_confirmed_at) {
      return json(res, 401, { error: 'Verified owner email required' });
    }
    const response = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/cleanma_standalone_activate_trial', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { apikey: env('SUPABASE_ANON_KEY'), Authorization: req.headers.authorization, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sku: input.sku }),
    });
    const result = await response.json();
    if (!response.ok) {
      if (authFailure.has(result?.message) || result?.code === '42501') {
        return json(res, 401, { error: 'Verified owner email and password required' });
      }
      if (result?.code === '22023') return json(res, 409, { error: 'This trial is not available' });
      return json(res, 503, { error: 'Trial could not be started' });
    }
    if (typeof result?.created !== 'boolean' || typeof result?.endsAt !== 'string' || !Number.isFinite(Date.parse(result.endsAt))) {
      return json(res, 503, { error: 'Trial could not be verified' });
    }
    const welcomeEmail = result.created ? await welcome(user, company, input.sku, result.endsAt) : 'not_attempted';
    return json(res, 200, { endsAt: result.endsAt, welcomeEmail });
  } catch (error) {
    if (authFailure.has(error?.message)) return json(res, 401, { error: 'Verified owner required' });
    return json(res, 503, { error: 'Trial could not be started' });
  }
}
