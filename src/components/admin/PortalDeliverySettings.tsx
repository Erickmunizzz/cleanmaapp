import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Building2, ClipboardCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatPortalDeliveryTime } from "./PortalDeliveryVisits";

const db = supabase as unknown as SupabaseClient;
type ChooseVisit = { id: string; customer_id: string; title: string; scheduled_date: string };
type Settings = {
  selection: { job_id: string | null; location_id: string | null; task_labels: string[] } | null;
  locations: { id: string; label: string }[];
  jobs: { id: string; title: string; scheduled_date: string; status: string; tasks: string[] }[];
};
type Choice = { job: string; site: string; tasks: string[] };
const field = "mt-1 block w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm text-slate-950 focus-visible:ring-2 focus-visible:ring-blue-500";

export function PortalDeliverySettings({ companyId, visits, customers }: {
  companyId: string; visits: readonly ChooseVisit[]; customers: readonly { id: string; name: string }[];
}) {
  const [selected, setSelected] = useState("");
  const visit = visits.find(item => item.id === selected);
  const names = new Map(customers.map(item => [item.id, item.name]));
  if (!visits.length) return null;
  return <section className="space-y-4 rounded-2xl border border-blue-100 bg-white p-4 sm:p-6" aria-labelledby="portal-delivery-title">
    <header className="flex items-start gap-3">
      <ClipboardCheck className="mt-1 size-5 shrink-0 text-blue-700" aria-hidden="true" />
      <div>
        <h3 id="portal-delivery-title" className="text-lg font-semibold text-slate-950">Publish service evidence</h3>
        <p className="mt-1 text-sm text-slate-600">Match a portal visit to an existing job to share its current status and recorded check-in and check-out after completion. Select the completed task names your client is allowed to see.</p>
      </div>
    </header>
    <label className="block text-sm font-medium">Portal visit
      <select className={field} value={visit?.id ?? ""} onChange={event => setSelected(event.target.value)}>
        <option value="">Choose a visit</option>
        {visits.map(item => <option key={item.id} value={item.id}>
          {names.get(item.customer_id) ?? "Customer"} · {item.title} · {formatPortalDeliveryTime(item.scheduled_date)}
        </option>)}
      </select>
    </label>
    {visit && <DeliveryEditor key={visit.id} companyId={companyId} visitId={visit.id} />}
  </section>;
}

