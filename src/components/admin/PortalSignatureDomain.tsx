import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { createPortalIdentityClient, supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;
const canonical = "https://app.cleanmaapp.com";
const row = "min-w-0 space-y-3 rounded-xl border bg-card p-4";
const field = "mt-1 block w-full rounded-md border bg-background px-3 py-2 text-sm";
const help = "text-sm text-muted-foreground";
const uk = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", dateStyle: "medium", timeStyle: "short" });
const consent = "I acknowledge that I received the cleaning service for this visit.";
async function rpc<T>(fn: string, values: Record<string, unknown> = {}, client = db) {
  const res = await client.rpc("cleanma_portal_" + fn, values);
  if (res.error) throw res.error;
  return res.data as T;
}
type Visit = { id: string; title: string; status: string };
type Identity = { verified: boolean; acknowledged?: Record<string, string> } | null;

export function PortalVisitAcknowledgments({ token, visits }: { token: string; visits: Visit[] }) {
  const [authority, setAuthority] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const [identityClient, setIdentityClient] = useState<SupabaseClient | null>(null);
  const [selected, setSelected] = useState("");
  const cache = useQueryClient();
  const local = authority === "app.cleanmaapp.com" || authority === "cleanmaapp.com"
    || (import.meta.env.DEV && ["localhost", "127.0.0.1"].includes(authority));
  useEffect(() => { setAuthority(location.hostname); }, []);
  useEffect(() => { if (local) setIdentityClient(createPortalIdentityClient() as unknown as SupabaseClient); }, [local]);
  const key = ["portal-signature", token, revision, Boolean(identityClient)];
  const query = useQuery({
    queryKey: key, enabled: local && Boolean(identityClient),
    queryFn: () => rpc<Identity>("signature_view", { p_token: token }, identityClient ?? db),
    retry: false, refetchInterval: 30000,
  });
  const completed = visits.filter(v => v.status === "completed");
  const signed = query.data?.acknowledged ?? {};
  const open = completed.filter(v => !signed[v.id]);
  if (!completed.length || !authority) return null;

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!local || busy || !identityClient) return;
    const values = new FormData(event.currentTarget);
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await identityClient.auth.signInWithPassword({ email: String(values.get("email")).trim(), password: String(values.get("password")) });
      if (result.error || !result.data.session) throw new Error();
      const identity = await rpc<Identity>("signature_view", { p_token: token }, identityClient);
      if (!identity?.verified) setError("This account cannot acknowledge visits for this customer. Ask your cleaning provider which existing account to use.");
      else setNotice("Your customer account is verified.");
      setRevision(previous => previous + 1);
    } catch { setError("Sign-in failed or the email is not verified."); }
    finally { setBusy(false); }
  }

  async function acknowledge(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    if (!local || !identityClient || !selected || busy || !query.data?.verified || values.get("confirm") !== "on") return;
    setBusy(true); setError(""); setNotice("");
    try {
      const status = await rpc<string>("acknowledge_visit", { p_token: token, p_visit: selected, p_name: String(values.get("signer")).trim(), p_confirmed: true }, identityClient);
      if (status !== "acknowledged") throw new Error();
      form.reset(); setSelected(""); setNotice("Service acknowledgment recorded.");
      await cache.invalidateQueries({ queryKey: ["portal-signature", token] });
    } catch { setError("The acknowledgment could not be recorded. Check the link, visit and your account."); }
    finally { setBusy(false); }
  }

  return <section className={row} aria-label="Acknowledge a service visit">
    <h2 className="font-semibold">Acknowledge a service visit</h2>
    <p className={help}>Record receipt of a completed visit. This is a service acknowledgment, not a formal inspection or qualified electronic signature.</p>
    {!local ? <a className="font-medium text-primary underline" rel="noreferrer"
      href={canonical + "/client-portal?token=" + encodeURIComponent(token)}>Open secure CleanMa sign-in</a>
      : query.isPending ? <p role="status" className={help}>Checking your customer identity…</p>
      : query.isError || !query.data ? <p role="alert" className={help}>Acknowledgments are not available right now.</p>
      : query.data.verified ? <>
        {open.length ? <form className="grid gap-3 sm:max-w-md" onSubmit={event => void acknowledge(event)}>
          <label className={help}>Completed visit
            <select className={field} value={selected} onChange={e => setSelected(e.target.value)} required>
              <option value="">Choose a visit</option>
              {open.map(v => <option key={v.id} value={v.id}>{v.title}</option>)}
            </select>
          </label>
          <label className={help}>Your name <input className={field} name="signer" autoComplete="name" minLength={2} maxLength={120} required /></label>
          <label className="flex items-start gap-2 text-sm"><input className="mt-1" name="confirm" type="checkbox" required />{consent}</label>
          <Button type="submit" disabled={busy || !selected}>Record acknowledgment</Button>
        </form> : <p className={help}>All available completed visits have been acknowledged.</p>}
        <ul className="space-y-1 text-sm">{completed.filter(v => signed[v.id]).map(v =>
          <li key={v.id}>{v.title}: acknowledged {uk.format(new Date(signed[v.id]!))} UK time</li>)}</ul>
      </> : <form className="grid gap-3 sm:max-w-md" onSubmit={event => void signIn(event)}>
        <p className={help}>Use your existing verified CleanMa account for the person listed by your cleaning provider. This form does not create accounts.</p>
        <label className={help}>Email <input className={field} name="email" type="email" autoComplete="email" required /></label>
        <label className={help}>Password <input className={field} name="password" type="password" autoComplete="current-password" required /></label>
        <Button type="submit" disabled={busy}>Verify my account</Button>
      </form>}
    {notice && <p role="status" className={help}>{notice}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </section>;
}

