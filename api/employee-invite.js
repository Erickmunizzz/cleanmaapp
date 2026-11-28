import {randomBytes, randomUUID, timingSafeEqual} from 'node:crypto';
import {body, digest, env, json, origin as canonicalOrigin, owner, request} from '../server/payments.mjs';
import {cleanerAcceptedMail, cleanerInviteMail, invitePage} from '../server/cleaner-invite-mail.mjs';

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const emailAddress = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
function inviteOrigin() {
  if (process.env.VERCEL_ENV === 'production' || !process.env.CLEANMA_INVITE_TEST_ORIGIN) return canonicalOrigin;
  const testOrigin = new URL(process.env.CLEANMA_INVITE_TEST_ORIGIN);
  if (testOrigin.protocol !== 'https:' || testOrigin.origin !== process.env.CLEANMA_INVITE_TEST_ORIGIN) {
    throw new Error('INVALID_INVITE_TEST_ORIGIN');
  }
  return testOrigin.origin;
}

const expired = 'This invitation is invalid, has expired or was already used. Ask your manager for a new link, or sign in if you already set a password.';

function supabaseAdmin(path, data, method = 'POST', errors = []) {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  return request(env('SUPABASE_URL') + path, {
    method,
    headers: {apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json'},
    body: data === undefined ? undefined : JSON.stringify(data),
  }, errors);
}
const store = (action, payload) => supabaseAdmin('/rest/v1/rpc/cleanma_cleaner_invite_store', {action,payload});
const employeeRecord = (company, id) => '/rest/v1/staff?company_id=eq.' + company + '&id=eq.' + id + '&is_active=eq.true';

function configured() {
  return Boolean(process.env.CLEANMA_INVITE_FROM && /^[A-Za-z0-9_-]{43,}$/.test(process.env.CLEANMA_INVITE_MAIL_SECRET || ''));
}

async function sendMail(to, message, messageId) {
  await request(env('SUPABASE_URL') + '/functions/v1/cleaner-mail', {
    method: 'POST',
    headers: {'X-CleanMa-Mail-Key': env('CLEANMA_INVITE_MAIL_SECRET'), 'Content-Type': 'application/json'},
    body: JSON.stringify({from: env('CLEANMA_INVITE_FROM'), to, messageId, ...message}),
  }, ['MAIL_UNCONFIGURED']);
}

async function deliverOwnerNotice(inviteId = null) {
  const leaseId = randomUUID();
  const notice = await store('claim_notice', {invite_id: inviteId, lease_id: leaseId});
  if (!notice) return 'empty';
  const payload = {invite_id: notice.id, lease_id: leaseId};
  try {
    await sendMail(notice.to, cleanerAcceptedMail(notice, inviteOrigin()), 'cleaner-accepted-' + notice.id);
  } catch {
    await store('retry_notice', payload);
    return 'retry';
  }
  await store('sent_notice', payload);
  return 'sent';
}

async function sendInvite(req, res, id) {
  let ctx;
  try { ctx = await owner(req); }
  catch { return json(res, 403, {error: 'An active owner account is required.'}); }
  if (typeof id !== 'string' || !uuid.test(id)) return json(res, 400, {error: 'Invalid employee.'});
  const path = employeeRecord(ctx.company, id);
  const [employee] = await supabaseAdmin(path + '&select=email,profile_id', undefined, 'GET');
  if (!employee) return json(res, 404, {error: 'Active employee not found.'});
  const email = employee.email?.trim().toLowerCase();
  if (!email || !emailAddress.test(email)) return json(res, 400, {error: 'Add a valid employee email address.'});
  if (!configured()) return json(res, 200, {status: 'email_unconfigured'});

  let profileId = employee.profile_id;
  if (!profileId) {
    try {
      const created = await supabaseAdmin('/auth/v1/admin/users', {
        email, email_confirm: false,
        app_metadata: {cleanma_employee_id: id, cleanma_company_id: ctx.company, cleanma_invite_required: true},
      });
      profileId = created.id;
    } catch {
      const [current] = await supabaseAdmin(path + '&select=profile_id', undefined, 'GET');
      profileId = current?.profile_id;
      if (!profileId) return json(res, 409, {error: 'Could not create the login. Check whether this email already has a CleanMa account.'});
    }
  }
  if (!uuid.test(profileId || '')) throw new Error('INVITE_ACCOUNT_UNAVAILABLE');
  const [profile] = await supabaseAdmin('/rest/v1/profiles?select=must_change_password&id=eq.' + profileId +
    '&company_id=eq.' + ctx.company + '&role=eq.cleaner&is_active=eq.true', undefined, 'GET');
  if (profile && !profile.must_change_password) return json(res, 200, {status: 'already_active'});
  if (!profile) return json(res, 409, {error: 'The linked Cleaner login is not active.'});

  const token = randomBytes(32).toString('base64url');
  const issue = await store('issue', {staff_id: id, company_id: ctx.company, profile_id: profileId,
    owner_id: ctx.user.id, email, token_hash: digest(token)});
  if (issue.status === 'already_sent' || issue.status === 'already_active') return json(res, 200, {status: issue.status});
  if (issue.status === 'sending') return json(res, 409, {error: 'An invitation is already being prepared. Try again in a moment.'});
  if (issue.status !== 'issued') return json(res, 409, {error: 'The linked login uses different details or is no longer eligible.'});
  const url = inviteOrigin() + '/api/employee-invite#token=' + token;
  await sendMail(email, cleanerInviteMail(url), 'cleaner-invite-' + issue.id);
  await store('delivered', {invite_id: issue.id});
  return json(res, 200, {status: 'sent'});
}

async function acceptInvite(res, {token, password}) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return json(res, 410, {error: expired});
  if (typeof password !== 'string' || [...password].length < 12 || Buffer.byteLength(password) > 72) {
    return json(res, 400, {error: 'Use at least 12 characters and no more than 72 bytes.'});
  }
  const invite = await store('lookup', {token_hash: digest(token)});
  if (!invite) return json(res, 410, {error: expired});
  try {
    await supabaseAdmin('/auth/v1/admin/users/' + invite.profile_id, {
      password, email_confirm: true,
      app_metadata: {cleanma_accepted_invite: invite.id, cleanma_invite_accept_attempt: randomUUID()},
    }, 'PUT');
  } catch {
    if (!await store('lookup', {token_hash: digest(token)})) return json(res, 410, {error: expired});
    return json(res, 422, {error: 'Could not set this password. Try a stronger password or try again shortly.'});
  }
  // A Zoho outage must not undo the accepted invitation. A durable notice is
  // created by the Auth transaction and can be picked up by the cron retry.
  try { if (configured()) await deliverOwnerNotice(invite.id); }
  catch { console.error('Cleaner acceptance notice pending'); }
  return json(res, 200, {status: 'accepted'});
}

