import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { AlertTriangle, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { ownerContextOptions } from "@/lib/owner-context";
import { useOwnerLocale } from "./OwnerLocale";
import { translateOwnerSafety } from "@/lib/owner-safety-messages";
import { adminRecordsOptions } from "@/lib/admin-records.query";
import type { Tables } from "@/integrations/supabase/types";

type Incident = Tables<"incidents">;
type IncidentType = "accident" | "damage" | "complaint" | "other";
const incidentTypes: IncidentType[] = ["accident", "damage", "complaint", "other"];
function normalizeIncidentType(value: string): IncidentType {
  const normalized = value.trim().toLowerCase();
  if (incidentTypes.includes(normalized as IncidentType)) return normalized as IncidentType;
  if (normalized.includes("hazard") || normalized.includes("injur") || normalized.includes("accident")) return "accident";
  if (normalized.includes("damage") || normalized.includes("equipment")) return "damage";
  if (normalized.includes("complaint")) return "complaint";
  return "other";
}
const pageSize = 25;
const jobStatusLabels = new Map([
  ["scheduled", "Scheduled"], ["in_progress", "In progress"], ["completed", "Completed"],
  ["cancelled", "Cancelled"], ["skipped", "Skipped"],
]);

function jobStatusLabel(status: string, t: (message: string) => string) {
  const key = jobStatusLabels.get(status);
  return key ? t(key) : status.replaceAll("_", " ");
}

function useSafetyLabels() {
  const { locale } = useOwnerLocale();
  return {
    locale,
    t: (message: string, values?: Readonly<Partial<Record<string, string | number>>>) => translateOwnerSafety(locale, message, values),
    fmt: (value: string | null) => value ? new Date(value).toLocaleString(locale) : "—",
    incidentLabel: (type: string) => incidentTypes.includes(type as IncidentType) ? translateOwnerSafety(locale, type) : type,
  };
}

export function IncidentsPage() {
  const { locale, t, fmt, incidentLabel } = useSafetyLabels();
  const { data: owner } = useSuspenseQuery(ownerContextOptions);
  const { data: adminData } = useSuspenseQuery(adminRecordsOptions);
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Incident | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{ detail?: string } | null>(null);

  const incidentsQuery = useQuery({
    queryKey: ["incidents", owner.companyId, page],
    queryFn: async () => {
      const { data, error, count } = await supabase.from("incidents").select("*", { count: "exact" })
        .eq("company_id", owner.companyId).order("created_at", { ascending: false })
        .range(page * pageSize, (page + 1) * pageSize - 1);
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as Incident[], count: count ?? 0 };
    },
  });
  const profilesQuery = useQuery({
    queryKey: ["incident-reporters", owner.companyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id,full_name").eq("company_id", owner.companyId);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  useEffect(() => {
    const channel = supabase.channel(`incidents-${owner.companyId}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "incidents",
        filter: `company_id=eq.${owner.companyId}`,
      }, () => { void queryClient.invalidateQueries({ queryKey: ["incidents", owner.companyId] }); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [owner.companyId, queryClient]);

  async function deleteIncident(incident: Incident) {
    if (!window.confirm(t("Delete this {type} incident?", { type: incidentLabel(incident.type) }))) return;
    setActionError(null);
    setDeletingId(incident.id);
    try {
      const { error } = await supabase.from("incidents").delete()
        .eq("id", incident.id).eq("company_id", owner.companyId);
      if (error) throw new Error(error.message);
      await queryClient.invalidateQueries({ queryKey: ["incidents", owner.companyId] });
    } catch (error) {
      setActionError({ detail: error instanceof Error ? error.message : undefined });
    } finally {
      setDeletingId(null);
    }
  }

  const jobs = adminData.jobs;
  const jobById = new Map(jobs.map(job => [job.id, job]));
  const reporterById = new Map((profilesQuery.data ?? []).map(profile => [profile.id, profile.full_name]));
  const incidents = incidentsQuery.data?.rows ?? [];
  const total = incidentsQuery.data?.count ?? 0;

  return <section lang={locale} className="space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-[28px] font-bold">{t("Safety & Compliance")}</h1><p className="mt-1 text-sm text-muted-foreground">{t("Review scheduled services and record safety incidents.")}</p></div>
      <ReportIncidentButton jobs={jobs} onSaved={() => setPage(0)} />
    </header>

    <section className="space-y-3" aria-labelledby="safety-jobs-title">
      <div><h2 id="safety-jobs-title" className="text-lg font-semibold">{t("Services (Jobs)")}</h2><p className="text-sm text-muted-foreground">{t("Jobs in this company workspace.")}</p></div>
      <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-card">
        <table className="w-full min-w-[620px] text-left text-sm">
          <thead className="bg-surface-2 text-muted-foreground"><tr>{["Job", "Customer / Staff", "Status", "Scheduled"].map(label => <th key={label} className="px-4 py-3 font-medium">{t(label)}</th>)}</tr></thead>
          <tbody>{jobs.map(job => <tr key={job.id} className="border-t border-border">
            <td className="px-4 py-4 font-semibold">{job.title}</td><td className="px-4 py-4">{job.clients?.name ?? t("No customer")}<div className="text-xs text-muted-foreground">{job.staff?.name ?? t("Unassigned")}</div></td>
            <td className="px-4 py-4"><span className="rounded-full bg-primary-soft px-2 py-1 text-xs capitalize text-primary">{jobStatusLabel(job.status, t)}</span></td><td className="px-4 py-4">{fmt(job.scheduled_date)}</td>
          </tr>)}</tbody>
        </table>
        {!jobs.length && <p className="py-10 text-center text-sm text-muted-foreground">{t("No jobs recorded.")}</p>}
      </div>
    </section>

    <section className="space-y-3" aria-labelledby="incidents-title">
      <div><h2 id="incidents-title" className="text-lg font-semibold">{t("Reported Incidents")}</h2><p className="text-sm text-muted-foreground">{t("Incident reports are scoped to this company and update in real time.")}</p></div>
      {actionError && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{t("The incident could not be deleted.")}{actionError.detail ? ` (${actionError.detail})` : ""}</p>}
      {incidentsQuery.isLoading ? <p className="py-8 text-center text-sm text-muted-foreground">{t("Loading incidents…")}</p>
        : incidentsQuery.error ? <p role="alert" className="py-8 text-center text-sm text-destructive">{t("Incidents could not be loaded:")} {incidentsQuery.error.message}</p>
        : <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-card">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-surface-2 text-muted-foreground"><tr>{["Type", "Job", "Description", "Reported by", "Reported", "Actions"].map(label => <th key={label} className="px-4 py-3 font-medium">{t(label)}</th>)}</tr></thead>
            <tbody>{incidents.map(incident => <tr key={incident.id} className="border-t border-border">
              <td className="px-4 py-4"><span className="inline-flex items-center gap-2 font-semibold"><AlertTriangle className="size-4 text-primary" />{incidentLabel(incident.type)}</span></td>
              <td className="px-4 py-4">{incident.job_id ? jobById.get(incident.job_id)?.title ?? t("Job unavailable") : t("No job linked")}</td>
              <td className="max-w-sm whitespace-pre-wrap break-words px-4 py-4">{incident.description}</td>
              <td className="px-4 py-4">{reporterById.get(incident.reported_by) ?? t("Workspace member")}</td>
              <td className="px-4 py-4">{fmt(incident.created_at)}</td><td className="px-4 py-4"><div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => setEditing(incident)} aria-label={t("Edit {type} incident", { type: incidentLabel(incident.type) })}><Pencil className="size-4" /></Button><Button variant="outline" size="sm" disabled={deletingId === incident.id} onClick={() => void deleteIncident(incident)} aria-label={t("Delete {type} incident", { type: incidentLabel(incident.type) })}><Trash2 className="size-4" /></Button></div></td>
            </tr>)}</tbody>
          </table>
          {!incidents.length && <p className="py-10 text-center text-sm text-muted-foreground">{t("No incidents reported.")}</p>}
          <footer className="flex items-center justify-between border-t border-border px-4 py-3 text-sm text-muted-foreground">
            <span>{total ? t("Showing {from}–{to} of {total}", {
              from: (page * pageSize + 1).toLocaleString(locale),
              to: Math.min((page + 1) * pageSize, total).toLocaleString(locale),
              total: total.toLocaleString(locale),
            }) : t("No records")}</span>
            <div className="flex gap-2"><Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(value => value - 1)} aria-label={t("Previous page")}><ChevronLeft className="size-4" /></Button><Button variant="outline" size="sm" disabled={(page + 1) * pageSize >= total} onClick={() => setPage(value => value + 1)} aria-label={t("Next page")}><ChevronRight className="size-4" /></Button></div>
          </footer>
        </div>}
    </section>

    {editing && <IncidentForm jobs={jobs} incident={editing} onClose={() => setEditing(null)} onSaved={() => setPage(0)} />}
  </section>;
}

type IncidentJobs = { id: string; title: string; clients?: { name: string } | null }[];

export function ReportIncidentButton({ jobs, onSaved }: { jobs: IncidentJobs; onSaved?: () => void }) {
  const { t } = useSafetyLabels();
  const [open, setOpen] = useState(false);
  return <>
    <Button type="button" onClick={() => setOpen(true)} className="rounded-xl">
      <Plus className="size-4" />{t("Report Incident")}
    </Button>
    {open && <IncidentForm jobs={jobs} onClose={() => setOpen(false)} onSaved={() => onSaved?.()} />}
  </>;
}

function IncidentForm({ jobs, incident, onClose, onSaved }: {
  jobs: IncidentJobs;
  incident?: Incident;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { locale, t, incidentLabel } = useSafetyLabels();
  const { data: owner } = useSuspenseQuery(ownerContextOptions);
  const queryClient = useQueryClient();
  const [jobId, setJobId] = useState(incident?.job_id ?? "");
  const [type, setType] = useState<IncidentType>(incident ? normalizeIncidentType(incident.type) : "accident");
  const [description, setDescription] = useState(incident?.description ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ kind: "description" } | { kind: "save"; detail?: string } | null>(null);

  async function submitIncident(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const trimmedDescription = description.trim();
    if (!trimmedDescription) {
      setError({ kind: "description" });
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = { company_id: owner.companyId, job_id: jobId || null, type, description: trimmedDescription };
      const result = incident
        ? await supabase.from("incidents").update(payload)
            .eq("id", incident.id).eq("company_id", owner.companyId).select("id").single()
        : await supabase.from("incidents").insert({ ...payload, reported_by: owner.ownerId });
      if (result.error) throw new Error(result.error.message);
      void queryClient.invalidateQueries({ queryKey: ["incidents", owner.companyId] });
      toast.success(t(incident ? "Incident updated" : "Incident reported"));
      onSaved();
      onClose();
    } catch (error) {
      setError({ kind: "save", detail: error instanceof Error ? error.message : undefined });
    } finally {
      setSaving(false);
    }
  }

  return <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}>
    <DialogContent lang={locale} className="max-h-[90dvh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>{t(incident ? "Edit Incident" : "Report Incident")}</DialogTitle>
        <DialogDescription>{t("Record what happened and optionally link a job.")}</DialogDescription>
      </DialogHeader>
      <form onSubmit={event => void submitIncident(event)} className="space-y-4">
        <label className="grid gap-1 text-sm font-medium">
          {t("Incident type")}
          <select required value={type} onChange={event => setType(event.target.value as IncidentType)} className="h-10 rounded-lg border border-input bg-background px-3 font-normal">
            {incidentTypes.map(option => <option key={option} value={option}>{incidentLabel(option)}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">
          {t("Description")}
          <textarea required rows={4} maxLength={5000} value={description} onChange={event => setDescription(event.target.value)} className="rounded-lg border border-input bg-background px-3 py-2 font-normal" placeholder={t("Describe what happened and any immediate action taken.")} />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          {t("Related job (optional)")}
          <select value={jobId} onChange={event => setJobId(event.target.value)} className="h-10 rounded-lg border border-input bg-background px-3 font-normal">
            <option value="">{t("No job linked")}</option>
            {jobs.map(job => <option key={job.id} value={job.id}>{job.title} — {job.clients?.name ?? t("No customer")}</option>)}
          </select>
        </label>
        {error && <p role="alert" className="text-sm text-destructive">{error.kind === "description" ? t("Enter a description before submitting.") : <>{t("The incident could not be saved.")}{error.detail ? ` (${error.detail})` : ""}</>}</p>}
        <footer className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>{t("Cancel")}</Button>
          <Button type="submit" disabled={saving}>{t(saving ? "Saving…" : incident ? "Save Changes" : "Submit Report")}</Button>
        </footer>
      </form>
    </DialogContent>
  </Dialog>;
}
