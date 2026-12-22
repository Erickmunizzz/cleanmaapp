import { BranchWorkforce } from "./BranchWorkforce";
import { BranchGovernance, useBranchGovernance } from "./BranchGovernance";
import { BranchOperations } from "./BranchOperations";
import { nextBranchWeek } from "@/lib/standalone-visit-summaries";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Choice = { id: string; name: string };
type OwnerData = { capacity: number; branches: (Choice & { enabled: boolean; teams: number; upcoming: number })[]; customers: Choice[]; staff: Choice[] };
type Team = Choice & { staff: Choice[] };
type Visit = { id: string; title: string; scheduled_date: string; duration_minutes: number; status: string; customer: string; cleaner: string; team: string; customer_id: string; staff_id: string; team_id: string };
type Schedule = { customers: Choice[]; teams: Team[]; visits: Visit[]; managers: string[] };
type Action = { name: string; fields?: { key: string; title: string; choices?: Choice[] }[] };

const field = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";
const box = "space-y-4 rounded-xl border border-border bg-card p-5";
const standaloneBox = "min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6";
const ownerSelect = "min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";
const london = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", dateStyle: "medium", timeStyle: "short" });

async function rpc<T>(name: string, args?: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(name as never, args as never);
  if (error) throw new Error(error.message);
  return data as T;
}

const errorText = (error: unknown) => error instanceof Error ? error.message : "Unable to complete this request. Please try again.";

function Select({ name, label, options, value, defaultValue, onChange }: { name: string; label: string; options: Choice[]; value?: string; defaultValue?: string; onChange?: (value: string) => void }) {
  return <label className="block space-y-1 text-sm"><span>{label}</span>
    <select name={name} className={field} value={value} defaultValue={defaultValue} onChange={onChange ? e => onChange(e.target.value) : undefined} required>
      <option value="">Choose…</option>{options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
    </select></label>;
}

export function BranchWorkspace() {
  const [account, setAccount] = useState<string | null>(null);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [branch, setBranch] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState(false);
  function refresh() {
    return supabase.auth.getUser().then(async ({ data, error: authError }) => {
      if (!data.user && authError?.name !== "AuthSessionMissingError" && authError) throw authError;
      const user = data.user;
      setAccount(user?.email_confirmed_at ? user.id : null);
      if (!user) { setChoices([]); setBranch(""); return; }
      const rows = await rpc<Choice[]>("cleanma_my_managed_branches");
      setChoices(rows);
      setBranch(current => rows.some(row => row.id === current) ? current : rows[0]?.id ?? "");
    });
  }
  useEffect(() => {
    let live = true;
    const load = () => void refresh().catch(e => { if (live) setError(errorText(e)); }).finally(() => { if (live) setLoading(false); });
    load();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") { setAccount(null); setChoices([]); setBranch(""); }
      else if (event !== "TOKEN_REFRESHED" && event !== "INITIAL_SESSION") { clearTimeout(timer); timer = setTimeout(load, 0); }
    });
    return () => { live = false; clearTimeout(timer); data.subscription.unsubscribe(); };
  }, []);
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setAction(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    const create = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "create";
    try {
      const response = create
        ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + "/admin/branch-manager" } })
        : await supabase.auth.signInWithPassword({ email, password });
      if (response.error) throw response.error;
      if (!response.data.session) setNotice("If this address can register, check your inbox to confirm your email, then return here to sign in.");
      else await refresh();
    } catch (e) { setError(errorText(e)); } finally { setAction(false); }
  }
  return <main className="mx-auto max-w-5xl space-y-5 p-5 md:p-8">
    <h1 className="text-3xl font-bold">Branch manager workspace</h1>
    <p className="text-sm text-muted-foreground">Schedule visits for the branches your CleanMa company owner has assigned to you.</p>
    {error && <p role="alert" className="text-danger">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {loading ? <p role="status">Checking your account…</p> : !account ? <form onSubmit={signIn} className={box+" max-w-lg"}>
      <p>Use a separate branch manager account. This does not create a company or grant access on its own.</p>
      <label className="block text-sm">Email<Input name="email" type="email" autoComplete="email" required /></label>
      <label className="block text-sm">Password<Input name="password" type="password" minLength={8} autoComplete="current-password" required /></label>
      <div className="flex flex-wrap gap-2"><Button type="submit" disabled={action}>Sign in</Button><Button type="submit" value="create" variant="outline" disabled={action}>Create manager account</Button></div>
    </form> : <>
      <section className={box}>
        {choices.length === 0 ? <>
          <p>No branch is assigned to this account. Share your account ID with your company owner. Do not share your password.</p>
          <p className="break-all font-mono text-sm">{account}</p>
          <Button variant="outline" onClick={() => void navigator.clipboard.writeText(account).then(() => setNotice("Account ID copied."), () => setNotice("Select and copy the account ID shown above."))}>Copy account ID</Button>{" "}
          <Button variant="outline" onClick={() => void refresh().catch(e => setError(errorText(e)))}>Check access again</Button>{" "}
        </> : <Select name="branch" label="Branch" options={choices} value={branch} onChange={setBranch} />}
        <Button variant="ghost" onClick={() => void supabase.auth.signOut().then(({ error: signOutError }) => { if (signOutError) setError(errorText(signOutError)); })}>Sign out</Button>
      </section>
      {branch && <BranchSchedule key={account + ":" + branch} id={branch} managerAccount={account} />}
    </>}
  </main>;
}

