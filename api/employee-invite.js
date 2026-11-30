import {createHash, createHmac, randomBytes, randomUUID} from 'node:crypto';
import {body, env, json, origin, owner, request} from '../server/payments.mjs';

function supabaseAdmin(path, data, method = 'POST', prefer = 'return=representation') {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  return request(env('SUPABASE_URL') + path, {
    method,
    headers: {apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Prefer: prefer},
    body: data === undefined ? undefined : JSON.stringify(data),
  });
}

function activationToken(secret, seed) {
  return createHmac('sha256', Buffer.from(secret,'base64url')).update('cleanma:cleaner-first-access:v1:').update(seed).digest('base64url');
}
function activationHash(token) { return createHash('sha256').update(token).digest('hex'); }
async function activationRpc(name, data) {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  const response = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/cleaner_activation_' + name, {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(12000),
    headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify(data),
  });
  if (!response.ok) throw new Error('ACTIVATION_RPC_FAILED');
  return response.status === 204 ? null : response.json();
}

function employeeRecord(company, id) {
  return '/rest/v1/staff?company_id=eq.' + company + '&id=eq.' + id + '&is_active=eq.true';
}

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const mailErrors = ['MAIL_UNCONFIGURED', 'MAIL_BRIDGE_UNAUTHORIZED', 'MAIL_GATEWAY_UNAUTHORIZED', 'MAIL_SMTP_AUTH_FAILED',
  'MAIL_SMTP_CONNECTION_FAILED', 'MAIL_SMTP_HOST_INVALID', 'MAIL_SMTP_REJECTED', 'MAIL_DELIVERY_FAILED', 'INVALID_MAIL'];

