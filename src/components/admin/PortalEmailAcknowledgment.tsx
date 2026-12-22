import { useEffect, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;
const box = "min-w-0 space-y-3 rounded-xl border bg-card p-4";
const hints = "text-sm text-muted-foreground";
const field = "mt-1 block w-full rounded-md border bg-background px-3 py-2 text-sm";
type InviteStatus = { recipient: string | null; signed_at: string | null; signer_name: string | null; verification_method: "email_invite" | "account" | null; has_active_invite: boolean };
type Visit = { id: string; title: string; status: string; scheduled_date: string };
const date = new Intl.DateTimeFormat("en-GB", { dateStyle:"medium", timeStyle:"short", timeZone:"Europe/London" });

async function rpc<T>(name: string, data: Record<string, unknown>) {
  const result=await db.rpc("cleanma_portal_"+name,data);
  if (result.error) throw result.error;
  return result.data as T;
}

export function OwnerPortalEmailAcknowledgment({ companyId, visits, customers }: {
  companyId: string;
  visits: readonly (Visit & { customer_id: string })[];
  customers: readonly { id: string; name: string }[];
}) {
  const [visit,setVisit]=useState("");
  const [confirmed,setConfirmed]=useState(false);
  const [saving,setSaving]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const list=visits.filter(v=>v.status==="completed" && Number.isFinite(Date.parse(v.scheduled_date)) && Date.parse(v.scheduled_date)<=Date.now());
  const recipient=useQuery({
    queryKey:["portal-ack-invite-recipient",companyId,visit],enabled:Boolean(visit),staleTime:0,retry:false,refetchOnMount:"always",
    queryFn:()=>rpc<InviteStatus|null>("ack_invite_recipient",{p_visit:visit}),refetchInterval:30000,
  });
  async function revoke() {
    if (!visit || busy || saving) return;
    setBusy(true);setError("");setNotice("");
    try{
      if(await rpc<boolean>("ack_invite_revoke",{p_visit:visit})!==true) throw Error();
      await recipient.refetch();
      setNotice("Outstanding invitations for this visit were revoked.");
    }catch{setError("No invitation was confirmed as revoked. Refresh and try again.");}
    finally{setBusy(false);}
  }
  async function designate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target=list.find(item=>item.id===visit);
    if (!target || busy || saving) return;
    const form=event.currentTarget;
    const value=String(new FormData(form).get("address")).trim().toLowerCase();
    if(!value) return;
    setSaving(true);setConfirmed(false);setError("");setNotice("");
    try{
      if(await rpc<boolean>("set_signer_contact",{p_customer:target.customer_id,p_email:value})!==true) throw Error();
      form.reset();
      await recipient.refetch();
      setNotice("Authorised email saved. No invitation was sent.");
    }catch{setError("The authorised email could not be saved.");}
    finally{setSaving(false);}
  }
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const expected=recipient.data?.recipient;
    if (!visit || !expected || recipient.data?.signed_at || recipient.isError || !confirmed || busy) return;
    setBusy(true);setNotice("");setError("");
    try{
      const sent=await db.functions.invoke("portal-ack-invite",{body:{visit,recipient:expected}});
      if(sent.error || sent.data?.message!=="ACCEPTED_BY_SMTP") throw Error();
      setNotice("Invite accepted by the mail server. Inbox delivery has not been confirmed.");
      setConfirmed(false);
    }catch{setError("No send was confirmed. Check the authorised email and try again later. Recent repeat invites are limited.");}
    finally{setBusy(false);}
  }
  return <section className={box} aria-label="Email a service acknowledgment invitation">
    <h2 className="text-lg font-semibold">Invite a customer to acknowledge a visit</h2>
    <p className={hints}>Send a one-use link for one completed visit to the authorised customer email. No customer account is created.</p>
    {!list.length ? <p className={hints}>No completed portal visits to invite a customer to acknowledge.</p> :
      <form className="grid gap-3" onSubmit={event=>void send(event)}>
        <label className={hints}>Completed visit
          <select name="visit" value={visit} required disabled={busy} className={field} onChange={event=>{
            setVisit(event.target.value);setConfirmed(false);setNotice("");setError("");
          }}>
            <option value="">Choose a completed visit</option>
            {list.map(v=><option key={v.id} value={v.id}>{v.title} · {customers.find(c=>c.id===v.customer_id)?.name ?? "Customer"} · {date.format(new Date(v.scheduled_date))} UK</option>)}
          </select>
        </label>
        {visit && (recipient.isPending ? <p role="status" className={hints}>Checking the authorised customer email…</p>
          : recipient.isError ? <p role="alert" className={hints}>The authorised email could not be loaded.</p>
          : recipient.data?.signed_at ? <p role="status" className={hints}>Acknowledged by <strong>{recipient.data.signer_name}</strong> on {date.format(new Date(recipient.data.signed_at))} UK via {recipient.data.verification_method === "email_invite" ? "email invitation" : "verified account"}.</p>
          : recipient.data?.recipient ? <label className="flex items-start gap-2 text-sm">
            <input className="mt-1" type="checkbox" required disabled={busy} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} />
            <span>Send this invitation to <strong className="break-all">{recipient.data.recipient}</strong>.</span>
          </label> : <p className={hints}>No authorised email is set for this customer, or the visit has already been acknowledged.</p>)}
        <Button type="submit" disabled={busy || saving || !visit || !recipient.data?.recipient || Boolean(recipient.data?.signed_at) || recipient.isError || !confirmed}>{busy ? "Sending invitation…" : "Send email invitation"}</Button>
      </form>}
    {recipient.data?.has_active_invite && !recipient.data.signed_at &&
      <Button type="button" variant="outline" disabled={busy || saving} onClick={()=>void revoke()}>Revoke outstanding invitation</Button>}
    {visit && !recipient.isPending && !recipient.isError && !recipient.data?.signed_at && <details className="rounded-lg border p-3">
      <summary className="cursor-pointer text-sm font-medium">Set or change the customer's authorised email</summary>
      <form className="mt-2 space-y-2" onSubmit={event=>void designate(event)}>
        <p className={hints}>This sets the authorised signer for this customer. It does not send an email.</p>
        <label className={hints}>Customer email <input className={field} type="email" name="address" maxLength={254} required /></label>
        <Button type="submit" variant="outline" disabled={busy || saving}>Save authorised email</Button>
      </form>
    </details>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className={hints}>{notice}</p>}
  </section>;
}