type Acknowledgment = { visit_id: string; visit_title: string; signed_at: string; signer_name: string; customer: string };
type Domain = { hostname: string; challenge: string; active: boolean; verify_until: string | null } | null;

export function useOwnerPortalDomain(companyId: string) {
  return useQuery({ queryKey: ["portal-domain", companyId], retry: false, queryFn: () => rpc<Domain>("domain_get"), refetchInterval: 30000 });
}
export function usablePortalHostname(domain?: Domain) {
  const host = domain?.hostname ?? "";
  if (!domain?.active || !domain.verify_until || Date.parse(domain.verify_until) <= Date.now() ||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){2,}[a-z]{2,63}$/.test(host)) return null;
  return host;
}

export function OwnerPortalSignatureDomain({ companyId, customers }: { companyId: string; customers: readonly { id: string; name: string }[] }) {
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState(false);
  const [remove, setRemove] = useState(false);
  const [contactNote, setContactNote] = useState("");
  const cache = useQueryClient();
  const key = ["portal-domain", companyId];
  const domain = useOwnerPortalDomain(companyId);
  const acknowledgments = useQuery({
    queryKey: ["portal-acknowledgments", companyId, page], retry: false, refetchInterval: 30000,
    queryFn: () => rpc<Acknowledgment[]>("owner_acknowledgments", { p_page: page }),
  });
  async function save(p_hostname: string | null) {
    setBusy(true); setError("");
    try {
      if (await rpc<boolean>("domain_save", { p_hostname }) !== true) throw new Error();
      await cache.invalidateQueries({ queryKey: key }); setEdit(false); setRemove(false);
    } catch { setError("Could not save this domain. Use a custom subdomain such as portal.example.co.uk."); }
    finally { setBusy(false); }
  }
  async function saveContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true); setContactNote("");
    try {
      const ok = await rpc<boolean>("set_signer_contact", { p_customer: fields.get("customer"), p_email: String(fields.get("email")).trim() || null });
      if (!ok) throw new Error();
      form.reset(); setContactNote("Customer signing access updated. No email was sent.");
    } catch { setContactNote("Customer signing access could not be updated."); }
    finally { setBusy(false); }
  }
  const active = !domain.isError && usablePortalHostname(domain.data);
  return <div className="grid gap-4 lg:grid-cols-2">
    <section className={row} aria-label="Service acknowledgments">
      <h2 className="text-lg font-semibold">Service acknowledgments</h2>
      <p className={help}>Only the verified account you designate for a customer can acknowledge its completed visits.</p>
      {!!customers.length && <details className="rounded-lg border p-3">
        <summary className="cursor-pointer text-sm font-medium">Manage authorised customer account</summary>
        <form className="mt-2 grid gap-2" onSubmit={e => void saveContact(e)}>
          <label className={help}>Customer <select name="customer" required defaultValue="" className={field}>
            <option value="">Choose a customer</option>
            {customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
          </select></label>
          <label className={help}>Verified account email <input name="email" type="email" autoComplete="off" maxLength={254} className={field} /></label>
          <p className={help}>Use an existing account. Leave the email blank to remove authorisation for this customer.</p>
          <Button type="submit" disabled={busy}>Save signing access</Button>
          {contactNote && <p role="status" className={help}>{contactNote}</p>}
        </form>
      </details>}
      {acknowledgments.isError ? <p role="alert" className={help}>Acknowledgments could not be loaded.</p>
        : acknowledgments.isPending ? <p role="status" className={help}>Loading acknowledgments…</p>
        : !acknowledgments.data?.length ? <p className={help}>No acknowledgments on this page.</p>
        : <ul className="space-y-2 text-sm">{acknowledgments.data.slice(0,20).map(a => <li key={a.visit_id} className="rounded border p-2 break-words">
          <b>{a.visit_title}</b> · {a.customer}<br />{a.signer_name} · {uk.format(new Date(a.signed_at))} UK
        </li>)}</ul>}
      {(page>0 || (acknowledgments.data?.length ?? 0)>20) && <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Previous</Button>
        <Button size="sm" variant="outline" disabled={(acknowledgments.data?.length ?? 0)<=20} onClick={() => setPage(page + 1)}>Next</Button>
      </div>}
    </section>
    <section className={row} aria-label="Custom portal domain">
      <h2 className="text-lg font-semibold">Custom portal domain</h2>
      <p className={help}>Use a subdomain you control. Existing CleanMa links keep working. An unverified or expired domain cannot open a client link.</p>
      {domain.isError ? <p role="alert" className={help}>Domain settings could not be loaded.</p>
        : domain.isPending ? <p role="status" className={help}>Loading domain settings…</p>
        : domain.data && !edit ? <>
          <p className="break-all font-medium">{domain.data.hostname} · {active ? "Verified" : "Awaiting verification"}</p>
          <p className={help}>DNS record (TXT): <code className="break-all">{'_cleanma-portal.' + domain.data.hostname}</code></p>
          <p className={help}>TXT value: <code className="break-all">{'cleanma-portal=' + domain.data.challenge}</code></p>
          {active && domain.data.verify_until ? <p className={help}>Verification expires {uk.format(new Date(domain.data.verify_until))} UK unless renewed.</p>
            : <p className={help}>A separate secure ingress and HTTPS must be set up before this can go live.</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setEdit(true)}>Change domain</Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setRemove(true)}>Remove domain</Button>
          </div>
          {remove && <div className="space-y-2"><p className={help}>Remove this domain and stop serving new requests on it?</p>
            <Button size="sm" variant="destructive" disabled={busy} onClick={() => void save(null)}>Confirm removal</Button>
            <Button size="sm" variant="ghost" onClick={() => setRemove(false)}>Keep domain</Button>
          </div>}
        </> : <form className="space-y-2" onSubmit={e => { e.preventDefault(); void save(String(new FormData(e.currentTarget).get("host"))); }}>
          <label className={help}>Your subdomain <input className={field} name="host" placeholder="portal.example.co.uk"
            defaultValue={domain.data?.hostname ?? ""} maxLength={253} required /></label>
          <Button type="submit" disabled={busy}>Save pending domain</Button>
          {edit && <Button type="button" variant="ghost" onClick={() => setEdit(false)}>Cancel</Button>}
        </form>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
  </div>;
}
