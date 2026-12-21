import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Building2, Check, Clock3, CreditCard, IdCard, LockKeyhole, ShieldCheck } from "lucide-react";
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

const productDesign = {
  [portalSlug]: {
    title: "Branded Client Portal",
    short: "Client Portal",
    description: "Give clients one branded place to see upcoming visits and completed work.",
    price: "£29",
    cadence: "per month",
    icon: IdCard,
    features: ["Your logo and colours", "Upcoming visits and completed work", "Private links you can revoke"],
  },
  [branchSlug]: {
    title: "Advanced Multi-branch",
    short: "Multi-branch",
    description: "Manage teams and schedules across branches while keeping each manager focused on their own branch.",
    price: "£39",
    cadence: "per additional branch / month",
    icon: Building2,
    features: ["Branch-specific manager access", "Dedicated teams and schedules", "One overview across branches"],
  },
} as const;
const primaryAction = "min-h-12 rounded-xl bg-blue-700 px-5 font-semibold text-white shadow-sm hover:bg-blue-800 focus-visible:ring-blue-700";
const secondaryAction = "min-h-12 rounded-xl border-slate-300 bg-white px-5 font-semibold text-slate-900 hover:bg-slate-50 focus-visible:ring-blue-700";

function StandaloneFrame({children}: {children: ReactNode}) {
  return <div className="min-h-screen bg-slate-50 text-slate-950">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-5 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
        <a href="/" aria-label="CleanMa home" className="inline-flex min-h-10 items-center gap-2.5 rounded-lg font-bold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700">
          <img src="/favicon.png" alt="" width={32} height={32} className="size-8 rounded-lg" />
          <span className="text-lg tracking-tight">CleanMa</span>
        </a>
        <a href="/#standalone-plans" className="inline-flex min-h-10 items-center gap-2 rounded-lg px-1 text-sm font-semibold text-blue-800 hover:text-blue-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">
          <ArrowLeft className="size-4" aria-hidden="true" /> View plans
        </a>
      </div>
    </header>
    <main className="mx-auto max-w-6xl space-y-6 px-4 pb-14 pt-6 sm:px-6 sm:pt-9 lg:px-8">{children}</main>
  </div>;
}

