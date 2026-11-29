import {randomBytes, randomUUID} from 'node:crypto';
import {body, env, json, origin, owner, request} from '../server/payments.mjs';

function supabaseAdmin(path, data, method = 'POST') {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  return request(env('SUPABASE_URL') + path, {
    method,
    headers: {apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Prefer: 'return=representation'},
    body: data === undefined ? undefined : JSON.stringify(data),
  });
}

function employeeRecord(company, id) {
  return '/rest/v1/staff?company_id=eq.' + company + '&id=eq.' + id + '&is_active=eq.true';
}

// Keep both formats usable for clients that block images or do not render HTML.
function cleanerInviteMail(setupUrl) {
  const cleanerUrl = origin + '/cleaner.html';
  const logoUrl = origin + '/pwa/icon-192.png';
  const supportEmail = 'contact@cleanmaapp.com';
  const supportUrl = 'mailto:' + supportEmail + '?subject=CleanMa%20Support';
  const heading = 'Your CleanMa Cleaner invitation';
  const welcome = 'Your company has invited you to use the CleanMa Cleaner app.';
  const setupNote = 'Use this one-time link to set your own password. Then sign in with the email address that received this invitation.';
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
  try {
    const {id} = await body(req);
    if (typeof id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) {
      return json(res, 400, {error: 'Invalid employee.'});
    }
    const path = employeeRecord(ctx.company, id);
    const [employee] = await supabaseAdmin(path + '&select=email,profile_id,invitation_sent_at', undefined, 'GET');
    if (!employee) return json(res, 404, {error: 'Active employee not found.'});
    const email = employee.email?.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json(res, 400, {error: 'Add a valid employee email address.'});
    }
    if (employee.invitation_sent_at) return json(res, 200, {status: 'sent'});

    if (!process.env.CLEANMA_INVITE_FROM || !/^[A-Za-z0-9_-]{43,}$/.test(process.env.CLEANMA_INVITE_MAIL_SECRET || '')) {
      return json(res, 200, {status: 'email_unconfigured'});
    }
    let profileId = employee.profile_id;
    if (!profileId) {
      try {
        const created = await supabaseAdmin('/auth/v1/admin/users', {
          email, email_confirm: true, password: 'Cm!9-' + randomBytes(24).toString('base64url'),
          app_metadata: {cleanma_employee_id: id, cleanma_company_id: ctx.company},
        });
        profileId = created.id;
      } catch {
        // A concurrent invite may have finished provisioning the same record.
        const [current] = await supabaseAdmin(path + '&select=profile_id', undefined, 'GET');
        profileId = current?.profile_id;
        if (!profileId) return json(res, 409, {error: 'Could not create the login. Check whether these contact details already have a CleanMa account.'});
      }
    }
    const [profile] = await supabaseAdmin('/rest/v1/profiles?select=must_change_password&id=eq.' + profileId +
      '&company_id=eq.' + ctx.company + '&role=eq.cleaner&is_active=eq.true', undefined, 'GET');
    if (!profile?.must_change_password) return json(res, 200, {status: 'already_active'});
    const account = await supabaseAdmin('/auth/v1/admin/users/' + profileId, undefined, 'GET');
    if (account.app_metadata?.cleanma_employee_id !== id || account.email?.toLowerCase() !== email) {
      return json(res, 409, {error: 'The linked login uses different details. Contact support before re-inviting this employee.'});
    }

    const redirectTo = origin + '/auth?mode=recovery&role=cleaner';
    const generated = await supabaseAdmin('/auth/v1/admin/generate_link', {type: 'recovery', email, redirect_to: redirectTo});
    const setupUrl = new URL(generated.action_link);
    if (setupUrl.protocol !== 'https:' || setupUrl.origin !== new URL(env('SUPABASE_URL')).origin ||
        setupUrl.pathname !== '/auth/v1/verify' || setupUrl.username || setupUrl.password ||
        setupUrl.searchParams.get('type') !== 'recovery' || !setupUrl.searchParams.get('token') ||
        setupUrl.searchParams.get('redirect_to') !== redirectTo) throw new Error('INVALID_CLEANER_SETUP_LINK');
    const dispatch = await request(env('SUPABASE_URL') + '/functions/v1/cleaner-mail', {
      method: 'POST',
      headers: {'X-CleanMa-Mail-Key': env('CLEANMA_INVITE_MAIL_SECRET'), 'Content-Type': 'application/json'},
      body: JSON.stringify({from: env('CLEANMA_INVITE_FROM'), to: email,
        messageId: 'cleaner-invite-' + randomUUID(), ...cleanerInviteMail(setupUrl.href)}),
    }, ['MAIL_UNCONFIGURED']);
    if (dispatch?.message !== 'ACCEPTED_BY_SMTP') throw new Error('MAIL_NOT_ACCEPTED');
    await supabaseAdmin(path + '&profile_id=eq.' + profileId, {invitation_sent_at: new Date().toISOString()}, 'PATCH');
    return json(res, 200, {status: 'sent'});
  } catch (error) {
    if (error?.message === 'MAIL_UNCONFIGURED') return json(res, 200, {status: 'email_unconfigured'});
    return json(res, 502, {error: 'Invitation could not be delivered. Try again from Employees.'});
  }
}
