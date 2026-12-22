import { useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ClipboardCheck, History, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;
type Permissions = { create_visits: boolean; edit_visits: boolean; submit_requests: boolean };
type Manager = { id: string; permissions: Permissions };
type Kind = "expense" | "leave" | "change";
type Decision = "approved" | "declined";
type Request = { id: string; kind: Kind; summary: string; details: string; amount_pence: number | null; leave_start: string | null;
  leave_end: string | null; status: "pending" | Decision; decision_note: string | null; created_at: string; decided_at: string | null; requester: string | null };
type Event = { id: string; actor: string; action: string; subject: string; occurred_at: string };
type Governance = { owner: boolean; permissions: Permissions; managers: Manager[]; requests: Request[]; activity: Event[] };

const categories = { expense: "Expense", leave: "Leave", change: "Significant change" } as const;
const actions: Record<string, string> = { visit_created: "Visit created by manager", visit_edited: "Visit edited by manager",
  approval_requested: "Approval requested", approval_approved: "Request approved", approval_declined: "Request declined", permissions_changed: "Manager permissions saved" };
const formatUK = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" });
const formatUKDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
const panel = "min-w-0 space-y-4 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:p-6";
const field = "mt-1 block w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm text-slate-950 focus-visible:ring-2 focus-visible:ring-blue-500";
async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const response = await db.rpc(name, args);
  if (response.error || response.data == null) throw new Error("This action could not be completed. Refresh branch access and try again.");
  return response.data as T;
}
export const branchGovernanceKey = (branch: string, viewer: string) => ["branch-governance", viewer, branch] as const;
export function useBranchGovernance(branch: string, viewer: string, enabled = true) {
  return useQuery({
    queryKey: branchGovernanceKey(branch, viewer), enabled: Boolean(enabled && branch && viewer),
    queryFn: () => rpc<Governance>("cleanma_branch_governance", { p_branch: branch }),
    refetchInterval: 30000, retry: false, gcTime: 0,
  });
}
export function BranchGovernance({ branch, viewer }: { branch: string; viewer: string }) {
  const result = useBranchGovernance(branch, viewer);
  const cache = useQueryClient();
  const refresh = async () => { await cache.invalidateQueries({ queryKey: branchGovernanceKey(branch, viewer) }); };
  if (result.isPending) return <p role="status" className="text-sm text-slate-600">Loading branch controls…</p>;
  if (result.isError || !result.data?.permissions || !Array.isArray(result.data.requests) || !Array.isArray(result.data.activity) || !Array.isArray(result.data.managers)) return <p role="alert" className="text-sm text-rose-800">Branch permissions and approvals could not be loaded.</p>;
  const data = result.data;
  return <div className="space-y-4">
    {data.owner && <section className={panel} aria-label="Manager permissions">
      <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-950"><ShieldCheck aria-hidden="true" className="size-5 text-blue-700" />Manager permissions</h3>
      <p className="text-sm text-slate-600">Adjust what each manager can do in this branch. All managers still have read-only access to the branch schedule. Changes do not give access to any other branch.</p>
      {data.managers.length ? <ManagerPanel branch={branch} managers={data.managers} refresh={refresh} />
        : <p className="rounded-xl border border-dashed p-3 text-sm text-slate-600">Grant a manager access above before adjusting permissions.</p>}
    </section>}
    <section className={panel} aria-label="Approval Centre">
      <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-950"><ClipboardCheck aria-hidden="true" className="size-5 text-blue-700" />Approval Centre</h3>
      <p className="text-sm text-slate-600">Keep decisions for expenses, leave and significant changes together. An approval records a decision only. It does not pay an expense, book leave or change a rota.</p>
      {!data.owner && (data.permissions.submit_requests ? <ApprovalForm branch={branch} refresh={refresh} />
        : <p className="text-sm text-slate-600">Your owner has not enabled new approval requests for this branch.</p>)}
      {data.requests.length ? <ul className="space-y-2">
        {data.requests.map(request => <li key={request.id} className="space-y-2 rounded-xl border border-slate-200 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="break-words text-sm font-semibold text-slate-950">{request.summary}</h4>
            <span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-medium capitalize text-blue-900">{request.status}</span>
          </div>
          <p className="text-xs text-slate-600">{categories[request.kind]} · {formatUK.format(new Date(request.created_at))}
            {request.amount_pence != null ? " · " + gbp.format(request.amount_pence / 100) : ""}
            {request.leave_start && request.leave_end ? " · " + formatUKDate.format(new Date(request.leave_start)) + " to " + formatUKDate.format(new Date(request.leave_end)) : ""}
          </p>
          {request.requester && <p className="break-all text-xs text-slate-600">Manager account: {request.requester}</p>}
          <p className="whitespace-pre-wrap break-words text-sm text-slate-700">{request.details}</p>
          {request.decision_note && <p className="break-words rounded-lg bg-slate-50 p-2 text-sm text-slate-700"><strong>Decision note:</strong> {request.decision_note}</p>}
          {data.owner && request.status === "pending" && <DecisionForm branch={branch} request={request} refresh={refresh} />}
        </li>)}
      </ul> : <p className="rounded-xl border border-dashed p-3 text-sm text-slate-600">No requests to show.</p>}
      {data.requests.length === 100 && <p className="text-xs text-slate-600">Showing up to 100 requests, with the oldest pending requests first.</p>}
    </section>
    {data.owner && <section className={panel} aria-label="Manager activity">
      <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-950"><History aria-hidden="true" className="size-5 text-blue-700" />Manager activity</h3>
      <p className="text-sm text-slate-600">Recorded branch schedule changes, approval decisions and permission updates from this feature onward. The latest 100 events are shown.</p>
      {data.activity.length ? <ol className="divide-y rounded-xl border border-slate-200 px-3">{data.activity.map(event => <li key={event.id} className="space-y-0.5 py-3 text-sm">
        <p className="font-medium text-slate-950">{actions[event.action] || "Branch action recorded"}</p>
        <p className="text-xs text-slate-600">{formatUK.format(new Date(event.occurred_at))} UK</p>
        <p className="break-all text-xs text-slate-600">Account {event.actor} · Record {event.subject}</p>
      </li>)}</ol> : <p className="rounded-xl border border-dashed p-3 text-sm text-slate-600">No activity recorded yet.</p>}
    </section>}
  </div>;
}

