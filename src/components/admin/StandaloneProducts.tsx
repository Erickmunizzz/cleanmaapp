import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAdminSession } from "./AdminSession";
import { OwnerBranches } from "./Branches";
import { ClientPortalBrandingSettings } from "./ClientPortalBrandingSettings";
import { supabase } from "@/integrations/supabase/client";
import { standalonePath, type StandaloneExtra } from "@/lib/owner-signup";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type PlanAccess = { state: "eligible" | "trial" | "expired" | "paid" | "unavailable"; trialEnd: string | null };
type Access = { companyId: string; brandedClientPortal: boolean; additionalBranches: number; products: Record<Product, PlanAccess> };
type Product = "branded_client_portal" | "advanced_multibranch";
type Portal = {
  customers: { id: string; name: string }[];
  visits: { id: string; customer_id: string; title: string; scheduled_date: string; status: "scheduled" | "completed" }[];
  links: { id: string; client_id: string; expires_at: string }[];
};

const card = "space-y-4 rounded-xl border border-border bg-card p-5";
const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", dateStyle: "medium", timeStyle: "short" });
const portalSlug = "branded-client-portal";
const branchSlug = "advanced-multi-branch";

async function rpc<T>(name: string, args?: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(name as never, args as never);
  if (error) throw new Error(error.message);
  return data as T;
}

export function StandaloneProducts() {
  const session = useAdminSession();
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const [checkoutBusy,setCheckoutBusy]=useState(false);
  const [checkoutError,setCheckoutError]=useState("");
  const [branches,setBranches]=useState(1);
  const access = useQuery({
    queryKey: ["standalone-products", session?.user.id],
    enabled: Boolean(session),
    queryFn: () => rpc<Access | null>("current_cleanma_standalone_products"),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const current = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search).get("extra");
  const profile = access.data;
  const branchAllowed = Number.isInteger(profile?.additionalBranches) && (profile?.additionalBranches ?? 0) > 0;
  const portalAllowed = profile?.brandedClientPortal === true;
  const chosen = current === portalSlug || current === branchSlug ? current : !branchAllowed || portalAllowed ? portalSlug : branchSlug;

  if (import.meta.env["VITE_CLEANMA_STANDALONE_WORKSPACE_ENABLED"] !== "true") {
    return <main className="mx-auto max-w-3xl space-y-3 p-6"><h1 className="text-xl">Product workspace not available</h1><a className="underline" href="/planos">Back to plans</a></main>;
  }
  if (session === undefined) return <main className="p-6" role="status">Checking your session…</main>;
  if (!session) return <main className="mx-auto max-w-xl space-y-4 p-6">
    <h1 className="text-2xl font-bold">Start your 14-day free trial</h1>
    <p>No card required. Sign in or create a CleanMa owner account to get started.</p>
    <p><a className="underline" href={"/admin/login?"+new URLSearchParams({mode:"signup",extra:chosen})}>Create owner account</a></p>
    <p><a className="underline" href={"/admin/login?"+new URLSearchParams({next:standalonePath(chosen)})}>Sign in as owner</a></p>
  </main>;
  if (access.isPending) return <main className="p-6" role="status">Checking your subscription…</main>;
  if (access.isError) return <main className="space-y-3 p-6"><p role="alert">Your product access could not be verified.</p><Button onClick={() => void access.refetch()}>Try again</Button></main>;
  if (!profile) return <main className="p-6" role="alert">Sign in with a verified owner account to use this workspace.</main>;

  function planLink(extra: StandaloneExtra, title: string) {
    const target = standalonePath(extra);
    return <a className="underline" aria-current={chosen===extra ? "page" : undefined} href={target}>{title}</a>;
  }
  const sku: Product = chosen === portalSlug ? "branded_client_portal" : "advanced_multibranch";
  const status = profile.products?.[sku];
  const price = sku==="branded_client_portal" ? "£29 a month" : "£39 a month per additional branch";
  async function openBilling() {
    if (checkoutBusy || !session || !["expired","paid"].includes(status?.state ?? "")) return;
    setCheckoutBusy(true); setCheckoutError("");
    try {
      const {data}=await supabase.auth.getSession();
      if (!data.session?.access_token) throw new Error();
      const response=await fetch("/api/standalone-billing",{
        method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+data.session.access_token},
        body:JSON.stringify({product:sku,...(status?.state==="paid" ? {action:"manage"} : {}),quantity:sku==="branded_client_portal" ? 1 : status?.state==="paid" ? profile?.additionalBranches : branches}),
      });
      const answer=await response.json();
      if (!response.ok || typeof answer.url!=="string") throw new Error();
      const url=new URL(answer.url);
      if (!["https://checkout.stripe.com","https://billing.stripe.com"].includes(url.origin) || url.username || url.password) throw new Error();
      window.location.assign(url.href);
    } catch { setCheckoutError("Billing could not be opened. Please try again shortly."); }
    finally {setCheckoutBusy(false);}
  }
  async function beginTrial() {
    if (starting) return;
    setStarting(true); setStartError("");
    try {
      await rpc("cleanma_standalone_start_trial", {sku});
      await access.refetch();
    } catch { setStartError("The trial could not be started. Please try again."); }
    finally { setStarting(false); }
  }
  return <main className="mx-auto max-w-5xl space-y-6 p-5 md:p-8">
    <header className="space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">CleanMa</p>
      <h1 className="text-3xl font-bold">Product workspace</h1>
      <nav aria-label="Independent products" className="flex flex-wrap gap-4 text-sm">
        {planLink(portalSlug,"Branded Client Portal")}
        {planLink(branchSlug,"Advanced Multi-branch")}
        <a className="underline" href="/planos">Billing</a>
      </nav>
    </header>
    {checkoutError && <p role="alert">{checkoutError}</p>}
    {status?.state==="paid" && <Button type="button" variant="outline" disabled={checkoutBusy} onClick={()=>void openBilling()}>Manage this subscription</Button>}
    {status?.state==="trial" && status.trialEnd && <p role="status" className={card}>
      Your free trial ends {time.format(new Date(status.trialEnd))} (London time). You will not be charged automatically.
    </p>}
    {chosen===portalSlug && portalAllowed ? <StandalonePortal key={profile.companyId} companyId={profile.companyId} /> :
      chosen===branchSlug && branchAllowed ? <StandaloneBranches key={profile.companyId} additional={profile.additionalBranches} /> :
      <section className={card}>
        {status?.state==="eligible" ? <>
          <h2 className="text-xl font-semibold">Try it free for 14 days</h2>
          <p>No card required. After 14 days, keep access by choosing to subscribe for {price}.</p>
          <Button type="button" disabled={starting} onClick={()=>void beginTrial()}>{starting ? "Starting…" : "Start free trial"}</Button>
          {startError && <p role="alert">{startError}</p>}
        </> : status?.state==="expired" ? <>
          <h2 className="text-xl font-semibold">Choose a subscription</h2>
          <p>To access this product again, subscribe for {price}. You have not been charged automatically.</p>
          {sku==="advanced_multibranch" && <label className="block text-sm">Additional branches
            <Input type="number" min={1} max={50} step={1} value={branches} onChange={e=>setBranches(e.target.valueAsNumber)} />
          </label>}
          <Button type="button" disabled={checkoutBusy || !Number.isInteger(branches) || branches<1 || branches>50} onClick={()=>void openBilling()}>Choose plan</Button>
        </> : <p>This product is not currently available.</p>}
      </section>}
  </main>;
}

