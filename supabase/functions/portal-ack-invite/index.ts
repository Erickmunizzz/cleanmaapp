import nodemailer from "npm:nodemailer@10.6.1";
import { smtpDiagnostic, zohoHost } from "../cleaner-mail/smtp-diagnostics.ts";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const email = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+[.][a-z]{2,63}$/i;
const origins = new Set(["https://cleanmaapp.com","https://app.cleanmaapp.com","https://cleanmaapp.online"]);
const hex = (bytes: Uint8Array) => Array.from(bytes, byte => byte.toString(16).padStart(2,"0")).join("");

Deno.serve(async request => {
  const origin = request.headers.get("Origin") ?? "";
  const headers = new Headers({ "Cache-Control":"no-store", "Vary":"Origin" });
  if (origins.has(origin)) headers.set("Access-Control-Allow-Origin", origin);
  function result(status: number, message: string) { return Response.json({ message }, { status, headers }); }
  if (!origins.has(origin)) return result(403,"ORIGIN_DENIED");
  if (request.method === "OPTIONS") {
    headers.set("Access-Control-Allow-Headers","authorization, apikey, content-type, x-client-info");
    headers.set("Access-Control-Allow-Methods","POST, OPTIONS");
    return new Response(null, { status:204, headers });
  }
  if (request.method !== "POST" && request.method !== "HEAD") return result(405,"METHOD_NOT_ALLOWED");
  if (Deno.env.get("CLEANMA_PORTAL_ACK_INVITES_ENABLED") === "false") return result(503,"INVITES_UNAVAILABLE");

  const url=Deno.env.get("SUPABASE_URL") ?? "";
  const anon=Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const auth=request.headers.get("Authorization") ?? "";
  const host=zohoHost(Deno.env.get("CLEANMA_ZOHO_SMTP_HOST"));
  const user=Deno.env.get("CLEANMA_ZOHO_SMTP_USER")?.trim() ?? "";
  const pass=Deno.env.get("CLEANMA_ZOHO_SMTP_PASSWORD");
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url) || !anon || !service || !host || !email.test(user) || !pass)
    return result(503,"INVITES_UNAVAILABLE");

  if (request.method === "HEAD") return new Response(null,{status:204,headers});
  if (!/^Bearer [a-zA-Z0-9._-]{25,5000}$/.test(auth)) return result(401,"UNAUTHORIZED");

  let input: { visit?: unknown; recipient?: unknown };
  try {
    if (!request.headers.get("Content-Type")?.startsWith("application/json")) return result(415,"INVALID_INPUT");
    const reader=request.body?.getReader();
    if(!reader) return result(400,"INVALID_INPUT");
    const buffer=new Uint8Array(1500);
    let total=0;
    for (;;) {
      const part=await reader.read();
      if (part.done) break;
      if (total+part.value.length>buffer.length) { await reader.cancel(); return result(413,"INVALID_INPUT"); }
      buffer.set(part.value,total);
      total+=part.value.length;
    }
    input=JSON.parse(new TextDecoder().decode(buffer.subarray(0,total)));
  } catch { return result(400,"INVALID_INPUT"); }
  const visit=input?.visit;
  const recipient=input?.recipient;
  if (typeof visit!=="string" || !uuid.test(visit) || typeof recipient!=="string" || recipient.length>254 || !email.test(recipient))
    return result(400,"INVALID_INPUT");
  const rpc=(name: string, payload: Record<string,string>)=>fetch(url+"/rest/v1/rpc/"+name,{
    method:"POST",redirect:"error",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},
    body:JSON.stringify(payload),signal:AbortSignal.timeout(6000)
  });
  let inviteId="";
  let transport: ReturnType<typeof nodemailer.createTransport> | undefined;
  try{
    const actor=await fetch(url+"/auth/v1/user",{redirect:"error",headers:{Authorization:auth,apikey:anon},signal:AbortSignal.timeout(5000)});
    if (!actor.ok) return result(401,"UNAUTHORIZED");
    const {id}=await actor.json();
    if (typeof id!=="string" || !uuid.test(id)) return result(401,"UNAUTHORIZED");
    const proof=hex(crypto.getRandomValues(new Uint8Array(32)));
    const digest=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(proof))));
    const reserved=await rpc("cleanma_portal_ack_invite_reserve",{p_actor:id,p_visit:visit,p_recipient:recipient,p_hash:digest});
    const invite=reserved.ok ? await reserved.json() : null;
    if (!invite || !uuid.test(invite.id ?? "") || invite.recipient!==recipient)
      return result(409,"INVITE_NOT_AVAILABLE");
    inviteId=invite.id;
    const link=new URL("https://app.cleanmaapp.com/portal-acknowledgment");
    link.hash=new URLSearchParams({ invite:invite.id, proof }).toString();
    transport=nodemailer.createTransport({
      host,port:465,secure:true,auth:{user,pass},dnsTimeout:3000,connectionTimeout:3500,greetingTimeout:3500,socketTimeout:5000,
      tls:{minVersion:"TLSv1.2",servername:host,rejectUnauthorized:true},logger:false,debug:false,disableFileAccess:true,disableUrlAccess:true,
    });
    const sent=await transport.sendMail({
      from:{name:"CleanMa",address:user},to:{address:recipient,name:""},
      subject:"Acknowledge a cleaning visit",
      text:"Your cleaning provider has invited you to acknowledge receipt of a completed visit. No CleanMa account is required.\n\n"
        + link.href + "\n\nThe link expires in 24 hours and can be used once. Review the visit and confirm only if you received the service."
        + "\n\nIf you were not expecting this, you can ignore this message. Do not forward this private link.",
    });
    const destinations=sent.accepted.map(String);
    if (destinations.length!==1 || destinations[0]?.toLowerCase()!==recipient || sent.rejected.length) throw new Error("SMTP_REJECTED");
    return result(200,"ACCEPTED_BY_SMTP");
  }catch(error){
    if (inviteId) {
      try { await rpc("cleanma_portal_ack_invite_invalidate",{p_id:inviteId}); }
      catch { /* invite remains time-limited; report only the non-sensitive mail failure */ }
    }
    console.warn(JSON.stringify({ event:"portal_ack_invite_failed", category:smtpDiagnostic(error).category }));
    return result(502,"INVITE_SEND_FAILED");
  }finally{transport?.close();}
});