function DeliveryEditor({ companyId, visitId }: { companyId: string; visitId: string }) {
  const qc = useQueryClient();
  const key = ["portal-delivery-settings", companyId, visitId];
  const [draft, setDraft] = useState<Choice | null>(null);
  const [siteLabel, setSiteLabel] = useState("");
  const options = useQuery({
    queryKey: key,
    queryFn: async () => {
      const response = await db.rpc("cleanma_portal_delivery_options", { p_visit: visitId });
      if (response.error || !response.data) throw Error("Service evidence settings could not be loaded.");
      return response.data as Settings;
    },
  });
  const save = useMutation({
    mutationFn: async (choice: Choice) => {
      const response = await db.rpc("cleanma_save_portal_delivery", {
        p_visit: visitId, p_location: choice.site || null, p_job: choice.job || null, p_task_labels: choice.tasks,
      });
      if (response.error || response.data !== true) throw Error("Settings were not saved. Recheck the selected job, site and completed tasks.");
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: key });
      setDraft(null);
    },
  });
  const createSite = useMutation({
    mutationFn: async () => {
      const response = await db.rpc("cleanma_add_portal_site", { p_visit: visitId, p_label: siteLabel.trim() });
      if (response.error || typeof response.data !== "string") throw Error("The site could not be added.");
      return response.data;
    },
    onSuccess: async site => {
      await qc.invalidateQueries({ queryKey: key });
      setDraft({ job: draft?.job ?? options.data?.selection?.job_id ?? "", tasks: draft?.tasks ?? options.data?.selection?.task_labels ?? [], site });
      setSiteLabel("");
    },
  });
  if (options.isPending) return <p role="status" className="text-sm text-slate-600">Loading matching jobs and customer sites…</p>;
  if (options.isError) return <p role="alert" className="text-sm text-rose-800">Service evidence settings could not be loaded.</p>;
  const { selection, locations, jobs } = options.data;
  const initial = {
    job: jobs.some(job => job.id === selection?.job_id) ? selection?.job_id ?? "" : "",
    site: locations.some(site => site.id === selection?.location_id) ? selection?.location_id ?? "" : "",
    tasks: selection?.task_labels ?? [],
  };
  const choice = draft ?? initial;
  const currentJob = jobs.find(job => job.id === choice.job);
  const tasks = choice.tasks.filter(label => currentJob?.tasks.includes(label));
  return <form className="space-y-3 rounded-xl bg-slate-50 p-3 sm:p-4" onSubmit={event => {
    event.preventDefault(); if (!save.isPending && !createSite.isPending) save.mutate({ ...choice, tasks });
  }}>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm font-medium">Matching job
        <select className={field} value={choice.job} onChange={event => {
          save.reset(); setDraft({ ...choice, job: event.target.value, tasks: [] });
        }}>
          <option value="">Do not share a job</option>
          {jobs.map(job => <option key={job.id} value={job.id}>{job.title} · {formatPortalDeliveryTime(job.scheduled_date)}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium">Customer site
        <select className={field} value={choice.site} onChange={event => {
          save.reset(); setDraft({ ...choice, site: event.target.value });
        }}>
          <option value="">Do not show a site</option>
          {locations.map(site => <option key={site.id} value={site.id}>{site.label}</option>)}
        </select>
      </label>
    </div>
    {!jobs.length && <p className="text-xs text-slate-600">No jobs for this customer within two days of the portal visit. The portal still shows the original visit without service evidence.</p>}
    <details className="rounded-xl border border-slate-200 bg-white p-3" inert={createSite.isPending || save.isPending}>
      <summary className="cursor-pointer text-sm font-medium"><Building2 aria-hidden="true" className="mr-1.5 inline size-4 text-blue-700" />Add a site for this customer</summary>
      <div className="mt-2 flex flex-col items-start gap-2 sm:flex-row sm:items-end">
        <label className="w-full text-sm font-medium">Site display name
          <input type="text" value={siteLabel} maxLength={120} placeholder="e.g. Birmingham office" className={field}
            onChange={event => { createSite.reset(); setSiteLabel(event.target.value); }}
            onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); if (siteLabel.trim()) createSite.mutate(); } }} />
        </label>
        <Button type="button" variant="outline" disabled={!siteLabel.trim() || createSite.isPending || save.isPending}
          onClick={() => createSite.mutate()}>{createSite.isPending ? "Adding…" : "Add site"}</Button>
      </div>
      <p className="mt-1.5 text-xs text-slate-600">Use a short name suitable for your client. No street address is required.</p>
      {createSite.isError && <p role="alert" className="mt-1.5 text-xs text-rose-800">{createSite.error.message}</p>}
      {createSite.isSuccess && <p role="status" className="mt-1.5 text-xs text-emerald-800">Site added. Save below to publish it on the selected visit.</p>}
    </details>
    {currentJob && <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">Share specific completed tasks</legend>
      {currentJob.tasks.length ? <div className="grid gap-2 sm:grid-cols-2">{currentJob.tasks.map(label => <label key={label} className="flex items-start gap-2 break-words text-sm">
        <input type="checkbox" className="mt-1 accent-blue-700" checked={tasks.includes(label)}
          disabled={!tasks.includes(label) && tasks.length >= 30} onChange={event => {
            save.reset(); setDraft({ ...choice, tasks: event.target.checked ? [...tasks, label] : tasks.filter(item => item !== label) });
          }} />
        {label}
      </label>)}</div> : <p className="text-xs text-slate-600">No tasks have been marked done in this job.</p>}
    </fieldset>}
    <p className="text-xs text-slate-600">Anyone with this customer’s active private portal link can view what you publish. Check site and task names for confidential information. Staff details, private notes and GPS coordinates are not shared.</p>
    <Button type="submit" disabled={save.isPending || createSite.isPending}>{save.isPending ? "Saving…" : "Save what the client can see"}</Button>
    {save.isError && <p role="alert" className="text-sm text-rose-800">{save.error.message}</p>}
    {save.isSuccess && <p role="status" className="text-sm text-emerald-800">Portal visibility saved.</p>}
  </form>;
}
