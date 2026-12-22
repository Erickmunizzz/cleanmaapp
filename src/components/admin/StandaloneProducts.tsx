import { OwnerPortalEmailAcknowledgment } from "./PortalEmailAcknowledgment";
import { BranchFinancials } from "./BranchFinancials";
import { BranchControlCentre } from "./BranchControlCentre";
import { OwnerPortalSignatureDomain, usablePortalHostname, useOwnerPortalDomain } from "./PortalSignatureDomain";
import { PortalDeliverySettings } from "./PortalDeliverySettings";
import { OwnerPortalVisitPhotos } from "./PortalVisitPhotos";
import { OwnerPortalDocuments } from "./PortalDocumentCentre";
import { OwnerPortalInvoiceSharing } from "./PortalInvoiceHistory";
import { StandaloneClientInbox } from "./StandaloneClientInteractions";
import { makePrintableVisits } from "@/lib/standalone-visit-summaries";
import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Building2, CalendarDays, Check, Clock3, CreditCard, IdCard, Link2, LockKeyhole, Palette, ShieldCheck, UsersRound } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAdminSession } from "./AdminSession";
import { ScheduledReportSettings } from "./ScheduledReportSettings";
import { OwnerBranches } from "./Branches";
import { ProfessionalServices } from "./ProfessionalServices";
import { ClientPortalBrandingSettings } from "./ClientPortalBrandingSettings";
import { cleanMaPortalOrigin, PortalUrlName } from "./PortalUrlName";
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

