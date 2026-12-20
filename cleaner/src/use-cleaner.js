import {cleanerLocale, translateCleaner as tr} from "./i18n.js";
import {offlineStore,applyQueue} from './offline.js';
import {preparePhoto,readTag,readQr} from './mobile.js';
import {db,checked,gps,dayKey,withTimeout,loginError} from './supabase.js';
export function useCleaner(React){
 const [session,setSession]=React.useState(null),[workspace,setWorkspace]=React.useState(null),[loading,setLoading]=React.useState(true),[error,setError]=React.useState(''),[busy,setBusy]=React.useState(false),[notice,setNotice]=React.useState(''),[messages,setMessages]=React.useState([]),[photos,setPhotos]=React.useState([]),[absences,setAbsences]=React.useState([]),[sync,setSync]=React.useState('Connecting');
 const generation=React.useRef(0),lock=React.useRef(false),queue=React.useRef([]),flushing=React.useRef(false),identity=React.useRef(null),scanner=React.useRef(null);
 const access=React.useRef({verified:false,ends:Infinity});
 const [accessEnds,setAccessEnds]=React.useState(Infinity);
 const [mustChangePassword,setMustChangePassword]=React.useState(false);
 const [notifications,setNotifications]=React.useState([]),[pending,setPending]=React.useState(0);
 function accessExpired(){return Date.now()>=access.current.ends;}
 function clearOperations(){setWorkspace(null);setMessages([]);setPhotos([]);setAbsences([]);setNotifications([]);}
 function suspend(){access.current.verified=false;clearOperations();setError('Workspace subscription expired or cancelled. Ask your manager to renew.');}
 React.useEffect(()=>{
   const delay=accessEnds-Date.now();
   if(!Number.isFinite(delay)||delay>2147483647)return;
   const timer=setTimeout(()=>{if(accessExpired())suspend();},Math.max(0,delay));
   return()=>clearTimeout(timer);
 },[accessEnds]);
 async function flush(){if(flushing.current||!navigator.onLine||!identity.current||!access.current.verified||accessExpired())return;flushing.current=true;const user=identity.current;try{while(queue.current.length&&identity.current===user&&access.current.verified&&!accessExpired()){const q=queue.current[0];await checked(db.rpc('cleaner_set_task',{target_job:q.job,task_index:q.index,expected_item:q.expected,desired_done:q.done}));if(identity.current!==user)return;queue.current.shift();setPending(queue.current.length);const cached=offlineStore(user).read();if(cached)offlineStore(user).write(cached.workspace,queue.current)}}catch(e){setError('Pending checklist: '+e.message)}finally{flushing.current=false}}
 async function nfc(jobId,status,method="nfc"){return run(async()=>{
  if(!navigator.onLine)throw Error('Reconnect before recording attendance.');
  if(queue.current.length){await flush();if(queue.current.length)throw Error('Sync pending checklist changes first.')}
  const scan=new AbortController();
  const user=identity.current;
  const sessionGeneration=generation.current;
  scanner.current=scan;
  const ensureActiveScan=()=>{
   if(scan.signal.aborted||identity.current!==user||generation.current!==sessionGeneration)throw Error('Attendance scan cancelled.');
  };
  try{
   setNotice(method==='qr'?'Point your camera at the site QR code.':'Hold your phone near the site NFC tag.');
   const tag=await (method==='qr'?readQr(scan.signal):readTag(scan.signal));
   ensureActiveScan();
   setNotice('Getting location…');
   const coords=await gps();
   ensureActiveScan();
   if(!navigator.onLine)throw Error('Reconnect before recording attendance.');
   if(queue.current.length)throw Error('Sync pending checklist changes first.');
   await checked(db.rpc('cleaner_nfc_attendance',{target_job:jobId,tag,action:status,latitude:coords.latitude,longitude:coords.longitude}));
   setNotice('Verified attendance saved.');
  }catch(error){setNotice('');throw error;}
  finally{scan.abort();if(scanner.current===scan)scanner.current=null;}
 })}
 function discardPending(){queue.current=[];setPending(0);if(identity.current)offlineStore(identity.current).clear();void refresh()}

 React.useEffect(()=>{let active=true;withTimeout(db.auth.getSession()).then(({data})=>{if(!active)return;identity.current=data.session?.user.id||null;setSession(data.session);if(!data.session)setLoading(false)}).catch(()=>{if(active){setError('Unable to restore your session. Please try again.');setLoading(false)}});const {data}=db.auth.onAuthStateChange((event,s)=>{if(event==='TOKEN_REFRESHED'||(s&&identity.current===s.user.id)){setSession(s);return;}generation.current++;if(!s&&identity.current){try{offlineStore(identity.current).clear()}catch{}}identity.current=s?.user.id||null;access.current={verified:false,ends:Infinity};setAccessEnds(Infinity);queue.current=[];setPending(0);setNotifications([]);setSession(s);setWorkspace(null);setMustChangePassword(false);setMessages([]);setPhotos([]);setAbsences([]);setError('');if(!s)setLoading(false)});return()=>{active=false;generation.current++;data.subscription.unsubscribe();};},[]);
 const refreshing=React.useRef(false);
 async function refresh(){if(refreshing.current)return;refreshing.current=true;const g=generation.current;try{
 const user=identity.current;
 if(!user)return;
 const profile=await checked(db.from('profiles').select('must_change_password').eq('id',user).eq('role','cleaner').eq('is_active',true).maybeSingle());
 if(g!==generation.current)return;
 setMustChangePassword(Boolean(profile?.must_change_password));
 if(!profile||profile.must_change_password){
  setWorkspace(null);setMessages([]);setAbsences([]);setNotifications([]);setPhotos([]);
  queue.current=[];setPending(0);
  try{offlineStore(user).clear()}catch{}
  setError(profile?'':'Ask your manager to link your active employee record.');
  return;
 }
 const entitlement=await checked(db.rpc('current_subscription_access'));
 if(g!==generation.current)return;
 if(!entitlement?.active||entitlement.role!=='cleaner'){suspend();return;}
 const ends=entitlement.accessEndsAt==null?Infinity:Date.parse(entitlement.accessEndsAt);
 access.current={verified:true,ends:Number.isNaN(ends)?0:ends};
 setAccessEnds(access.current.ends);
 if(accessExpired()){suspend();return;}
 const data=await checked(db.rpc('cleaner_workspace'));if(g!==generation.current||accessExpired())return;setWorkspace(applyQueue(data,queue.current));try{offlineStore(data.profile.id).write(data,queue.current)}catch{setNotice('Device storage unavailable. Keep this app online.')}const company=data.profile.company_id;const values=await Promise.all([checked(db.from('messages').select('*').eq('company_id',company).or(`sender_id.eq.${data.profile.id},recipient_id.eq.${data.profile.id}`).order('created_at',{ascending:false}).limit(200)),checked(db.from('job_photo_documentation').select('*').eq('company_id',company).order('created_at',{ascending:false}).limit(500)),checked(db.from('staff_absences').select('*').eq('company_id',company).eq('staff_id',data.staff.id).order('start_date',{ascending:false}).limit(100))]);if(g!==generation.current)return;setMessages(values[0].reverse());setPhotos(values[1]);setAbsences(values[2]);const notes=await checked(db.from('notifications').select('id,title,message,is_read,created_at,sender_name').eq('company_id',company).eq('user_id',data.profile.id).order('created_at',{ascending:false}).limit(100));if(g!==generation.current)return;setNotifications(notes);if(!queue.current.length)setError('');}catch(e){if(g===generation.current){access.current.verified=false;if(e.code==='42501'&&/subscription/i.test(e.message||'')){suspend()}else{setError(loginError(e));if(e.code==='42501'){clearOperations();}}}}finally{refreshing.current=false;if(g===generation.current)setLoading(false)}}
 React.useEffect(()=>{if(!session)return;const cached=offlineStore(session.user.id).read();if(cached&&cached.workspace.profile.id===session.user.id){queue.current=cached.queue||[];setPending(queue.current.length);/* Cached tasks are applied only after the server verifies access. */}
 const update=async()=>{if(accessExpired())suspend();if(!navigator.onLine){setSync('Offline · cached data');return}await refresh();await flush()};void update();const timer=setInterval(update,10000);const offline=()=>setSync('Offline · cached data');window.addEventListener('online',update);window.addEventListener('offline',offline);window.addEventListener('focus',update);return()=>{clearInterval(timer);scanner.current?.abort();window.removeEventListener('online',update);window.removeEventListener('offline',offline);window.removeEventListener('focus',update)}},[session?.user.id]);
 React.useEffect(()=>{if(!workspace)return;const company=workspace.profile.company_id;const channel=db.channel(`cleaner-${workspace.profile.id}`);for(const table of ['jobs','messages','staff','profiles','job_photo_documentation','staff_absences','notifications'])channel.on('postgres_changes',{event:'*',schema:'public',table,filter:`company_id=eq.${company}`},()=>void refresh());channel.subscribe(status=>setSync(status==='SUBSCRIBED'?'Live':status==='CHANNEL_ERROR'?'Reconnecting':'Connecting'));return()=>{void db.removeChannel(channel)}},[workspace?.profile.id,workspace?.profile.company_id]);
 async function run(action,requiresAccess=true){if(lock.current)return;if(requiresAccess&&accessExpired()){suspend();return false;}lock.current=true;setBusy(true);setError('');try{await action();await refresh();return true}catch(e){setError(e.message);return false}finally{lock.current=false;setBusy(false)}}
 async function signIn(email,password){setLoading(true);setError('');try{const result=await checked(db.auth.signInWithPassword({email:email.trim(),password}));identity.current=result.user.id;setSession(result.session);await refresh();}catch(e){setError(loginError(e))}finally{setLoading(false)}}
 async function changePassword(password){
  return run(async()=>{
   await checked(db.auth.updateUser({password}));
   await checked(db.auth.signOut({scope:'others'}));
   setNotice('Your new password was saved.');
  },false);
 }
 async function sendCode(email){try{await checked(db.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:window.location.href}}));setNotice('Check your email for the sign-in link or code.')}catch(e){setError(e.message)}}
 async function verifyCode(email,token){try{await checked(db.auth.verifyOtp({email,token,type:'email'}))}catch(e){setError(e.message)}}
 async function attendance(jobId,status){return run(async()=>{if(!navigator.onLine)throw Error('Reconnect before recording attendance.');if(queue.current.length){await flush();if(queue.current.length)throw Error('Sync or review pending checklist changes before completing this job.')}const coords=await gps(),prefix=status==='in_progress'?'check_in':'check_out';const data=await checked(db.from('jobs').update({status,[prefix+'_latitude']:coords.latitude,[prefix+'_longitude']:coords.longitude}).eq('id',jobId).eq('staff_id',workspace.staff.id).eq('company_id',workspace.profile.company_id).select('id').single());if(data)setNotice(status==='in_progress'?'Check-in saved.':'Job completed.');})}
 async function toggle(jobId,index){if(accessExpired()){suspend();return;}try{const job=workspace.jobs.find(j=>j.id===jobId),i=Number(index);if(!job||job.status!=='in_progress')throw Error('Check in before completing tasks.');const item=job.checklist[i];if(!item)throw Error('Task no longer exists.');const change={job:jobId,index:i,expected:item,done:!item.done};const next=[...queue.current,change];const updated=applyQueue(workspace,next);offlineStore(workspace.profile.id).write(updated,next);queue.current=next;setPending(next.length);setWorkspace(updated);setNotice('Checklist saved on this device. Pending changes sync when online.');await flush();if(navigator.onLine)await refresh()}catch(e){setError(e.message)}}
 async function sendMessage(recipient,body){return run(async()=>{if(!body.trim())throw Error('Enter a message.');await checked(db.from('messages').insert({company_id:workspace.profile.company_id,sender_id:workspace.profile.id,recipient_id:recipient,body:body.trim()}))})}
 async function incident(jobId,type,description){return run(async()=>{if(!description.trim())throw Error('Describe the incident.');await checked(db.from('incidents').insert({company_id:workspace.profile.company_id,reported_by:workspace.profile.id,job_id:jobId||null,type,description:description.trim()}));setNotice('Incident sent to your manager.')})}
 async function upload(jobId,file,caption){return run(async()=>{if(!navigator.onLine)throw Error('Reconnect to upload photos. Keep the original photo on your device.');setNotice('Preparing photo…');file=await preparePhoto(file);setNotice('Uploading photo…');const path=`${workspace.profile.company_id}/${jobId}/${workspace.profile.id}/${crypto.randomUUID()}`;await checked(db.storage.from('cleaner-proofs').upload(path,file,{contentType:file.type}));try{await checked(db.from('job_photo_documentation').insert({company_id:workspace.profile.company_id,job_id:jobId,created_by:workspace.profile.id,photo_url:`cleaner-proofs/${path}`,caption}))}catch(e){await db.storage.from('cleaner-proofs').remove([path]);throw e}setNotice('Photo saved securely.');})}
 async function absence(values){return run(async()=>{await checked(db.from('staff_absences').insert({...values,company_id:workspace.profile.company_id,staff_id:workspace.staff.id,status:'pending'}));setNotice('Time-off request sent.')})}
 const jobs=(workspace?.jobs||[]).map(j=>({...j,time:new Date(j.scheduled_date).toLocaleTimeString(cleanerLocale(),{hour:'2-digit',minute:'2-digit',timeZone:'Europe/London'}),site:j.customer||j.title,address:j.address||tr("Address not provided"),fullAddress:j.address||'',duration:`${((j.duration_minutes||0)/60).toFixed(1)}h`,pay:null,status:j.status==='completed'?'COMPLETED':j.status==='in_progress'?'IN_PROGRESS':j.status==='scheduled'?'UPCOMING':String(j.status||'unknown').toUpperCase(),contactName:j.contact_name||tr("Not provided"),contactPhone:j.contact_phone||'',doorCode:tr("Ask your manager"),materials:j.notes||tr("No instructions recorded"),distance:tr("Distance unavailable"),logo:String(j.customer||j.title||tr("Job")).slice(0,1),tasks:(Array.isArray(j.checklist)?j.checklist:[]).map((t,i)=>({id:String(i),label:t?.label||tr("Task"),detail:'',done:Boolean(t?.done)}))}));
 const hours=period=>(workspace?.jobs||[]).filter(j=>j.check_in_at&&j.check_out_at&&dayKey(j.check_out_at)>=period).reduce((sum,j)=>sum+Math.max(0,(new Date(j.check_out_at)-new Date(j.check_in_at))/3600000),0).toFixed(1);
 const today=dayKey(new Date()),week=new Date(today+'T12:00:00Z');week.setUTCDate(week.getUTCDate()-((week.getUTCDay()+6)%7)); const visitsWeek=jobs.filter(j=>j.check_out_at&&dayKey(j.check_out_at)>=dayKey(week)&&dayKey(j.check_out_at)<=today).length; const hour=Number(new Intl.DateTimeFormat('en-GB',{hour:'numeric',hourCycle:'h23',timeZone:'Europe/London'}).format(new Date())); const greeting=hour<12?tr("Good morning"):hour<18?tr("Good afternoon"):tr("Good evening");
 return {quickReport:(issue,note)=>run(async()=>{await checked(db.rpc("cleaner_quick_alert",{issue,note}));setNotice("Alert sent to your manager.")}),greeting,visitsWeek,session,workspace,jobs,notifications,pending,discardPending,nfc,cancelNfc:()=>scanner.current?.abort(),markRead:id=>run(()=>checked(db.from('notifications').update({is_read:true}).eq('id',id).eq('user_id',workspace.profile.id))),loading,error,busy,notice,sync,mustChangePassword,changePassword,messages,photos,absences,refresh,signIn,sendCode,verifyCode,attendance,toggle,sendMessage,incident,upload,absence,signOut:async()=>{if(identity.current)offlineStore(identity.current).clear();queue.current=[];await db.auth.signOut()},today,hoursToday:hours(today),hoursWeek:hours(dayKey(week)),hoursMonth:hours(today.slice(0,7)+'-01'),name:/friend\s*tester|roy+a+l+l?\s*store/i.test(workspace?.profile.name||'')?'Cleaner':workspace?.profile.name||'Cleaner'};
}