async function dispatchCleanerMail(secret, message) {
  const response = await fetch(env('SUPABASE_URL') + '/functions/v1/cleaner-mail', {
    method: 'POST',
    headers: {
      apikey: env('SUPABASE_ANON_KEY'),
      'X-CleanMa-Mail-Key': secret,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(message),
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json().catch(() => null);
  if (response.status === 401) {
    const bridgeRejected = ['UNAUTHORIZED', 'MAIL_BRIDGE_UNAUTHORIZED'].includes(result?.message);
    throw new Error(bridgeRejected ? 'MAIL_BRIDGE_UNAUTHORIZED' : 'MAIL_GATEWAY_UNAUTHORIZED');
  }
  if (!response.ok) {
    const error = new Error(mailErrors.includes(result?.message) ? result.message : 'MAIL_DELIVERY_FAILED');
    const traceId = result?.diagnostic?.traceId;
    if (typeof traceId === 'string' && uuid.test(traceId)) error.traceId = traceId;
    throw error;
  }
  if (result?.message !== 'ACCEPTED_BY_SMTP') throw new Error('MAIL_DELIVERY_FAILED');
}

async function linkedCleaner(path, employee, company, staffId, email) {
  if (employee.profile_id) return employee.profile_id;
  // Use the stable staff UUID for a newly provisioned identity so retries can
  // recover after mail or network failures without searching Auth by email.
  let account;
  try {
    account = await supabaseAdmin('/auth/v1/admin/users', {
      id: staffId, email, email_confirm: true, password: 'Cm!9-' + randomBytes(24).toString('base64url'),
      app_metadata: {cleanma_employee_id: staffId, cleanma_company_id: company},
    });
  } catch {
    const [current] = await supabaseAdmin(path + '&select=profile_id', undefined, 'GET');
    if (current?.profile_id) return current.profile_id;
    try { account = await supabaseAdmin('/auth/v1/admin/users/' + staffId, undefined, 'GET'); }
    catch { throw new Error('CLEANER_ACCOUNT_UNAVAILABLE'); }
  }
  if (!uuid.test(account?.id || '') || account.email?.trim().toLowerCase() !== email ||
      account.app_metadata?.cleanma_employee_id !== staffId ||
      account.app_metadata?.cleanma_company_id !== company) throw new Error('CLEANER_ACCOUNT_UNAVAILABLE');

  // Some Auth versions attach app_metadata after the INSERT trigger. Keep the
  // trigger's existing path, and complete the same scoped binding only if it
  // did not already happen. Never overwrite a profile or a manual binding.
  const [current] = await supabaseAdmin(path + '&select=profile_id,email,name', undefined, 'GET');
  if (!current || current.email?.trim().toLowerCase() !== email) throw new Error('CLEANER_ACCOUNT_UNAVAILABLE');
  if (current.profile_id) {
    if (current.profile_id !== account.id) throw new Error('CLEANER_ACCOUNT_UNAVAILABLE');
    return account.id;
  }
  const profilePath = '/rest/v1/profiles?select=id,company_id,role,is_active,must_change_password&id=eq.' + account.id;
  await supabaseAdmin('/rest/v1/profiles?on_conflict=id', {
    id: account.id, company_id: company, role: 'cleaner', full_name: current.name,
    is_active: true, must_change_password: true,
  }, 'POST', 'resolution=ignore-duplicates,return=representation');
  const [profile] = await supabaseAdmin(profilePath, undefined, 'GET');
  if (!profile || profile.company_id !== company || profile.role !== 'cleaner' ||
      !profile.is_active || !profile.must_change_password) throw new Error('CLEANER_ACCOUNT_UNAVAILABLE');
  const [bound] = await supabaseAdmin(path + '&profile_id=is.null&email=eq.' + encodeURIComponent(current.email),
    {profile_id: account.id}, 'PATCH');
  if (bound?.profile_id !== account.id) {
    const [refreshed] = await supabaseAdmin(path + '&select=profile_id,email', undefined, 'GET');
    if (refreshed?.profile_id !== account.id || refreshed.email?.trim().toLowerCase() !== email) throw new Error('CLEANER_ACCOUNT_UNAVAILABLE');
  }
  return account.id;
}

// Keep both formats usable for clients that block images or do not render HTML.
function cleanerInviteMail(setupUrl) {
  const cleanerUrl = origin + '/cleaner.html';
  const logoUrl = origin + '/pwa/icon-192.png';
  const supportEmail = 'contact@cleanmaapp.com';
  const supportUrl = 'mailto:' + supportEmail + '?subject=CleanMa%20Support';
  const heading = 'Your CleanMa Cleaner invitation';
  const welcome = 'Your company has invited you to use the CleanMa Cleaner app.';
  const setupNote = 'Use this private link to set your first password. It does not expire, but stops working after you set your password or your manager revokes the invitation. Do not share this link.';
  const installHeading = 'Add CleanMa to your phone’s home screen (optional)';
  const iphone = 'iPhone: Open the link in Safari, tap Share → Add to Home Screen → Add. If offered, turn on Open as Web App.';
  const android = 'Android: Open the link in Chrome, tap ⋮ → Add to Home screen or Install and create shortcut, then follow the prompts.';
  const browserNote = 'You can also keep using CleanMa in your browser. No app store download is needed.';
  const trialNote = 'If your company is on a 14-day CleanMa trial, it belongs to the company’s Owner account. You do not need to start a separate trial or enter any payment details.';
  const text = [
    'CleanMa', '', heading, '', welcome, '', setupNote, 'Set my password: ' + setupUrl, '', 'Open CleanMa Cleaner: ' + cleanerUrl,
    '', installHeading + ':', iphone, android, browserNote, '', trialNote,
    '', 'Need help? ' + supportEmail,
  ].join('\n');
  const escape = value => value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
  const html = `<!doctype html>
<html lang="en-GB">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
  <body style="margin:0;padding:0;background-color:#f4f7fb;color:#172033;font-family:Arial,sans-serif">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f4f7fb">
      <tr><td align="center" style="padding:24px 12px">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #d8e2ef;border-radius:12px">
          <tr><td style="padding:24px;line-height:1.5">
            <img src="${logoUrl}" width="72" height="72" alt="CleanMa" style="display:block;border:0" />
            <p style="margin:4px 0 16px;font-size:19px;font-weight:bold;color:#1d4ed8">CleanMa</p>
            <h1 style="margin:0 0 12px;font-size:24px">${heading}</h1>
            <p style="margin:0 0 16px;font-size:16px">${welcome}</p>
            <table role="presentation" cellspacing="0" cellpadding="0" border="0">
              <tr><td bgcolor="#1d4ed8" style="border-radius:8px">
                <a href="${escape(setupUrl)}" style="display:inline-block;padding:12px 18px;color:#ffffff!important;font-size:16px;font-weight:bold;text-decoration:none">Set my password</a>
              </td></tr>
            </table>
            <p style="margin:12px 0 16px;font-size:15px">${setupNote}</p>
            <p style="margin:0 0 16px;font-size:14px"><a href="${cleanerUrl}" style="color:#1d4ed8;text-decoration:underline">Open CleanMa Cleaner</a> after setting your password.</p>
            <h2 style="margin:20px 0 8px;font-size:17px">${installHeading}</h2>
            <ul style="margin:0 0 10px;padding-left:20px;font-size:15px">
              <li style="margin-bottom:6px">${iphone}</li>
              <li>${android}</li>
            </ul>
            <p style="margin:0 0 14px;font-size:15px">${browserNote}</p>
            <p style="margin:0 0 16px;font-size:15px">${trialNote}</p>
            <p style="margin:0;padding-top:14px;border-top:1px solid #d8e2ef;font-size:14px;color:#475569">Need help? <a href="${supportUrl}" style="color:#1d4ed8;text-decoration:underline;font-weight:bold">Contact Support</a> (${supportEmail}).</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
  return {subject: 'Your invitation to CleanMa', text, html};
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, {error: 'Method not allowed'});
  if (req.headers.origin !== origin) return json(res, 403, {error: 'Origin not allowed'});
  let ctx;
  try { ctx = await owner(req); }
  catch { return json(res, 403, {error: 'An active owner account is required.'}); }
  let stage = 'read_employee';
  try {
    const {id, action = 'send', resend = false} = await body(req);
    if (typeof id !== 'string' || !uuid.test(id) || !['send','revoke'].includes(action) || typeof resend !== 'boolean') {
      return json(res, 400, {error: 'Invalid employee.'});
    }
    const path = employeeRecord(ctx.company, id);
    const [employee] = await supabaseAdmin(path + '&select=email,profile_id,invitation_sent_at', undefined, 'GET');
    if (!employee) return json(res, 404, {error: 'Active employee not found.'});
    const email = employee.email?.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json(res, 400, {error: 'Add a valid employee email address.'});
    }
    if (action === 'revoke') {
      const revoked = await activationRpc('revoke',{p_staff:id,p_company:ctx.company});
      return json(res, 200, {status: revoked ? 'revoked' : 'no_pending_invite'});
    }

    const missing = [];
    const from = process.env.CLEANMA_INVITE_FROM?.trim();
    const mailSecret = process.env.CLEANMA_INVITE_MAIL_SECRET?.trim() || '';
    if (!from) missing.push('CLEANMA_INVITE_FROM');
    if (!/^[A-Za-z0-9_-]{43,}$/.test(mailSecret)) missing.push('CLEANMA_INVITE_MAIL_SECRET');
    if (missing.length) return json(res, 200, {status: 'email_unconfigured',
      detail: 'Check Vercel Production: ' + missing.join(', ') + '.'});
    stage = 'link_cleaner';
    const profileId = await linkedCleaner(path, employee, ctx.company, id, email);
    if (!uuid.test(profileId)) throw new Error('CLEANER_ACCOUNT_UNAVAILABLE');
    const [profile] = await supabaseAdmin('/rest/v1/profiles?select=must_change_password&id=eq.' + profileId +
      '&company_id=eq.' + ctx.company + '&role=eq.cleaner&is_active=eq.true', undefined, 'GET');
    if (!profile) throw new Error('CLEANER_ACCOUNT_UNAVAILABLE');
    if (!profile.must_change_password) return json(res, 200, {status: 'already_active'});
    const account = await supabaseAdmin('/auth/v1/admin/users/' + profileId, undefined, 'GET');
    if (account.app_metadata?.cleanma_employee_id !== id || account.app_metadata?.cleanma_company_id !== ctx.company || account.email?.trim().toLowerCase() !== email) {
      return json(res, 409, {error: 'The linked login uses different details. Contact support before re-inviting this employee.'});
    }

    stage = 'issue_activation';
    const seed = randomUUID();
    const invite = await activationRpc('issue', {
      p_staff:id, p_company:ctx.company, p_profile:profileId, p_email:email,
      p_seed:seed, p_hash:activationHash(activationToken(mailSecret,seed)), p_resend:resend,
    });
    if (invite?.status === 'already_sent') return json(res, 200, {status:'sent'});
    if (invite?.status === 'busy') return json(res, 409, {error:'Please wait one minute before sending another invitation.'});
    if (invite?.status !== 'ready' || !uuid.test(invite.seed || '')) throw new Error('CLEANER_ACCOUNT_UNAVAILABLE');
    const token = activationToken(mailSecret,invite.seed);
    if (activationHash(token) !== invite.hash) return json(res,409,{error:'Use Revoke invitation, then send a new link. This invitation was created before the mail key changed.'});
    const setupUrl = origin + '/cleaner/activate#token=' + token;
    stage = 'zoho_smtp';
    await dispatchCleanerMail(mailSecret, {from, to: email,
      messageId: 'cleaner-invite-' + randomUUID(), ...cleanerInviteMail(setupUrl)});
    stage = 'record_sent';
    await activationRpc('record',{p_staff:id,p_hash:invite.hash});
    return json(res, 200, {status: 'sent'});
  } catch (error) {
    const code = ['CLEANER_ACCOUNT_UNAVAILABLE', ...mailErrors].includes(error?.message) ? error.message : 'INVITE_FAILED';
    console.warn(JSON.stringify({event: 'cleaner_invite_failed', stage, code, traceId: error?.traceId}));
    if (code === 'MAIL_UNCONFIGURED') return json(res, 200, {status: 'email_unconfigured', detail: 'Check the CLEANMA_ZOHO_SMTP_HOST, CLEANMA_ZOHO_SMTP_USER and CLEANMA_ZOHO_SMTP_PASSWORD secrets in Supabase.'});
    if (code === 'MAIL_SMTP_HOST_INVALID') return json(res, 200, {status: 'email_unconfigured',
      detail: 'Set CLEANMA_ZOHO_SMTP_HOST to the exact Zoho SMTP hostname, without a URL or port.'});
    if (stage === 'zoho_smtp' && code === 'MAIL_BRIDGE_UNAUTHORIZED') return json(res, 200, {status: 'email_unconfigured', detail: 'CLEANMA_INVITE_MAIL_SECRET must match in Vercel Production and Supabase Edge Function secrets.'});
    if (code === 'MAIL_GATEWAY_UNAUTHORIZED') return json(res, 200, {status: 'email_unconfigured',
      detail: 'Supabase rejected the request before Cleaner mail authentication. Check that cleaner-mail has Verify JWT off and SUPABASE_ANON_KEY belongs to the same project.'});
    const details = {
      CLEANER_ACCOUNT_UNAVAILABLE: 'Could not link the Cleaner account. Check whether this email is already in use.',
      MAIL_SMTP_AUTH_FAILED: 'Zoho did not accept the SMTP login. Check the mailbox and app password in Supabase.',
      MAIL_SMTP_CONNECTION_FAILED: 'Could not connect to Zoho SMTP. Check the Zoho server hostname and port 465.',
      MAIL_SMTP_REJECTED: 'Zoho rejected this invitation. Check the authorised sender and recipient address.',
      INVALID_MAIL: 'Check the configured Zoho sender and employee email address.',
    };
    return json(res, code === 'CLEANER_ACCOUNT_UNAVAILABLE' ? 409 : 502,
      {error: (details[code] || 'Invitation could not be delivered. Try again from Employees.') +
        (error?.traceId ? ' Reference: ' + error.traceId : '')});
  }
}
