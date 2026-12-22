import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CheckCircle2, Clock3, MapPin, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;
const ukTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" });
const statusName: Record<string, string> = {
  scheduled: "Scheduled", in_progress: "In progress", completed: "Completed", cancelled: "Cancelled",
};
type PublicVisit = { id: string; title: string; scheduled_date: string; status: string };
type Evidence = {
  visit_id: string;
  location: { id: string; label: string } | null;
  status: string | null;
  proof: { check_in: string; check_out: string } | null;
  completed_tasks: string[];
};
export function formatPortalDeliveryTime(value: string) {
  const instant = new Date(value);
  return Number.isFinite(instant.valueOf()) ? ukTime.format(instant) : "Date unavailable";
}

export function PortalDeliveryVisits({ token, jobs, customer, brandColour, renderActions }: {
  token: string; jobs: readonly PublicVisit[]; customer: string; brandColour?: string | undefined;
  renderActions?: (job: PublicVisit) => ReactNode;
}) {
  const [site, setSite] = useState("");
  const read = useQuery({
    queryKey: ["portal-delivery-evidence", token],
    retry: false,
    refetchInterval: 30000,
    queryFn: async () => {
      const response = await db.rpc("cleanma_read_portal_delivery", { p_access_token: token });
      if (response.error) throw Error("Service evidence could not be loaded.");
      return response.data as Evidence[] | null;
    },
  });
  // No cached sensitive content following a failed refresh or revocation.
  const delivery = new Map((Array.isArray(read.data) && !read.isError ? read.data : []).map(item => [item.visit_id, item]));
  const sites = new Map<string, string>();
  for (const job of jobs) {
    const location = delivery.get(job.id)?.location;
    if (location) sites.set(location.id, location.label);
  }
  const selected = site && sites.has(site) ? site : "";
  const visible = jobs.filter(job => !selected || delivery.get(job.id)?.location?.id === selected);
  const colour = brandColour && /^#[\da-f]{6}$/i.test(brandColour) ? brandColour : "#2563eb";
  if (!jobs.length) return <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">No visits have been published yet.</p>;
  return <section aria-label="Published visits" className="space-y-3">
    {sites.size > 0 && <label className="flex flex-col gap-1 text-sm font-medium sm:max-w-xs">
      Filter visits by site
      <select value={selected} onChange={event => setSite(event.target.value)} className="rounded-xl border border-slate-300 bg-white p-2.5">
        <option value="">All sites and visits</option>
        {[...sites].sort((a, b) => a[1].localeCompare(b[1], "en-GB")).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>}
    {visible.map(job => {
      const evidence = delivery.get(job.id);
      const status = statusName[evidence?.status || job.status] ?? "Visit published";
      return <article key={job.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5" style={{ borderLeft: "3px solid " + colour }}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="break-words font-semibold text-slate-950">{job.title}</h3>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600"><Clock3 aria-hidden="true" className="size-4 shrink-0" />{formatPortalDeliveryTime(job.scheduled_date)} UK</p>
            {evidence?.location && <p className="mt-1 flex items-center gap-1.5 break-all text-sm text-slate-600"><MapPin aria-hidden="true" className="size-4 shrink-0" />{evidence.location.label}</p>}
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-sm font-medium text-blue-900">{status}</span>
        </div>
        {evidence?.status && <p className="text-xs text-slate-600">Status from the linked job · updates every 30 seconds</p>}
        {evidence?.proof && <PortalProof customer={customer} job={job} evidence={evidence} />}
        {!!evidence?.completed_tasks.length && <section className="rounded-xl border border-slate-200 p-3">
          <h4 className="text-sm font-semibold text-slate-950">Completed cleaning tasks</h4>
          <ul className="mt-2 space-y-1 text-sm text-slate-700">{evidence.completed_tasks.map(task => <li className="flex items-start gap-2 break-words" key={task}><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" />{task}</li>)}</ul>
        </section>}
        {renderActions?.(job)}
      </article>;
    })}
  </section>;
}

function PortalProof({ customer, job, evidence }: { customer: string; job: PublicVisit; evidence: Evidence }) {
  const [blocked, setBlocked] = useState(false);
  const proof = evidence.proof;
  if (!proof) return null;
  return <section className="space-y-2 rounded-xl border border-blue-100 bg-blue-50/60 p-3 sm:p-4">
    <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-950"><CheckCircle2 className="size-4 text-emerald-700" aria-hidden="true" />Proof of service</h4>
    <dl className="grid gap-2 text-sm sm:grid-cols-2">
      <div><dt className="text-slate-600">Recorded check-in</dt><dd className="font-medium">{formatPortalDeliveryTime(proof.check_in)} UK</dd></div>
      <div><dt className="text-slate-600">Recorded check-out</dt><dd className="font-medium">{formatPortalDeliveryTime(proof.check_out)} UK</dd></div>
    </dl>
    <p className="text-xs text-slate-600">Generated from recorded job attendance. Not a signed inspection or quality certification.</p>
    <Button size="sm" variant="outline" type="button" onClick={() => setBlocked(!printAttendance(customer, job, evidence))}>
      <Printer className="mr-1.5 size-4" aria-hidden="true" />Print or save as PDF
    </Button>
    {blocked && <p className="text-xs text-rose-800" role="alert">Allow pop-ups to open the printable proof.</p>}
  </section>;
}

function printAttendance(customer: string, job: PublicVisit, evidence: Evidence) {
  if (!evidence.proof) return false;
  // Use a blank document, not the guest URL containing the access token.
  const view = window.open("about:blank", "_blank", "popup");
  if (!view) return false;
  try {
    view.opener = null;
    const doc = view.document;
    doc.title = "Proof of service";
    const style = doc.createElement("style");
    style.textContent = "body{font:15px system-ui,sans-serif;color:#0f172a;margin:32px auto;padding:16px;max-width:640px}h1,h2{margin-bottom:8px}p,li{overflow-wrap:anywhere}button{padding:8px 12px}@media print{button{display:none}}";
    doc.head.append(style);
    function add(parent: HTMLElement, tag: string, content: string) {
      const node = doc.createElement(tag); node.textContent = content; parent.append(node); return node;
    }
    add(doc.body, "h1", "Proof of service");
    add(doc.body, "h2", job.title);
    add(doc.body, "p", "Customer: " + customer);
    if (evidence.location) add(doc.body, "p", "Site: " + evidence.location.label);
    add(doc.body, "p", "Visit reference: " + job.id);
    add(doc.body, "p", "Recorded check-in: " + formatPortalDeliveryTime(evidence.proof.check_in) + " UK");
    add(doc.body, "p", "Recorded check-out: " + formatPortalDeliveryTime(evidence.proof.check_out) + " UK");
    if (evidence.completed_tasks.length) {
      add(doc.body, "h2", "Completed cleaning tasks");
      const tasks = add(doc.body, "ul", "");
      for (const task of evidence.completed_tasks) add(tasks, "li", task);
    }
    add(doc.body, "p", "Generated from recorded job attendance. Not a signed inspection or quality certification.");
    const button = add(doc.body, "button", "Print or save as PDF");
    button.addEventListener("click", () => view.print());
    view.focus(); view.print();
    return true;
  } catch {
    view.close(); return false;
  }
}