export function OwnerBranches({standalone=false}: {standalone?: boolean} = {}) {
  const [data, setData] = useState<OwnerData | null>(null);
  const [branch, setBranch] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    const overview = await rpc<OwnerData>("cleanma_branch_owner_overview");
    setData(overview);
    setBranch(current => overview.branches.some(b => b.id === current && b.enabled)
      ? current : overview.branches.find(b => b.enabled)?.id ?? "");
  }
  useEffect(() => { void load().catch(e => setError(errorText(e))); }, []);
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form = event.currentTarget;
    try {
      const id = await rpc<string>("cleanma_create_branch", { branch_name: new FormData(form).get("name") });
      await load(); setBranch(id); form.reset();
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  return <section id={standalone ? "branch-workspace" : undefined} className="scroll-mt-6 space-y-5">
    {standalone ? <h2 className="text-2xl font-bold tracking-tight">Branches & Teams</h2> : <h1 className="text-3xl font-bold">Branches & Teams</h1>}
    {error && <p role="alert" className="text-danger">{error}</p>}
    {!data ? !error && <p role="status">Loading branches…</p> : <>
      <div className={standalone ? standaloneBox : box}>
        <p className={standalone ? "text-sm font-semibold text-slate-800" : undefined}>{standalone ? `${data.branches.length} of ${data.capacity} branches in use` : `${data.branches.length} additional ${data.branches.length===1 ? "branch" : "branches"} · ${data.capacity} purchased ${data.capacity===1 ? "slot" : "slots"}`}</p>
        {!data.capacity && <p>This workspace does not have an active Advanced Multi-branch add-on.</p>}
        {data.capacity > 0 && data.branches.length < data.capacity && <form onSubmit={create} className="flex flex-wrap items-end gap-2">
          <label className="text-sm">Branch name<Input name="name" required maxLength={100} /></label><Button disabled={busy}>Add branch</Button>
        </form>}
        {data.branches.length > 0 && <ul className={standalone ? "grid gap-2 text-sm sm:grid-cols-2" : "list-disc pl-5 text-sm"}>
          {data.branches.map(item => <li key={item.id} className={standalone ? "min-w-0 rounded-xl border border-slate-200 bg-slate-50/60 p-3" : undefined}>
            {standalone ? <span className="block break-words font-semibold text-slate-950">{item.name}</span> : item.name+" "}
            {item.enabled ? <span className={standalone ? "mt-1 block text-slate-600" : "text-muted-foreground"}>
              {standalone ? "" : "· "}{item.teams} teams · {item.upcoming} upcoming visits</span> : "(not covered by current add-on quantity)"}
          </li>)}</ul>}
        {branch && <Select name="branch" label="Manage branch" options={data.branches.filter(b => b.enabled)} value={branch} onChange={setBranch} />}
      </div>
      {branch ? <BranchSchedule key={branch} id={branch} owner={data} refreshOwner={load} showWorkload={standalone} />
        : standalone && <p id="branch-schedule" className="scroll-mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-700">Select or create an active branch to review its schedule.</p>}
    </>}
  </section>;
}