function RegisterRecord({ product, kind, onSaved }: { product: Product; kind: "customer" | "staff"; onSaved(): void }) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [saved,setSaved] = useState(false);
  const label = kind==="customer" ? "Customer name" : "Staff member name";
  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form=event.currentTarget;
    setBusy(true); setError(""); setSaved(false);
    try {
      await rpc("cleanma_standalone_register_record",{ product,record_kind:kind,display_name:new FormData(form).get("name") });
      form.reset(); setSaved(true); onSaved();
    } catch { setError("This record could not be added. Check your access and try again."); } finally { setBusy(false); }
  }
  return <form className="space-y-2" onSubmit={event=>void register(event)}>
    <label className="block text-sm">{label}<Input name="name" required minLength={1} maxLength={120}/></label>
    <Button type="submit" disabled={busy}>Add {kind==="customer" ? "customer" : "staff member"}</Button>
    {kind==="staff" && <p className="text-sm text-muted-foreground">This adds a roster entry only. No invite or Cleaner app account is created.</p>}
    {saved && <p role="status">Saved.</p>}
    {error && <p role="alert">{error}</p>}
  </form>;
}

function StandaloneBranches({ additional }: { additional: number }) {
  const [revision,setRevision] = useState(0);
  const refresh=()=>setRevision(value=>value+1);
  return <>
    <section className={card}>
      <h2 className="text-xl font-semibold">Branch setup</h2>
      <p>Manage one primary branch and {additional} additional {additional===1 ? "branch" : "branches"}. Add your customers and staff here before assigning them to a branch and team.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <RegisterRecord product="advanced_multibranch" kind="customer" onSaved={refresh} />
        <RegisterRecord product="advanced_multibranch" kind="staff" onSaved={refresh} />
      </div>
    </section>
    <OwnerBranches key={revision} standalone />
  </>;
}

