import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Building2, CalendarDays, CreditCard, Globe, Phone, ReceiptText, Star, Store, Wallet } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getOwnerContext } from "@/lib/owner-context";
import { standalonePath } from "@/lib/owner-signup";
import { loadSubscription, plans } from "@/lib/subscriptions";
import { useAdminSession } from "./AdminSession";
import { ProfessionalServices } from "./ProfessionalServices";

const companiesOwnPlan = z.object({
  state: z.enum(["eligible", "trial", "expired", "paid", "unavailable"]),
  trialEnd: z.string().nullable(),
});
const addonsSchema = z.object({
  companyId: z.string(),
  additionalBranches: z.number().int().nonnegative(),
  products: z.object({ branded_client_portal: companiesOwnPlan, advanced_multibranch: companiesOwnPlan }),
});
const supported = [
  { sku: "branded_client_portal", slug: "branded-client-portal", title: "Branded Client Portal", price: "£29/month",
    description: "Give clients one place to see visits under your brand.", icon: Globe },
  { sku: "advanced_multibranch", slug: "advanced-multi-branch", title: "Advanced Multi-branch", price: "£39/month per additional branch",
    description: "Organise teams, customers and visits by branch.", icon: Building2 },
] as const;
const proposed = [
  { title: "Google Reviews Automation", price: "£14.99/month", icon: Star, description: "Request an honest Google review after a completed clean.",
    details: "Planned: choose the timing and use your own review link. Customers would be invited to leave honest feedback, not filtered by their rating." },
  { title: "Online Booking", price: "£24.99/month", icon: CalendarDays, description: "Give customers a booking link without the back-and-forth.",
    details: "Planned: a shareable booking page with selected services and available appointment times." },
  { title: "AI Receptionist", price: "From £59.99/month + minutes", icon: Phone, description: "Capture enquiry details when your team cannot answer.",
    details: "Planned: call answering, lead details and follow-up summaries. Minute pricing and limits are not confirmed." },
] as const;
const card = "min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5";
const blurb = "text-sm leading-relaxed text-slate-600";
const london = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", dateStyle: "medium" });
const states = { eligible: "Trial available", trial: "Trial active", expired: "Trial ended", paid: "Active subscription", unavailable: "Unavailable" };