function PlanNavigation({selected}: {selected: StandaloneExtra}) {
  return <nav aria-label="Independent CleanMa plans" className="grid max-w-xl gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm sm:grid-cols-2">
    {([portalSlug,branchSlug] as const).map(key=>{
      const p=productDesign[key], Icon=p.icon, active=selected===key;
      return <a key={key} href={standalonePath(key)} aria-current={active ? "page" : undefined}
        className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${active ? "bg-blue-50 text-blue-900 ring-1 ring-blue-200" : "text-slate-700 hover:bg-slate-50"}`}>
        <Icon className="size-4 shrink-0" aria-hidden="true" />{p.short}
        {active && <span className="ml-auto size-1.5 shrink-0 rounded-full bg-blue-700" aria-hidden="true" />}
      </a>;
    })}
  </nav>;
}

function PlanOffer({selected, expired=false, children}: {selected: StandaloneExtra; expired?: boolean; children: ReactNode}) {
  const p=productDesign[selected], Icon=p.icon;
  return <section aria-labelledby="selected-standalone-plan" className="relative grid overflow-hidden rounded-3xl border border-blue-100 bg-white shadow-sm lg:grid-cols-[1.18fr_.82fr]">
    <div className="bg-linear-to-br from-blue-50 via-white to-white p-5 sm:p-8 lg:p-10">
      <div className="flex flex-wrap items-center gap-3">
        <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-blue-700 text-white shadow-sm"><Icon className="size-6" aria-hidden="true" /></div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${expired ? "bg-amber-100 text-amber-950" : "bg-blue-100 text-blue-950"}`}>
          {expired ? "Subscription required" : "14-day free trial"}
        </span>
      </div>
      <h1 id="selected-standalone-plan" className="mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl lg:text-[42px]">{p.title}</h1>
      <p className="mt-3 max-w-lg text-base leading-relaxed text-slate-700 sm:text-lg">{p.description}</p>
      <ul className="mt-6 space-y-2.5 text-sm font-medium text-slate-800">
        {p.features.map(feature=><li key={feature} className="flex items-start gap-2.5"><span className="grid size-5 shrink-0 place-items-center rounded-md bg-blue-100 text-blue-800"><Check className="size-3.5" aria-hidden="true" /></span>{feature}</li>)}
      </ul>
    </div>
    <div className="border-t border-blue-100 bg-white p-4 sm:p-7 lg:border-l lg:border-t-0 lg:p-9">
      <div className="rounded-2xl border border-slate-200 p-5 shadow-sm sm:p-6">
        <p className="flex items-center gap-2 text-sm font-semibold text-blue-900">
          {expired ? <LockKeyhole className="size-4" aria-hidden="true" /> : <Clock3 className="size-4" aria-hidden="true" />}
          {expired ? "Restore access to this plan" : "Your price after the trial"}
        </p>
        <p className="mt-3 flex flex-wrap items-baseline gap-x-2"><strong className="text-4xl font-bold tracking-tight text-slate-950">{p.price}</strong><span className="text-sm text-slate-600">{p.cadence}</span></p>
        <div className="my-4 h-px bg-slate-200" aria-hidden="true" />
        <p className="text-sm leading-relaxed text-slate-700">
          {expired ? "A paid subscription is required to use this plan. Your access resumes once Stripe confirms payment."
                   : "No card is required to start. Access ends after 14 days unless you subscribe. You won’t be charged automatically."}
        </p>
        <div className="mt-5 grid gap-2.5">{children}</div>
        <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-slate-600">
          {expired ? <ShieldCheck className="mt-0.5 size-4 shrink-0 text-blue-700" aria-hidden="true" /> : <CreditCard className="mt-0.5 size-4 shrink-0 text-blue-700" aria-hidden="true" />}
          {expired ? "Secure Checkout by Stripe · billed in GBP" : "Independent plan · no base subscription required"}
        </p>
      </div>
    </div>
  </section>;
}

function StandaloneNotice({children}: {children: ReactNode}) {
  return <section className="max-w-2xl space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">{children}</section>;
}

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

  const sku: Product = chosen === portalSlug ? "branded_client_portal" : "advanced_multibranch";
  const status = profile?.products?.[sku];
  const selectedProduct = productDesign[chosen];
  const canAccess = chosen === portalSlug ? portalAllowed : branchAllowed;
  const quantityValid = Number.isInteger(branches) && branches >= 1 && branches <= 50;

  if (import.meta.env["VITE_CLEANMA_STANDALONE_WORKSPACE_ENABLED"] !== "true") {
    return <StandaloneFrame><StandaloneNotice><h1 className="text-xl font-semibold">Product workspace not available</h1><a className="font-semibold text-blue-800 underline" href="/planos">Back to plans</a></StandaloneNotice></StandaloneFrame>;
  }
  if (session === undefined) return <StandaloneFrame><StandaloneNotice><p role="status">Checking your session…</p></StandaloneNotice></StandaloneFrame>;
  if (!session) return <StandaloneFrame>
    <PlanNavigation selected={chosen} />
    <PlanOffer selected={chosen}>
      <Button asChild className={primaryAction}><a href={"/admin/login?"+new URLSearchParams({mode:"signup",extra:chosen})}>Create owner account <ArrowRight className="size-4" aria-hidden="true" /></a></Button>
      <Button asChild variant="outline" className={secondaryAction}><a href={"/admin/login?"+new URLSearchParams({next:standalonePath(chosen)})}>Sign in as owner</a></Button>
    </PlanOffer>
  </StandaloneFrame>;
  if (access.isPending) return <StandaloneFrame><StandaloneNotice><p role="status">Checking your subscription…</p></StandaloneNotice></StandaloneFrame>;
  if (access.isError) return <StandaloneFrame><StandaloneNotice><p role="alert">Your product access could not be verified.</p><Button className={primaryAction} onClick={() => void access.refetch()}>Try again</Button></StandaloneNotice></StandaloneFrame>;
  if (!profile) return <StandaloneFrame><StandaloneNotice><p role="alert">Sign in with a verified owner account to use this workspace.</p></StandaloneNotice></StandaloneFrame>;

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
  return <StandaloneFrame>
    <PlanNavigation selected={chosen} />
    {canAccess ? <>
      <section aria-label="Plan status" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-100 bg-linear-to-r from-blue-50 to-white p-5 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-900">{status?.state==="paid" ? "Active subscription" : "Independent plan"}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">{selectedProduct.title}</h1>
          {status?.state==="trial" && status.trialEnd && <p role="status" className="mt-2 text-sm leading-relaxed text-slate-700">
            Free trial ends {time.format(new Date(status.trialEnd))} (London time). No automatic charge.
          </p>}
        </div>
        {status?.state==="paid" && <Button type="button" variant="outline" className={secondaryAction} disabled={checkoutBusy} onClick={()=>void openBilling()}>
          {checkoutBusy ? "Opening Stripe…" : "Manage this subscription"} <ArrowRight className="size-4" aria-hidden="true" />
        </Button>}
      </section>
      {checkoutError && <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900" role="alert">{checkoutError}</p>}
      {chosen===portalSlug ? <StandalonePortal key={profile.companyId} companyId={profile.companyId} /> :
        <StandaloneBranches key={profile.companyId} additional={profile.additionalBranches} />}
    </> : status?.state==="eligible" ? <PlanOffer selected={chosen}>
      <Button type="button" className={primaryAction} disabled={starting} onClick={()=>void beginTrial()}>
        {starting ? "Starting…" : "Start free trial"} <ArrowRight className="size-4" aria-hidden="true" />
      </Button>
      {startError && <p className="text-sm text-red-800" role="alert">{startError}</p>}
    </PlanOffer> : status?.state==="expired" ? <PlanOffer selected={chosen} expired>
      {sku==="advanced_multibranch" && <label className="grid gap-1.5 text-sm font-medium text-slate-800">Additional branches
        <Input type="number" min={1} max={50} step={1} value={Number.isNaN(branches) ? "" : branches} onChange={e=>setBranches(e.target.valueAsNumber)} />
        {quantityValid && branches>1 && <span className="text-slate-600">£{branches*39} per month total</span>}
      </label>}
      <Button type="button" className={primaryAction} disabled={checkoutBusy || !quantityValid} onClick={()=>void openBilling()}>
        {checkoutBusy ? "Opening Stripe…" : "Choose plan"} <ArrowRight className="size-4" aria-hidden="true" />
      </Button>
      {checkoutError && <p className="text-sm text-red-800" role="alert">{checkoutError}</p>}
    </PlanOffer> : <StandaloneNotice><p>This product is not currently available.</p></StandaloneNotice>}
  </StandaloneFrame>;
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