function BranchSchedule({ id, owner, refreshOwner, showWorkload = false, managerAccount }: { id: string; owner?: OwnerData; refreshOwner?: () => Promise<void>; showWorkload?: boolean; managerAccount?: string }) {
  const viewer = managerAccount ?? "owner";
  const [openGovernance,setOpenGovernance] = useState(false);
  const showGovernance = Boolean(managerAccount || (owner && showWorkload && openGovernance));
  const governance = useBranchGovernance(id, viewer, showGovernance);
  const caps = !governance.isError ? governance.data?.permissions : undefined;
  const mayCreate = Boolean(owner || caps?.create_visits);
  const mayEdit = Boolean(owner || caps?.edit_visits);
  const [data, setData] = useState<Schedule | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [team, setTeam] = useState("");
  const [editing, setEditing] = useState<Visit | null>(null);
  const [scheduleTeam, setScheduleTeam] = useState("");
  const [scheduleCleaner, setScheduleCleaner] = useState("");
  const [showOperations,setShowOperations] = useState(false);
  const [showWorkforce,setShowWorkforce] = useState(false);
  async function load() {
    try { setData(await rpc<Schedule>("cleanma_branch_schedule", { branch: id })); }
    catch (e) { setData(null); throw e; }
  }
  useEffect(() => { void load().catch(e => setError(errorText(e))); }, [id]);
  async function configure(event: FormEvent<HTMLFormElement>, action: string) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const element = event.currentTarget;
    const values = new FormData(element);
    try {
      await rpc("cleanma_branch_owner_config", { branch: id, action, target: values.get("target"), team: values.get("team"), label: values.get("label") });
      await Promise.all([load(), refreshOwner?.(), showGovernance ? governance.refetch() : undefined]); element.reset(); setNotice("Branch settings saved.");
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const element = event.currentTarget;
    const values = new FormData(element);
    try {
      const date = String(values.get("date")), time = String(values.get("time"));
      // Let the browser resolve the explicitly labelled local time. All stored timestamps are UTC.
      const instant = new Date(date+"T"+time);
      if (!Number.isFinite(instant.getTime())) throw new Error("Choose a valid date and time.");
      const [hours, mins] = time.split(":").map(Number);
      if (instant.getHours() !== hours || instant.getMinutes() !== mins) throw new Error("This local time does not exist. Choose another time.");
      await rpc("cleanma_save_branch_visit", { branch: id, team, customer: values.get("customer"), cleaner: values.get("cleaner"),
        visit_title: values.get("title"), starts_at: instant.toISOString(), minutes: Number(values.get("minutes")), existing_job: editing?.id ?? null });
      await load(); if (showGovernance) void governance.refetch(); setEditing(null); setTeam(""); element.reset(); setNotice("Visit saved.");
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  const standaloneView = Boolean(owner && showWorkload);
  const loadedVisits = data?.visits ?? [];
  const week = standaloneView && data ? nextBranchWeek(loadedVisits, new Date()) : null;
  const filteredVisits = standaloneView ? loadedVisits.filter(visit =>
    (!scheduleTeam || visit.team_id === scheduleTeam) && (!scheduleCleaner || visit.staff_id === scheduleCleaner))
    : loadedVisits;
  const scheduleCleaners = standaloneView
    ? [...new Map(loadedVisits.map(visit => [visit.staff_id, visit.cleaner])).entries()].sort((a, b) => a[1].localeCompare(b[1], "en-GB"))
    : [];
  const selected = data?.teams.find(t => t.id === team);
  const editInstant = editing ? new Date(editing.scheduled_date) : null;
  const pad = (n: number) => String(n).padStart(2, "0");
  const editDate = editInstant ? `${editInstant.getFullYear()}-${pad(editInstant.getMonth() + 1)}-${pad(editInstant.getDate())}` : undefined;
  const editTime = editInstant ? `${pad(editInstant.getHours())}:${pad(editInstant.getMinutes())}` : undefined;
  const ops: Action[] = data && owner ? [
    { name: "create_team", fields: [{ key: "label", title: "Team name" }] },
    ...(owner.customers.length ? [{ name: "assign_customer", fields: [{ key: "target", title: "Customer", choices: owner.customers }] }] : []),
    ...(data.customers.length ? [{ name: "unassign_customer", fields: [{ key: "target", title: "Assigned customer", choices: data.customers }] }] : []),
    ...(data.teams.length && owner.staff.length ? [{ name: "assign_staff", fields: [{ key: "target", title: "Staff member", choices: owner.staff }, { key: "team", title: "Team", choices: data.teams }] }] : []),
    { name: "grant_manager", fields: [{ key: "target", title: "Verified manager account ID" }] },
    ...(data.managers.length ? [{ name: "revoke_manager", fields: [{ key: "target", title: "Manager account", choices: data.managers.map(user => ({ id:user,name:user })) }] }] : []),
  ] : [];
  const column = { create_team: "Create team", assign_customer: "Assign customer", unassign_customer: "Remove customer", assign_staff: "Assign staff", grant_manager: "Grant manager access", revoke_manager: "Revoke manager access" };
  return <section className="space-y-4">
    {error && <p role="alert" className="text-danger">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {!data ? !error && <p role="status">Loading branch schedule…</p> : <>
      {owner && <section className={standaloneView ? standaloneBox : box}>
        <h2 className="text-xl font-semibold">Team and access settings</h2>
        <p className="text-sm">Managers only see schedules for their assigned branches. To add a manager, <a className="underline" href="/admin/branch-manager">share the branch manager page</a> and ask for their verified account ID.</p>
        <div className="grid gap-4 md:grid-cols-2">
          {ops.map(op => <form key={op.name} className="space-y-2 rounded-md border border-border p-3" onSubmit={e => void configure(e,op.name)}>
            {op.fields?.map(f => f.choices ? <Select key={f.key} name={f.key} label={f.title} options={f.choices} />
              : <label key={f.key} className="block text-sm">{f.title}<Input name={f.key} maxLength={100} required /></label>)}
            <Button type="submit" size="sm" variant="outline" disabled={busy}>{column[op.name as keyof typeof column]}</Button>
          </form>)}
        </div>
        {data.teams.map(row => <div key={row.id} className="text-sm"><p className="font-semibold">{row.name}</p>
          {row.staff.length === 0 ? <p>No assigned staff.</p> : <ul className="space-y-1">{row.staff.map(person => <li key={person.id}>
            <form onSubmit={e => void configure(e,"unassign_staff")} className="flex items-center gap-2">
              <span>{person.name}</span><input type="hidden" name="team" value={row.id} /><input type="hidden" name="target" value={person.id} />
              <Button size="sm" variant="ghost" disabled={busy}>Remove from team</Button>
            </form></li>)}</ul>}
        </div>)}
      </section>}
      {standaloneView && owner && <section className={standaloneBox}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-xl font-semibold">Branch operations</h2><p className="text-sm text-slate-600">Inventory, transfers, inspections and postcode territories.</p></div>
          <Button type="button" variant="outline" aria-expanded={showOperations} onClick={()=>setShowOperations(value=>!value)}>{showOperations?"Hide operations":"Open operations"}</Button>
        </div>
        {showOperations && <BranchOperations key={id} branch={id} branches={owner.branches.filter(item=>item.enabled)} customers={data.customers} />}
      </section>}
      <section id={standaloneView ? "branch-schedule" : undefined} className={standaloneView ? standaloneBox+" scroll-mt-6" : box}>
        <h2 className="text-xl font-semibold">Branch schedule</h2>
        {week && <div className="rounded-2xl border border-blue-100 bg-blue-50/80 p-3 sm:p-4">
          <h3 className="font-semibold text-blue-950">Upcoming scheduled workload</h3>
          <p className="mt-1 text-sm leading-relaxed text-slate-700">Remaining today and the next six days, UK time. Based on up to 200 visits available in this schedule before list filters, not actual hours worked.</p>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:gap-3">
            <div className="rounded-xl bg-white p-2.5 ring-1 ring-blue-100 sm:p-3"><dt>Assigned visits</dt><dd className="mt-1 text-xl font-semibold text-blue-950 tabular-nums">{week.count}</dd></div>
            <div className="rounded-xl bg-white p-2.5 ring-1 ring-blue-100 sm:p-3"><dt>Scheduled time</dt><dd className="mt-1 text-xl font-semibold text-blue-950 tabular-nums">{Math.floor(week.minutes / 60)}h {week.minutes % 60}m</dd></div>
          </dl>
        </div>}
        {!owner && !mayCreate && !mayEdit && <p className="text-sm text-slate-600">This schedule is read-only for your account.</p>}
        {(editing ? mayEdit : mayCreate) && (data.customers.length === 0 || data.teams.length === 0
          ? <p className="text-sm">Assign a customer and a team before scheduling visits.</p>
          : <form key={editing?.id ?? "new"} onSubmit={save} className="grid items-end gap-3 sm:grid-cols-2">
            <h3 className="font-semibold sm:col-span-2">{editing ? "Edit visit" : "Schedule a visit"}</h3>
            <label className="block text-sm">Visit title<Input name="title" required maxLength={160} defaultValue={editing?.title} /></label>
            <Select name="customer" label="Customer" options={data.customers} {...(editing?.customer_id ? { defaultValue: editing.customer_id } : {})} />
            <Select name="team" label="Team" options={data.teams} value={team} onChange={setTeam} />
            <Select key={team} name="cleaner" label="Cleaner" options={selected?.staff ?? []} {...(editing?.staff_id ? { defaultValue: editing.staff_id } : {})} />
            <label className="block text-sm">Date<Input name="date" type="date" defaultValue={editDate} required /></label>
            <label className="block text-sm">Time (this device’s time zone)<Input name="time" type="time" defaultValue={editTime} required /></label>
            <label className="block text-sm">Duration in minutes<Input name="minutes" type="number" min={1} max={960} defaultValue={editing?.duration_minutes ?? 60} required /></label>
            <div className="flex gap-2"><Button type="submit" disabled={busy || !selected?.staff.length}>{editing ? "Save changes" : "Schedule visit"}</Button>{editing && <Button type="button" variant="outline" onClick={() => {setEditing(null);setTeam("");}}>Cancel</Button>}</div>
          </form>)}
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Showing up to 200 visits, from 14 days ago to 90 days ahead. Times below are UK time.</p>
          {standaloneView && loadedVisits.length > 0 && <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-medium">Filter by team
              <select value={scheduleTeam} onChange={event => setScheduleTeam(event.target.value)} className={ownerSelect}>
                <option value="">All teams</option>
                {data.teams.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium">Filter by cleaner
              <select value={scheduleCleaner} onChange={event => setScheduleCleaner(event.target.value)} className={ownerSelect}>
                <option value="">All cleaners</option>
                {scheduleCleaners.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            <p aria-live="polite" className="text-sm text-slate-600 sm:col-span-2">{filteredVisits.length} of {loadedVisits.length} available visits</p>
          </div>}
          {!loadedVisits.length && <p>No branch visits in this period.</p>}
          {loadedVisits.length > 0 && !filteredVisits.length && <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-700">No visits match these filters.</p>}
          {filteredVisits.map(visit => <article key={visit.id} className={`flex flex-wrap items-center justify-between gap-2 ${standaloneView ? "rounded-xl" : "rounded-md"} border border-border p-3 text-sm`}>
            <div className={standaloneView ? "min-w-0 break-words" : undefined}><p className="font-semibold">{visit.title}</p><p>{london.format(new Date(visit.scheduled_date))} · {visit.customer} · {visit.cleaner} · {visit.team} · {visit.status.replaceAll("_"," ")}</p></div>
            {mayEdit && visit.status === "scheduled" && new Date(visit.scheduled_date)>new Date() && <Button variant="outline" size="sm" onClick={() => { setEditing(visit);setTeam(visit.team_id); }}>Edit</Button>}
          </article>)}
        </div>
      </section>
      {standaloneView && <section className={standaloneBox}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="text-xl font-semibold">Workforce and cover</h2><p className="text-sm text-slate-600">Review missed arrivals, recorded overtime and available replacement staff.</p></div>
          <Button type="button" variant="outline" aria-expanded={showWorkforce} onClick={()=>setShowWorkforce(value=>!value)}>{showWorkforce?"Hide workforce":"Open workforce"}</Button>
        </div>
        {showWorkforce && <BranchWorkforce key={id} branchId={id} onAssignment={()=>void load().catch(e=>setError(errorText(e)))} />}
      </section>}
      {standaloneView && <div className={standaloneBox}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="text-xl font-semibold">Manager permissions and approvals</h2><p className="text-sm text-slate-600">Review scoped access, change history and pending decisions.</p></div>
          <Button type="button" variant="outline" aria-expanded={openGovernance} onClick={()=>setOpenGovernance(value=>!value)}>{openGovernance?"Hide governance":"Open governance"}</Button>
        </div>
        {openGovernance && <BranchGovernance branch={id} viewer={viewer} />}
      </div>}
      {managerAccount && <BranchGovernance branch={id} viewer={viewer} />}
    </>}
  </section>;
}
