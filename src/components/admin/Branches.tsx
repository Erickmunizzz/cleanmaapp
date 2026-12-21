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
      {branch && <BranchSchedule key={branch} id={branch} />}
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
  return <section className="space-y-5">
    <h1 className="text-3xl font-bold">Branches & Teams</h1>
    {error && <p role="alert" className="text-danger">{error}</p>}
    {!data ? !error && <p role="status">Loading branches…</p> : <>
      <div className={box}>
        <p>{standalone ? `${data.branches.length} of ${data.capacity} branches in use` : `${data.branches.length} additional ${data.branches.length===1 ? "branch" : "branches"} · ${data.capacity} purchased ${data.capacity===1 ? "slot" : "slots"}`}</p>
        {!data.capacity && <p>This workspace does not have an active Advanced Multi-branch add-on.</p>}
        {data.capacity > 0 && data.branches.length < data.capacity && <form onSubmit={create} className="flex flex-wrap items-end gap-2">
          <label className="text-sm">Branch name<Input name="name" required maxLength={100} /></label><Button disabled={busy}>Add branch</Button>
        </form>}
        {data.branches.length > 0 && <ul className="list-disc pl-5 text-sm">
          {data.branches.map(item => <li key={item.id}>{item.name} {item.enabled ? <span className="text-muted-foreground">· {item.teams} teams · {item.upcoming} upcoming visits</span> : "(not covered by current add-on quantity)"}</li>)}</ul>}
        {branch && <Select name="branch" label="Manage branch" options={data.branches.filter(b => b.enabled)} value={branch} onChange={setBranch} />}
      </div>
      {branch && <BranchSchedule key={branch} id={branch} owner={data} refreshOwner={load} />}
    </>}
  </section>;
}

function BranchSchedule({ id, owner, refreshOwner }: { id: string; owner?: OwnerData; refreshOwner?: () => Promise<void> }) {
  const [data, setData] = useState<Schedule | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [team, setTeam] = useState("");
  const [editing, setEditing] = useState<Visit | null>(null);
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
      await Promise.all([load(), refreshOwner?.()]); element.reset(); setNotice("Branch settings saved.");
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
      await load(); setEditing(null); setTeam(""); element.reset(); setNotice("Visit saved.");
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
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
      {owner && <section className={box}>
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
      <section className={box}>
        <h2 className="text-xl font-semibold">Branch schedule</h2>
        {data.customers.length === 0 || data.teams.length === 0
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
          </form>}
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Showing up to 200 visits, from 14 days ago to 90 days ahead. Times below are UK time.</p>
          {data.visits.length === 0 && <p>No branch visits in this period.</p>}
          {data.visits.map(visit => <article key={visit.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3 text-sm">
            <div><p className="font-semibold">{visit.title}</p><p>{london.format(new Date(visit.scheduled_date))} · {visit.customer} · {visit.cleaner} · {visit.team} · {visit.status.replaceAll("_"," ")}</p></div>
            {visit.status === "scheduled" && new Date(visit.scheduled_date)>new Date() && <Button variant="outline" size="sm" onClick={() => { setEditing(visit);setTeam(visit.team_id); }}>Edit</Button>}
          </article>)}
        </div>
      </section>
    </>}
  </section>;
}