function StandalonePortal({companyId}: {companyId: string}) {
  const cache = useQueryClient();
  const key = ["standalone-portal",companyId];
  const portal = useQuery({queryKey:key,queryFn:()=>rpc<Portal>("cleanma_standalone_portal_overview")});
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [link,setLink] = useState("");
  const [status,setStatus] = useState("");
  const recheck = () => { void cache.invalidateQueries({queryKey:key}); };
  async function perform(action:()=>Promise<void>) {
    if(busy) return;
    setBusy(true); setError(""); setStatus("");
    try { await action(); recheck(); } catch { setError("This change could not be saved. Check your access and try again."); } finally { setBusy(false); }
  }
  function CustomerSelect({label}: {label: string}) {
    return <label className="block text-sm">{label}
      <select className="block h-10 w-full rounded-md border border-input bg-background px-3" name="customer" required defaultValue="">
        <option value="">Choose a customer…</option>
        {portal.data?.customers.map(customer=><option key={customer.id} value={customer.id}>{customer.name}</option>)}
      </select>
    </label>;
  }
  const name = (id: string) => portal.data?.customers.find(customer=>customer.id===id)?.name ?? "Customer";
  return <section className="space-y-5">
    <h2 className="text-2xl font-bold">Branded Client Portal</h2>
    <ClientPortalBrandingSettings key={companyId} companyId={companyId} />
    <div className={card}>
      <h3 className="text-xl font-semibold">Add a customer</h3>
      <RegisterRecord product="branded_client_portal" kind="customer" onSaved={recheck} />
    </div>
    {portal.isPending && <p role="status">Loading portal records…</p>}
    {(portal.isError || error) && <p role="alert">{error || "Portal records could not be read."}</p>}
    {status && <p role="status">{status}</p>}
    {!!portal.data?.customers.length && <div className="grid gap-4 md:grid-cols-2">
      <form className={card} onSubmit={event=>{
        event.preventDefault();
        const form=event.currentTarget;
        const v=new FormData(form);
        const instant=new Date(String(v.get("starts")));
        if (!Number.isFinite(instant.getTime())) { setError("Choose a valid visit date."); return; }
        void perform(async()=>{
          await rpc("cleanma_standalone_portal_add_visit",{customer:v.get("customer"),visit_title:v.get("title"),visit_time:instant.toISOString()});
          form.reset(); setStatus("Visit added.");
        });
      }}>
        <h3 className="text-xl font-semibold">Add a client visit</h3>
        <p className="text-sm text-muted-foreground">This adds a record to the portal only, not a Cleaner shift.</p>
        <CustomerSelect label="Visit customer" />
        <label className="block text-sm">Title<Input name="title" required maxLength={160} /></label>
        <label className="block text-sm">Date and time (this device’s time zone)<Input name="starts" type="datetime-local" required /></label>
        <Button disabled={busy}>Add visit</Button>
      </form>
      <form className={card} onSubmit={event=>{
        event.preventDefault();
        const customer=new FormData(event.currentTarget).get("customer");
        void perform(async()=>{
          const token=await rpc<string>("cleanma_standalone_portal_issue_link",{customer});
          const url=new URL("/client-portal",window.location.origin);
          url.searchParams.set("token",token);
          setLink(url.href); setStatus("Link created.");
        });
      }}>
        <h3 className="text-xl font-semibold">Share the portal</h3>
        <p className="text-sm text-muted-foreground">Links expire after seven days. Share only with the intended customer.</p>
        <CustomerSelect label="Portal link customer" />
        <Button disabled={busy}>Create access link</Button>
        {link && <label className="block text-sm">New access link<Input value={link} readOnly onFocus={event=>event.currentTarget.select()} /></label>}
      </form>
    </div>}
    {!!portal.data?.visits.length && <section className={card}><h3 className="text-xl font-semibold">Latest client visits</h3>
      <ul className="space-y-2">{portal.data.visits.map(visit=><li key={visit.id} className="flex flex-wrap items-center gap-2 text-sm">
        <span>{name(visit.customer_id)} · {visit.title} · {time.format(new Date(visit.scheduled_date))} · {visit.status}</span>
        {visit.status==="scheduled" && Date.parse(visit.scheduled_date)<=Date.now() && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={()=>void perform(async()=>{
          if(!await rpc<boolean>("cleanma_standalone_portal_complete_visit",{visit:visit.id})) throw new Error("Not completed");
          setStatus("Visit completed.");
        })}>Mark completed</Button>}
      </li>)}</ul>
    </section>}
    {!!portal.data?.links.length && <section className={card}><h3 className="text-xl font-semibold">Active links</h3>
      <ul className="space-y-2">{portal.data.links.map(row=><li key={row.id} className="flex flex-wrap items-center gap-2 text-sm">
        <span>{name(row.client_id)} · Expires {time.format(new Date(row.expires_at))}</span>
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={()=>void perform(async()=>{
          if(!await rpc<boolean>("cleanma_standalone_portal_revoke_link",{link:row.id})) throw new Error("Not revoked");
          setLink(""); setStatus("Link revoked.");
        })}>Revoke access</Button>
      </li>)}</ul>
    </section>}
  </section>;
}