async function retryNotices(req, res) {
  const secret = process.env.CRON_SECRET;
  const provided = Buffer.from(req.headers.authorization || '');
  const expected = Buffer.from('Bearer ' + (secret || ''));
  if (!secret || expected.length !== provided.length || !timingSafeEqual(expected,provided)) {
    return json(res,401,{error:'Unauthorized'});
  }
  if (process.env.VERCEL_ENV !== 'production') return json(res,200,{skipped:'Production only'});
  if (!configured()) return json(res,503,{error:'Mail configuration missing'});
  const outcomes = await Promise.all(Array.from({length: 4}, () => deliverOwnerNotice()));
  return json(res,200,{sent:outcomes.filter(value => value === 'sent').length,retry:outcomes.filter(value => value === 'retry').length});
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      if (new URL(req.url || '/', canonicalOrigin).searchParams.get('task') === 'retry-notices') return await retryNotices(req,res);
      const nonce = randomBytes(18).toString('base64');
      res.setHeader('Cache-Control','private, no-store');
      res.setHeader('Referrer-Policy','no-referrer');
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Content-Security-Policy',`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'`);
      res.setHeader('Content-Type','text/html; charset=utf-8');
      res.statusCode = 200;
      return res.end(invitePage(nonce));
    }
    if (req.method !== 'POST') return json(res,405,{error:'Method not allowed'});
    if (req.headers.origin !== inviteOrigin()) return json(res,403,{error:'Origin not allowed'});
    let input;
    try { input = await body(req); }
    catch { return json(res,400,{error:'Invalid request.'}); }
    if (input?.action === 'accept') return await acceptInvite(res,input);
    if (!input || input.action !== undefined) return json(res,400,{error:'Invalid request.'});
    return await sendInvite(req,res,input.id);
  } catch (error) {
    if (error?.message === 'MAIL_UNCONFIGURED') return json(res,200,{status:'email_unconfigured'});
    return json(res,502,{error:'CleanMa could not complete this request. Please try again.'});
  }
}