export function MarketplaceBilling({ section }: { section: "marketplace" | "usage-billing" }) {
  const session = useAdminSession();
  const marketplace = section === "marketplace";
  const owner = useQuery({
    queryKey: ["marketplace-owner", session?.user.id],
    queryFn: getOwnerContext,
    enabled: Boolean(session),
    retry: false,
  });
  const verified = Boolean(session && owner.data?.ownerId === session.user.id && !owner.isError);
  const companyId = verified ? owner.data?.companyId : undefined;
  const standaloneEnabled = import.meta.env["VITE_CLEANMA_STANDALONE_WORKSPACE_ENABLED"] === "true";
  const addons = useQuery({
    queryKey: ["marketplace-standalone-products", session?.user.id, companyId],
    enabled: Boolean(companyId) && standaloneEnabled,
    queryFn: async () => {
      const result = await supabase.rpc("current_cleanma_standalone_products" as never);
      if (result.error) throw result.error;
      const access = addonsSchema.parse(result.data);
      if (access.companyId !== companyId) throw new Error("Company mismatch.");
      return access;
    },
    retry: false,
  });
  const usage = useQuery({
    queryKey: ["subscription", companyId],
    queryFn: () => loadSubscription(companyId!),
    enabled: Boolean(companyId) && !marketplace,
    retry: false,
  });
  if (!session || !verified) return <section className={card}>
    <h1 className="text-xl font-semibold">{marketplace ? "Marketplace" : "Usage & Billing"}</h1>
    <p className={blurb} role="status">{session && owner.isPending ? "Verifying your owner account…" : "Sign in as an active workspace owner to view this page."}</p>
  </section>;

  const heading = marketplace ? "Marketplace" : "Usage & Billing";
  const Icon = marketplace ? Store : CreditCard;
  return <div className="space-y-6" lang="en-GB">
    <header className="rounded-3xl bg-gradient-to-br from-blue-950 via-blue-900 to-blue-800 p-5 text-white sm:p-7">
      <Icon className="mb-3 size-6" aria-hidden="true" />
      <h1 className="text-3xl font-semibold tracking-tight">{heading}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-blue-100">{marketplace ? "Explore add-ons and one-off services for your cleaning company." : "Review plan usage, check add-on access and open existing billing options."}</p>
    </header>
    <nav aria-label="Marketplace and billing" className="flex flex-wrap gap-2">
      <Button asChild variant={marketplace ? "default" : "outline"}><Link to="/admin/$section" params={{ section: "marketplace" }} aria-current={marketplace ? "page" : undefined}>Marketplace</Link></Button>
      <Button asChild variant={marketplace ? "outline" : "default"}><Link to="/admin/$section" params={{ section: "usage-billing" }} aria-current={marketplace ? undefined : "page"}>Usage &amp; Billing</Link></Button>
    </nav>
    {!marketplace && <section className={card} aria-label="Current workspace usage">
      <h2 className="text-xl font-semibold">Workspace usage</h2>
      {usage.isPending && <p role="status" className={blurb}>Checking usage…</p>}
      {usage.isError && <p role="alert" className={blurb}>Current usage could not be verified.</p>}
      {usage.data && !usage.isError && <>
        <p className={"mt-2 " + blurb}>{plans.find(plan => plan.id === usage.data.plan)?.name ?? "Trial"} workspace · {usage.data.month.slice(0,7)}</p>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3"><dt className={blurb}>Active staff</dt><dd className="text-xl font-semibold">{usage.data.staffUsed} / {usage.data.staffLimit}</dd></div>
          <div className="rounded-xl bg-slate-50 p-3"><dt className={blurb}>Jobs this month</dt><dd className="text-xl font-semibold">{usage.data.jobsUsed} / {usage.data.jobsLimit}</dd></div>
        </dl>
      </>}
      <Button asChild variant="outline" className="mt-4"><a href="/planos">Manage main plan</a></Button>
    </section>}
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">Independent plans</h2>
      <div className="grid gap-3 sm:grid-cols-2">{supported.map(item => {
        const PlanIcon = item.icon;
        const state = addons.isError ? undefined : addons.data?.products[item.sku];
        const trialEnd = state?.trialEnd ? new Date(state.trialEnd) : null;
        return <article key={item.sku} className={card}>
          <PlanIcon className="mb-2 size-5 text-blue-800" aria-hidden="true" />
          <h3 className="font-semibold">{item.title}</h3>
          <p className={"mt-1 " + blurb}>{item.description}</p>
          <p className="mt-2 font-semibold">{item.price}</p>
          <p className={"mt-1 " + blurb}>{!standaloneEnabled ? "Workspace unavailable" : state ? states[state.state] : addons.isError ? "Access could not be verified" : "Checking access…"}</p>
          {state?.state === "trial" && trialEnd && Number.isFinite(trialEnd.getTime()) && <p className={blurb}>Ends {london.format(trialEnd)} UK time</p>}
          {standaloneEnabled && <Button asChild variant="outline" className="mt-3"><a href={standalonePath(item.slug)}>{state?.state === "paid" ? "Manage plan" : "Open plan workspace"}</a></Button>}
        </article>;
      })}</div>
    </section>
    {marketplace ? <>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Upcoming add-ons</h2>
        <p className={blurb}>Planned products and proposed GBP prices. These cannot be purchased or switched on yet.</p>
        <div className="grid gap-3 xl:grid-cols-3">{proposed.map(item => {
          const AddonIcon = item.icon;
          return <article className={card} key={item.title}>
            <div className="flex flex-wrap items-center gap-2"><AddonIcon className="size-5 text-blue-800" aria-hidden="true" /><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">Coming soon</span></div>
            <h3 className="mt-2 font-semibold">{item.title}</h3>
            <p className={"mt-2 " + blurb}>{item.description}</p>
            <p className="mt-2 font-semibold">{item.price}</p>
            <details className="mt-3 border-t border-slate-200 pt-3"><summary className="w-fit cursor-pointer rounded-md px-2 py-1 text-sm font-semibold text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2">View planned details</summary><p className={"mt-2 " + blurb}>{item.details}</p></details>
          </article>;
        })}</div>
      </section>
      {session.access_token && companyId && <ProfessionalServices accessToken={session.access_token} companyId={companyId} />}
    </> : <section className="grid gap-3 sm:grid-cols-2">
      <div className={card}><ReceiptText className="mb-2 size-5 text-blue-800" aria-hidden="true" /><h2 className="font-semibold">One-off services</h2><p className={"mt-2 " + blurb}>View service availability and pricing in Marketplace. A consolidated purchase history is not available here yet.</p><Button asChild variant="outline" className="mt-3"><Link to="/admin/$section" params={{ section: "marketplace" }} hash="professional-services">View services</Link></Button></div>
      <div className={card}><Wallet className="mb-2 size-5 text-blue-800" aria-hidden="true" /><h2 className="font-semibold">Usage credits</h2><p className={"mt-2 " + blurb}>Credit balances, metered usage and Stripe top-ups are not available yet.</p></div>
    </section>}
  </div>;
}
