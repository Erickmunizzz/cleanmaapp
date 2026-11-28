const escape = value => String(value).replace(/[&<>"']/g,
  char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);

const format = (subject, lines, label, url, tail = []) => ({
  subject,
  text: [...lines, '', label + ': ' + url, '', ...tail].join('\n'),
  html: '<main style="font-family:Arial,sans-serif;color:#172033;line-height:1.5">' +
    lines.map(line => '<p>' + escape(line) + '</p>').join('') +
    '<p><a style="background:#1d4ed8;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none" href="' +
    escape(url) + '">' + escape(label) + '</a></p>' +
    tail.filter(Boolean).map(line => '<p>' + escape(line) + '</p>').join('') + '</main>',
});

export function cleanerInviteMail(url) {
  return format('Your invitation to CleanMa',
    ['You’ve been invited to join your team on CleanMa.', 'Create your own password using the button below. This link can be used once and expires in 24 hours.'],
    'Create my password', url, [
      'If you weren’t expecting this invitation, you can ignore this email.',
      'After setting your password, sign in to CleanMa Cleaner: ' + new URL('/cleaner.html', url).href,
      '',
      'Optional: add CleanMa to your home screen. On iPhone, open CleanMa in Safari and tap Share → Add to Home Screen. On Android, open CleanMa in Chrome and tap ⋮ → Install or Add to Home screen.',
    ]);
}

export function cleanerAcceptedMail({name, email, staff_id}, site = 'https://cleanmaapp.com') {
  return format('Your cleaner accepted their CleanMa invitation',
    [name + ' (' + email + ') accepted their invitation and created a password for CleanMa.'],
    'View in Staff', site + '/admin/employees?q=' + encodeURIComponent(staff_id));
}

export function invitePage(nonce) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Create your password | CleanMa</title>
<style nonce="${nonce}">body{margin:0;background:#f1f5f9;color:#172033;font:16px system-ui,sans-serif}main{box-sizing:border-box;max-width:440px;margin:9vh auto;padding:28px;background:white;border:1px solid #e2e8f0;border-radius:20px}h1{line-height:1.15}label{display:block;margin:16px 0}input,button{box-sizing:border-box;padding:12px;font:inherit;width:100%;border-radius:8px;border:1px solid #94a3b8}button{background:#1d4ed8;color:white;font-weight:bold;border:0;cursor:pointer}button:disabled{opacity:.6}[hidden]{display:none}@media(max-width:470px){main{margin:16px}}</style>
</head><body><main><strong>CleanMa Cleaner</strong><h1>Create your password</h1>
<p id="status" role="status" aria-live="polite">This invitation is valid once for 24 hours.</p>
<form id="setup" hidden>
<label>New password <input name="password" type="password" autocomplete="new-password" required minlength="12" maxlength="72"></label>
<label>Confirm password <input name="confirmation" type="password" autocomplete="new-password" required minlength="12" maxlength="72"></label>
<button>Create password</button></form>
<p><a href="/cleaner.html">Open CleanMa Cleaner sign-in</a></p>
<noscript>Turn on JavaScript to create your password.</noscript></main>
<script nonce="${nonce}">
const form=document.getElementById('setup'), status=document.getElementById('status'), button=form.querySelector('button');
let token=new URLSearchParams(location.hash.slice(1)).get('token')||'';
if(location.hash) history.replaceState(null,'',location.pathname);
if(/^[A-Za-z0-9_-]{43}$/.test(token)) form.hidden=false;
else status.textContent='Open the original invitation link or ask your manager for a new one.';
form.addEventListener('submit',async event=>{
  event.preventDefault();
  const fields=new FormData(form), password=fields.get('password');
  if(password!==fields.get('confirmation')){status.textContent='Passwords do not match.';return;}
  if(new TextEncoder().encode(password).length>72){status.textContent='Use a shorter password (up to 72 bytes).';return;}
  button.disabled=true;
  try {
    const response=await fetch(location.pathname,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'accept',token,password}),cache:'no-store'});
    const result=await response.json();
    if(response.ok){token='';form.reset();form.hidden=true;status.textContent='Password created. You can now sign in with your email and new password.';}
    else {status.textContent=result.error||'Could not create your password. Please try again.';if(response.status===410){token='';form.reset();form.hidden=true;}}
  }catch{status.textContent='Could not reach CleanMa. Please try again.';}
  finally{button.disabled=false;}
});
</script></body></html>`;
}