function ManagerPanel({ branch, managers, refresh }: { branch: string; managers: Manager[]; refresh: () => Promise<void> }) {
  const [id, setId] = useState(managers[0]?.id ?? "");
  const assigned = managers.find(manager => manager.id === id) ?? managers[0];
  if (!assigned) return null;
  return <div className="space-y-3">
    <label className="block text-sm font-medium">Manager account
      <select className={field} value={assigned.id} onChange={event => setId(event.target.value)}>
        {managers.map(manager => <option key={manager.id} value={manager.id}>{manager.id}</option>)}
      </select>
    </label>
    <ManagerForm key={assigned.id} branch={branch} manager={assigned} refresh={refresh} />
  </div>;
}

function ManagerForm({ branch, manager, refresh }: { branch: string; manager: Manager; refresh: () => Promise<void> }) {
  const [draft, setDraft] = useState<Permissions | null>(null);
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState(""), [error, setError] = useState("");
  const rights = draft ?? manager.permissions;
  const choices = [["create_visits","Create scheduled visits"],["edit_visits","Edit future visits"],["submit_requests","Submit approval requests"]] as const;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return; setBusy(true); setNotice(""); setError("");
    try {
      await rpc<boolean>("cleanma_set_manager_permissions", { p_branch: branch,p_manager: manager.id,
        p_create: rights.create_visits,p_edit: rights.edit_visits,p_submit: rights.submit_requests });
      await refresh(); setDraft(null); setNotice("Manager permissions updated.");
    } catch { setError("Permissions could not be saved. Check that the manager is still assigned."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={save} className="space-y-3 rounded-xl bg-slate-50 p-3">
    <fieldset disabled={busy} className="flex flex-wrap gap-3">
      <legend className="sr-only">Manager permissions</legend>
      {choices.map(([key,label]) => <label className="flex items-center gap-2 text-sm" key={key}>
        <input type="checkbox" className="accent-blue-700" checked={rights[key]} onChange={event => {
          setDraft({ ...rights,[key]:event.target.checked });setNotice("");
        }} />{label}
      </label>)}
    </fieldset>
    <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save manager permissions"}</Button>
    {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
    {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
  </form>;
}

function ApprovalForm({ branch, refresh }: { branch: string; refresh: () => Promise<void> }) {
  const [kind,setKind] = useState<Kind>("expense");
  const [busy,setBusy] = useState(false),[error,setError] = useState(""),[notice,setNotice] = useState("");
  const key = useRef<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const amounts = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(values.get("amount") ?? "").trim());
    const pence = amounts ? 100*Number(amounts[1])+Number((amounts[2] ?? "").padEnd(2,"0")) : null;
    if (kind==="expense" && (pence===null || pence<1 || pence>10000000)) {
      setError("Enter a GBP amount between £0.01 and £100,000."); return;
    }
    setError(""); setNotice(""); setBusy(true);
    try {
      key.current ??= crypto.randomUUID();
      await rpc<string>("cleanma_submit_branch_approval", {
        p_branch: branch,p_key:key.current,p_kind:kind,p_summary:values.get("summary"),p_details:values.get("details"),
        p_amount:kind==="expense"?pence:null,p_leave_start:kind==="leave"?values.get("start"):null,p_leave_end:kind==="leave"?values.get("end"):null,
      });
      form.reset(); setKind("expense"); key.current=null; await refresh(); setNotice("Request sent for owner approval.");
    } catch { setError("Request was not confirmed. Check your details and access, then retry."); }
    finally { setBusy(false); }
  }
  return <form className="space-y-2 rounded-xl bg-slate-50 p-3" onSubmit={submit} onChange={()=>{key.current=null;setNotice("");}}>
    <fieldset disabled={busy} className="grid gap-2 sm:grid-cols-2">
      <legend className="pb-2 text-sm font-semibold">New request</legend>
      <label className="text-sm">Request type<select className={field} value={kind} onChange={event=>setKind(event.target.value as Kind)}>
        {Object.entries(categories).map(([value,label])=><option value={value} key={value}>{label}</option>)}
      </select></label>
      <label className="text-sm">Short title<input className={field} name="summary" required minLength={3} maxLength={120} /></label>
      {kind==="expense" && <label className="text-sm">Amount (GBP)<input className={field} name="amount" inputMode="decimal" placeholder="0.00" maxLength={9} required /></label>}
      {kind==="leave" && <>
        <label className="text-sm">First leave day<input className={field} name="start" type="date" required /></label>
        <label className="text-sm">Last leave day<input className={field} name="end" type="date" required /></label>
      </>}
      <label className="text-sm sm:col-span-2">Details for the owner<textarea className={field} name="details" rows={3} required minLength={10} maxLength={2500} /></label>
    </fieldset>
    <p className="text-xs text-slate-600">Do not include bank details, medical information or credentials.</p>
    <Button type="submit" disabled={busy}>{busy ? "Sending…" : "Request approval"}</Button>
    {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
    {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
  </form>;
}

function DecisionForm({ branch,request,refresh }: { branch: string; request: Request; refresh: () => Promise<void> }) {
  const [busy,setBusy] = useState(false),[error,setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const values = new FormData(event.currentTarget);
    if (!window.confirm("Record this decision? It does not pay an expense, book leave or edit a rota.")) return;
    setBusy(true); setError("");
    try {
      const saved = await rpc<boolean>("cleanma_decide_branch_approval", {
        p_branch:branch,p_id:request.id,p_decision:values.get("decision"),p_reason:values.get("reason"),
      });
      await refresh();
      if (!saved) setError("This request was already decided or is no longer available.");
    } catch { setError("Decision could not be saved."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="space-y-2 rounded-lg bg-slate-50 p-3">
    <fieldset disabled={busy} className="grid gap-2 sm:grid-cols-2">
      <legend className="pb-2 text-sm font-semibold">Record a decision</legend>
      <label className="text-sm">Outcome<select name="decision" className={field} required defaultValue="">
        <option value="" disabled>Choose an outcome</option><option value="approved">Approve</option><option value="declined">Decline</option>
      </select></label>
      <label className="text-sm">Decision note<input name="reason" className={field} required minLength={3} maxLength={500} /></label>
    </fieldset>
    <Button type="submit" variant="outline" size="sm" disabled={busy}>{busy ? "Saving…" : "Save decision"}</Button>
    {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
  </form>;
}