export function GuestPortalEmailAcknowledgment() {
  const [credential,setCredential]=useState<{ invite: string; secret: string } | null>(null);
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [done,setDone]=useState(false);
  useEffect(()=>{
    const current=new URL(location.href);
    const canonical=current.origin==="https://app.cleanmaapp.com" || (import.meta.env.DEV && ["localhost","127.0.0.1"].includes(current.hostname));
    setReady(true);
    if(!canonical) return;
    const hash=new URLSearchParams(current.hash.slice(1));
    const invite=hash.get("invite");
    const secret=hash.get("proof");
    if(!invite || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(invite) || !secret || !/^[a-f0-9]{64}$/.test(secret)) return;
    // The browser holds the invitation credential in memory, not storage, the
    // query string, telemetry, or the query cache key. GET does not consume it.
    history.replaceState(history.state,"",current.pathname);
    setCredential({ invite, secret });
  },[]);
  const target=useQuery({
    queryKey:["portal-ack-invited-visit",credential?.invite],enabled:Boolean(credential) && !done,
    retry:false,staleTime:0,gcTime:0,refetchOnWindowFocus:false,
    queryFn:()=>rpc<Pick<Visit,"id"|"title"|"scheduled_date">|null>("ack_email_visit",{p_invite:credential?.invite,p_secret:credential?.secret}),
  });
  const visit=target.data;
  async function acknowledge(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!visit || !credential || busy) return;
    const fields=new FormData(event.currentTarget);
    if(fields.get("consent")!=="on") return;
    setBusy(true);setError("");
    try{
      if(await rpc<boolean>("ack_email_confirm",{p_invite:credential.invite,p_secret:credential.secret,p_visit:visit.id,p_name:String(fields.get("name")).trim(),p_consent:true})!==true)
        throw Error();
      setDone(true);setCredential(null);
    }catch{setError("This acknowledgment could not be recorded. Your invitation may have expired or already been used.");}
    finally{setBusy(false);}
  }
  return <main className="mx-auto max-w-xl p-5 sm:p-8">
    <section className={box} aria-label="Acknowledge the invited cleaning visit">
      <h1 className="text-xl font-semibold">Acknowledge this cleaning visit</h1>
      {done ? <p role="status" className={hints}>Service acknowledgment recorded.</p>
        : !ready || (credential && target.isPending) ? <p role="status" className={hints}>Checking your invitation…</p>
        : target.isError || !visit ? <p role="alert" className={hints}>This invitation is unavailable, expired or already used. Ask your cleaning provider for help.</p>
        : <form className="grid gap-3" onSubmit={event=>void acknowledge(event)}>
          <p className={hints}>{visit.title} · {date.format(new Date(visit.scheduled_date))} UK time</p>
          <label className={hints}>Your name<input name="name" className={field} autoComplete="name" required minLength={2} maxLength={120} /></label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="consent" required />I acknowledge that I received the cleaning service for this visit.</label>
          <p className={hints}>This records receipt of the service, not a qualified electronic signature or an inspection result.</p>
          <Button type="submit" disabled={busy}>{busy?"Recording…":"Record acknowledgment"}</Button>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </form>}
    </section>
  </main>;
}