const card = "min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6";
const input = "min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";
const quiet = "text-sm leading-relaxed text-slate-600";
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
    features: ["Show before-and-after photos in your own branded portal", "Share recorded proof of service and download monthly visit PDFs in seconds", "Collect feedback and requests in one client inbox", "Keep documents and visits behind revocable customer links"],
    overview: "Keep your clients informed without sending the same update twice.",
    steps: [
      { label: "Brand your portal", detail: "Add your logo and choose your colours.", href: "#portal-branding", icon: Palette },
      { label: "Add a client visit", detail: "Choose a customer and put their next visit on the portal.", href: "#portal-visit-tools", icon: CalendarDays },
      { label: "Share the portal", detail: "Create a private link for that customer.", href: "#portal-share", icon: Link2 },
    ],
  },
  [branchSlug]: {
    title: "Advanced Multi-branch",
    short: "Multi-branch",
    description: "Manage teams and schedules across branches while keeping each manager focused on their own branch.",
    price: "£39",
    cadence: "per additional branch / month",
    icon: Building2,
    features: ["Compare branches from one dashboard", "Spot missed check-ins and find available cover", "Track labour costs, budgets and reviewed branch margins", "Give every manager access only to assigned branches"],
    overview: "Plan work by branch and see what your teams have coming up.",
    steps: [
      { label: "Add people and clients", detail: "Build your branch roster and customer list.", href: "#branch-setup", icon: UsersRound },
      { label: "Set up your branches", detail: "Create teams and assign branch managers.", href: "#branch-workspace", icon: Building2 },
      { label: "Review the upcoming week", detail: "See scheduled visits and hours for the selected branch.", href: "#branch-schedule", icon: CalendarDays },
    ],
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

function PlanExample({selected}: { selected: StandaloneExtra }) {
  const portal = selected === portalSlug;
  return <div className="mt-6 max-w-md rounded-2xl border border-blue-100 bg-white/90 p-4 shadow-sm sm:p-5">
    <p className="text-xs font-semibold uppercase tracking-wider text-blue-800">Example workspace</p>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-950">{portal ? "Riverside Office" : "Manchester branch"}</p>
        <p className="mt-0.5 text-xs text-slate-600">{portal ? "Office clean · Tuesday, 09:00" : "2 teams · 6 upcoming visits"}</p>
      </div>
      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-900">
        {portal ? "Scheduled" : "Branch overview"}
      </span>
    </div>
    <p className="mt-3 text-xs leading-relaxed text-slate-600">
      {portal ? "Show a customer their own published visits, under your own branding."
        : "Organise your customers, cleaners and visits around the branches they belong to."}
    </p>
  </div>;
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
      <ul className="mt-5 space-y-2.5 text-sm font-medium text-slate-800">
        {p.features.map(feature=><li key={feature} className="flex items-start gap-2.5"><span className="grid size-5 shrink-0 place-items-center rounded-md bg-blue-100 text-blue-800"><Check className="size-3.5" aria-hidden="true" /></span>{feature}</li>)}
      </ul>
      <PlanExample selected={selected} />
    </div>
    <div className="border-t border-blue-100 bg-white p-4 sm:p-7 lg:border-l lg:border-t-0 lg:p-9">
      <div className="rounded-2xl border border-slate-200 p-5 shadow-sm sm:p-6">
        <p className="flex items-center gap-2 text-sm font-semibold text-blue-900">
          {expired ? <LockKeyhole className="size-4" aria-hidden="true" /> : <Clock3 className="size-4" aria-hidden="true" />}
          {expired ? "Restore access to this plan" : "Your price after the trial"}
        </p>
        <p className="mt-3 flex flex-wrap items-baseline gap-x-2"><strong className="text-4xl font-bold tracking-tight text-slate-950">{p.price}</strong><span className="text-sm text-slate-600">{p.cadence}</span></p>
        <div className="my-4 h-px bg-slate-200" aria-hidden="true" />
        {expired ? <div className="rounded-xl bg-amber-50 p-3 text-sm leading-relaxed text-amber-950">
          <p className="font-semibold">Your trial has ended</p>
          <p className="mt-1">You haven’t been charged for the trial. Subscribe to restore access once Stripe confirms payment.</p>
        </div> : <p className="text-sm leading-relaxed text-slate-700">
          No card is required to start. Access ends after 14 days unless you subscribe. You won’t be charged automatically.
        </p>}
        <div className="mt-5 grid gap-2.5">{children}</div>
        <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-slate-600">
          {expired ? <ShieldCheck className="mt-0.5 size-4 shrink-0 text-blue-700" aria-hidden="true" /> : <CreditCard className="mt-0.5 size-4 shrink-0 text-blue-700" aria-hidden="true" />}
          {expired ? "Secure Checkout by Stripe · billed in GBP" : "Independent plan · no base subscription required"}
        </p>
      </div>
    </div>
  </section>;
}

function WorkspaceHeader({ selected, status, children }: { selected: StandaloneExtra; status: PlanAccess | undefined; children?: ReactNode }) {
  const p = productDesign[selected], Icon = p.icon;
  const end = status?.trialEnd ? new Date(status.trialEnd) : null;
  return <header className="relative overflow-hidden rounded-3xl bg-linear-to-br from-blue-950 via-blue-900 to-blue-800 p-5 text-white shadow-sm sm:p-8">
    <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 size-56 rounded-full border border-white/15 bg-white/5" />
    <div className="relative flex flex-wrap items-start justify-between gap-5">
      <div className="min-w-0 flex-1 basis-[15rem]">
        <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-white">
          <Icon className="size-4 shrink-0" aria-hidden="true" />
          {status?.state === "paid" ? "Active subscription" : status?.state === "trial" ? "Trial active" : "Independent plan"}
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{p.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-blue-100 sm:text-base">{p.overview}</p>
        {status?.state === "trial" && <p role="status" className="mt-4 w-fit rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-sm leading-relaxed text-white">
          {end && Number.isFinite(end.getTime()) ? <>Free trial ends <time dateTime={end.toISOString()}>{time.format(end)}</time> (London time). </> : null}No automatic charge.
        </p>}
      </div>
      {children}
    </div>
  </header>;
}

function WorkspaceGuide({ selected }: { selected: StandaloneExtra }) {
  return <section aria-label="Workspace quick start" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
    <h2 className="mb-3 text-base font-semibold text-slate-950">Quick start</h2>
    <ol className="grid gap-2 sm:grid-cols-3">
      {productDesign[selected].steps.map(({ label, detail, href, icon: Icon }, index) => <li key={href} className="min-w-0">
        <a href={href} className="flex h-full min-h-16 items-start gap-2.5 rounded-xl border border-slate-200 p-3 hover:border-blue-300 hover:bg-blue-50/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-800"><Icon className="size-4" aria-hidden="true" /></span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-slate-950">{index + 1}. {label}</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-slate-600">{detail}</span>
          </span>
        </a>
      </li>)}
    </ol>
  </section>;
}

function StandaloneNotice({children}: {children: ReactNode}) {
  return <section className="max-w-2xl space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">{children}</section>;
}

function CustomerSelect({ label, customers }: { label: string; customers: Portal["customers"] }) {
  return <label className="block space-y-1 text-sm font-medium"><span>{label}</span>
    <select className={input} name="customer" required defaultValue="">
      <option value="">Choose a customer…</option>
      {customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
    </select>
  </label>;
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
    if (starting || status?.state !== "eligible" || !session?.access_token) return;
    setStarting(true); setStartError("");
    try {
      const response = await fetch("/api/standalone-billing", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer "+session.access_token },
        body: JSON.stringify({ action: "start_trial", sku }),
      });
      if (!response.ok) {
        setStartError(response.status === 401 || response.status === 403
          ? "Verify your owner account and sign in again to start this trial."
          : "The trial could not be started. Please try again.");
        return;
      }
      // Welcome mail is independent of entitlement: refresh even if it was not sent.
      await access.refetch();
    } catch { setStartError("The trial could not be verified. Please refresh the page and try again."); }
    finally { setStarting(false); }
  }
  return <StandaloneFrame>
    <PlanNavigation selected={chosen} />
    {canAccess ? <>
      <WorkspaceHeader selected={chosen} status={status}>
        {status?.state === "paid" && <Button type="button" variant="outline" className={secondaryAction} disabled={checkoutBusy} onClick={()=>void openBilling()}>
          {checkoutBusy ? "Opening Stripe…" : "Manage this subscription"} <ArrowRight className="size-4" aria-hidden="true" />
        </Button>}
      </WorkspaceHeader>
      <WorkspaceGuide selected={chosen} />
      {checkoutError && <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900" role="alert">{checkoutError}</p>}
      {chosen===portalSlug ? <>
        <StandalonePortal key={profile.companyId} companyId={profile.companyId} />
        <ProfessionalServices accessToken={session.access_token} companyId={profile.companyId} />
      </> :
        <StandaloneBranches key={profile.companyId} companyId={profile.companyId} additional={profile.additionalBranches} />}
    </> : status?.state==="eligible" ? <PlanOffer selected={chosen}>
      <Button type="button" className={primaryAction} disabled={starting} onClick={()=>void beginTrial()}>
        {starting ? "Starting…" : "Start free trial"} <ArrowRight className="size-4" aria-hidden="true" />
      </Button>
      {startError && <p className="text-sm text-red-800" role="alert">{startError}</p>}
    </PlanOffer> : status?.state==="expired" ? <PlanOffer selected={chosen} expired>
      {sku==="advanced_multibranch" && <label className="grid gap-1.5 text-sm font-medium text-slate-800">Additional branches
        <Input type="number" min={1} max={50} step={1} value={Number.isNaN(branches) ? "" : branches} onChange={e=>setBranches(e.target.valueAsNumber)} />
        {quantityValid && <span className="text-slate-600">{branches} × £39 = <strong className="text-slate-950">£{branches*39}</strong> per month total</span>}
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

function StandaloneBranches({ additional, companyId }: { additional: number; companyId: string }) {
  const [revision,setRevision] = useState(0);
  const [financeOpen,setFinanceOpen] = useState(false);
  const refresh=()=>setRevision(value=>value+1);
  return <>
    <nav aria-label="Multi-branch workspace" className="flex flex-wrap gap-2 rounded-xl border border-blue-100 bg-blue-50/70 p-2">
      {[
        ["#branch-control", "Control centre"], ["#branch-finances", "Finance"], ["#branch-workspace", "Branches & teams"],
        ["#branch-setup", "Add customers or staff"],
      ].map(([href, title]) => <a key={href} href={href} className="rounded-lg px-3 py-2 text-sm font-medium text-blue-950 hover:bg-white focus-visible:outline-2 focus-visible:outline-blue-700">{title}</a>)}
    </nav>
    <BranchControlCentre key={revision} companyId={companyId} />
    <section id="branch-finances" className={card+" scroll-mt-6"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-xl font-semibold">Branch finance</h2><p className={quiet}>Profit and margin, labour costs, monthly budgets and targets.</p></div>
        <Button type="button" variant="outline" aria-expanded={financeOpen} onClick={()=>setFinanceOpen(value=>!value)}>{financeOpen?"Hide finance":"Open finance"}</Button>
      </div>
      {financeOpen && <BranchFinancials key={revision} companyId={companyId} />}
    </section>
    <section id="branch-setup" className={card+" scroll-mt-6"}>
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-800"><UsersRound className="size-5" aria-hidden="true" /></span>
        <div>
          <h2 className="text-xl font-semibold">Branch setup</h2>
          <p className={quiet}>One primary branch + {additional} additional {additional===1 ? "branch" : "branches"}.</p>
        </div>
      </div>
      <p className={quiet}>Add customers and staff before assigning them to a branch or team.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:p-4"><RegisterRecord product="advanced_multibranch" kind="customer" onSaved={refresh} /></div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:p-4"><RegisterRecord product="advanced_multibranch" kind="staff" onSaved={refresh} /></div>
      </div>
    </section>
    <OwnerBranches key={revision} standalone />
    {import.meta.env["VITE_CLEANMA_SCHEDULED_REPORTS_ENABLED"] === "true" && <ScheduledReportSettings />}
  </>;
}

function StandalonePortal({companyId}: {companyId: string}) {
  const domain = useOwnerPortalDomain(companyId);
  const customHost = import.meta.env["VITE_CLEANMA_CUSTOM_PORTAL_DOMAINS_ENABLED"] === "true" && !domain.isError ? usablePortalHostname(domain.data) : null;
  const cache = useQueryClient();
  const key = ["standalone-portal",companyId];
  const portal = useQuery({queryKey:key,queryFn:()=>rpc<Portal>("cleanma_standalone_portal_overview")});
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [link,setLink] = useState("");
  const [status,setStatus] = useState("");
  const [customerFilter,setCustomerFilter] = useState("");
  const [visitStatus,setVisitStatus] = useState<"" | "scheduled" | "completed">("");
  const recheck = () => { void cache.invalidateQueries({queryKey:key}); };
  async function perform(action:()=>Promise<void>) {
    if(busy) return;
    setBusy(true); setError(""); setStatus("");
    try { await action(); recheck(); } catch { setError("This change could not be saved. Check your access and try again."); } finally { setBusy(false); }
  }
  const name = (id: string) => portal.data?.customers.find(customer=>customer.id===id)?.name ?? "Customer";
  function openSummary(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = new FormData(event.currentTarget).get("customer");
    const customer = portal.data?.customers.find(item => item.id === selected);
    if (!portal.data || !customer) return;
    setError("");
    // Open a blank document so neither the dashboard nor a bearer link is printed.
    const view = window.open("about:blank", "_blank");
    if (!view) { setError("Allow pop-ups for CleanMa, then open the visit summary again."); return; }
    view.opener = null;
    if (!makePrintableVisits(view.document, customer.name, customer.id, portal.data.visits)) {
      view.close();
      setError("No recent visits to include for that customer.");
    }
  }
  const displayedVisits = (portal.data?.visits ?? []).filter(visit =>
    (!customerFilter || visit.customer_id === customerFilter) && (!visitStatus || visit.status === visitStatus));
  return <section aria-label="Client portal workspace" className="space-y-5">
    {portal.data && <dl aria-label="Client portal activity" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {[
        ["Customers", portal.data.customers.length],
        ["Latest visits", portal.data.visits.length],
        ["Active links", portal.data.links.length],
      ].map(([label, amount]) => <div key={label} className="rounded-xl border border-slate-200 bg-white px-3 py-3 shadow-sm sm:px-4">
        <dt className="text-xs font-medium text-slate-600 sm:text-sm">{label}</dt>
        <dd className="mt-1 text-2xl font-bold tracking-tight text-slate-950 tabular-nums">{amount}</dd>
      </div>)}
    </dl>}
    <StandaloneClientInbox companyId={companyId} />
    {import.meta.env["VITE_CLEANMA_PORTAL_ACKNOWLEDGMENTS_ENABLED"] === "true" && <OwnerPortalSignatureDomain companyId={companyId} customers={portal.data?.customers ?? []} />}
    {import.meta.env["VITE_CLEANMA_PORTAL_ACK_INVITES_ENABLED"] === "true" && <OwnerPortalEmailAcknowledgment companyId={companyId} visits={portal.data?.visits ?? []} customers={portal.data?.customers ?? []} />}
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div id="portal-branding" className="min-w-0 space-y-4 scroll-mt-6">
        <ClientPortalBrandingSettings key={companyId} companyId={companyId} />
        <PortalUrlName key={companyId} companyId={companyId} />
      </div>
      <div className={card}>
        <h2 className="text-xl font-semibold">Add a customer</h2>
        <p className={quiet}>Create a record before giving a customer access to their visit history.</p>
        <RegisterRecord product="branded_client_portal" kind="customer" onSaved={recheck} />
      </div>
    </div>
    {portal.isPending && <p role="status">Loading portal records…</p>}
    {(portal.isError || error) && <p role="alert">{error || "Portal records could not be read."}</p>}
    {status && <p role="status">{status}</p>}
    {portal.data && !portal.data.customers.length && <div id="portal-visit-tools" className={card+" scroll-mt-6"}>
      <h3 className="text-xl font-semibold">Publish visits to a customer</h3>
      <p id="portal-share" className={quiet+" scroll-mt-6"}>Add your first customer above to create visits and share their private portal link.</p>
    </div>}
    {!!portal.data?.customers.length && <div id="portal-visit-tools" className="grid scroll-mt-6 gap-4 md:grid-cols-2">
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
        <CustomerSelect label="Visit customer" customers={portal.data?.customers ?? []} />
        <label className="block text-sm">Title<Input name="title" required maxLength={160} /></label>
        <label className="block text-sm">Date and time (this device’s time zone)<Input name="starts" type="datetime-local" required /></label>
        <Button disabled={busy}>Add visit</Button>
      </form>
      <form id="portal-share" className={card+" scroll-mt-6"} onSubmit={event=>{
        event.preventDefault();
        const fields=new FormData(event.currentTarget);
        const customer=fields.get("customer");
        const useDomain=fields.get("use-custom-domain")==="on";
        void perform(async()=>{
          const named = useDomain && customHost ? null : await rpc<{ token: string; brand: string | null }>(
            "cleanma_issue_named_portal_link", {customer});
          const token = named ? named.token : await rpc<string>("cleanma_standalone_portal_issue_link",{customer});
          const origin = useDomain && customHost ? "https://"+customHost : named?.brand ? cleanMaPortalOrigin : window.location.origin;
          const url=new URL("/client-portal",origin);
          if (named?.brand) url.searchParams.set("brand", named.brand);
          url.searchParams.set("token",token);
          setLink(url.href); setStatus("Link created.");
        });
      }}>
        <h3 className="text-xl font-semibold">Share the portal</h3>
        <p className="text-sm text-muted-foreground">Links expire after seven days. Share only with the intended customer. If you’ve saved a URL name, CleanMa links will include it.</p>
        <CustomerSelect label="Portal link customer" customers={portal.data?.customers ?? []} />
        {customHost && <label className="flex gap-2 text-sm"><input type="checkbox" name="use-custom-domain" />Use {customHost}</label>}
        <Button disabled={busy}>Create access link</Button>
        {link && <label className="block text-sm">New access link<Input value={link} readOnly autoComplete="off" onFocus={event=>event.currentTarget.select()} /></label>}
      </form>
    </div>}
    {!!portal.data?.visits.length && <form className={card} onSubmit={openSummary}>
      <h3 className="text-xl font-semibold">Printable visit summary</h3>
      <p className="text-sm text-muted-foreground">Open a print view for one customer from the latest 100 workspace visits. It opens in a new tab, without access links or internal notes.</p>
      <CustomerSelect label="Summary customer" customers={portal.data?.customers ?? []} />
      <Button type="submit" variant="outline">Open printable summary</Button>
    </form>}
    {portal.data && <section className={card}>
      <h3 className="text-xl font-semibold">Latest client visits</h3>
      {portal.data.visits.length ? <>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium">Filter by customer
            <select className={input} value={customerFilter} onChange={event=>setCustomerFilter(event.target.value)}>
              <option value="">All customers</option>
              {portal.data.customers.map(customer=><option key={customer.id} value={customer.id}>{customer.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">Filter by status
            <select className={input} value={visitStatus} onChange={event=>{
              const value=event.target.value;
              setVisitStatus(value === "scheduled" || value === "completed" ? value : "");
            }}>
              <option value="">All statuses</option>
              <option value="scheduled">Scheduled</option>
              <option value="completed">Completed</option>
            </select>
          </label>
        </div>
        <p aria-live="polite" className={quiet}>{displayedVisits.length} of {portal.data.visits.length} latest visits</p>
        {!displayedVisits.length && <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-700">No visits match these filters.</p>}
        <ul className="space-y-2">{displayedVisits.map(visit=><li key={visit.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm">
          <div className="min-w-0 flex-1 basis-[11rem] break-words">
            <p className="font-semibold text-slate-950">{visit.title}</p>
            <p className={quiet}>{name(visit.customer_id)} · <time dateTime={visit.scheduled_date}>{time.format(new Date(visit.scheduled_date))}</time> UK time</p>
          </div>
          <span className={visit.status === "completed"
            ? "rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900"
            : "rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-900"}>
            {visit.status === "completed" ? "Completed" : "Scheduled"}
          </span>
          {visit.status==="scheduled" && Date.parse(visit.scheduled_date)<=Date.now() && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={()=>void perform(async()=>{
            if(!await rpc<boolean>("cleanma_standalone_portal_complete_visit",{visit:visit.id})) throw new Error("Not completed");
            setStatus("Visit completed.");
          })}>Mark completed</Button>}
        </li>)}</ul>
      </> : <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-700">No portal visits yet. Add a customer, then publish their first visit.</p>}
    </section>}
    {import.meta.env["VITE_CLEANMA_SCHEDULED_REPORTS_ENABLED"] === "true" && <ScheduledReportSettings customers={portal.data?.customers ?? []} />}
    <OwnerPortalInvoiceSharing companyId={companyId} customers={portal.data?.customers ?? []} />
    <OwnerPortalDocuments companyId={companyId} customers={portal.data?.customers ?? []} />
    <PortalDeliverySettings companyId={companyId} visits={portal.data?.visits ?? []} customers={portal.data?.customers ?? []} />
    <OwnerPortalVisitPhotos companyId={companyId} visits={portal.data?.visits ?? []} />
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
