import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, Boxes, ClipboardCheck, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

type Choice = { id: string; name: string };
type BranchOperationsData = {
  stock: { sku: string; label: string; quantity: number }[];
  movements: { id: string; sku: string; quantity: number; source: string | null; destination: string; direction: "received" | "in" | "out"; created_at: string }[];
  inspections: { id: string; customer: string; location: string; score: number; notes: string; created_at: string }[];
  territories: string[];
};
const panels = [
  { id: "stock", label: "Stock & transfers", icon: Boxes },
  { id: "quality", label: "Quality inspections", icon: ClipboardCheck },
  { id: "territory", label: "Postcode territories", icon: MapPin },
] as const;
const inputClass = "min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950";
const formClass = "min-w-0 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4";
const ukDate = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", dateStyle: "medium", timeStyle: "short" });
const exactErrors = new Set([
  "Stock can only move within your company.", "Not enough stock at the source branch.",
  "Use a valid SKU, quantity and different destination.", "Enter a stock item name.",
  "This stock request was already used.", "Choose a customer assigned to this branch.",
  "Enter a site, a score from 0 to 100, and notes up to 2,000 characters.",
  "Enter a UK postcode or its outward district, such as SW1A.",
  "That postcode district is already assigned to a different branch.",
]);
async function rpc<T>(name: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(name as never, args as never);
  if (error) throw new Error(exactErrors.has(error.message) ? error.message : "This request could not be completed. Check branch access and try again.");
  return data as T;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid min-w-0 gap-1 text-sm font-medium">{label}{children}</label>;
}

/** Mount in the active standalone owner's branch workspace; all RPCs also enforce owner/entitlement checks. */
export function BranchOperations({ branch, branches, customers }: { branch: string; branches: readonly Choice[]; customers: readonly Choice[] }) {
  const [panel, setPanel] = useState<typeof panels[number]["id"]>("stock");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const stockRequest = useRef<{ payload: string; id: string } | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const read = useQuery({
    queryKey: ["advanced-branch-operations", branch],
    queryFn: () => rpc<BranchOperationsData>("cleanma_branch_operations", { branch }),
    retry: false,
  });
  const destinations = branches.filter(item => item.id !== branch);
  async function perform(action: () => Promise<unknown>, confirm: string, form?: HTMLFormElement) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true); setNotice(""); setError("");
    try {
      await action();
      form?.reset();
      setNotice(confirm);
      void read.refetch();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "This request could not be completed.");
    } finally { pending.current = false; setBusy(false); }
  }
  function recordStock(event: FormEvent<HTMLFormElement>, transfer: boolean) {
    event.preventDefault();
    const element = event.currentTarget, fields = new FormData(element);
    const request = { branch, destination: transfer ? String(fields.get("destination") ?? "") : null,
      item_sku: String(fields.get("sku") ?? "").trim().toUpperCase(),
      item_label: transfer ? null : String(fields.get("name") ?? "").trim(),
      units: Number(fields.get("quantity")) };
    if (transfer && !destinations.some(v => v.id === request.destination)) return;
    const payload = JSON.stringify(request);
    void perform(async () => {
      const id = stockRequest.current?.payload === payload ? stockRequest.current.id : crypto.randomUUID();
      stockRequest.current = { payload, id };
      await rpc("cleanma_move_branch_stock", { ...request, request_id: id });
      stockRequest.current = null;
    }, transfer ? "Stock transferred." : "Stock received.", element);
  }
  const data = read.data;
  return <section aria-label="Branch operations" className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 text-slate-950 shadow-sm sm:p-6">
    <div>
      <h2 className="text-xl font-semibold">Branch operations</h2>
      <p className="mt-1 text-sm leading-relaxed text-slate-600">Manage stock, log quality checks and keep postcode territories organised for this branch.</p>
    </div>
    <div className="grid gap-2 sm:grid-cols-3" aria-label="Branch operations views" role="group">
      {panels.map(({ id, label, icon: Icon }) => <Button key={id} type="button" variant={panel === id ? "default" : "outline"}
        aria-pressed={panel === id} className="min-h-10 justify-start whitespace-normal text-left" onClick={() => { setPanel(id); setError(""); setNotice(""); }}>
        <Icon aria-hidden="true" className="size-4 shrink-0" />{label}
      </Button>)}
    </div>
    {notice && <p className="text-sm text-emerald-900" role="status">{notice}</p>}
    {error && <p className="text-sm text-red-900" role="alert">{error}</p>}
    {read.isPending && <p role="status" className="text-sm">Loading branch operations…</p>}
    {read.isError && <div className="space-y-2"><p role="alert" className="text-sm">Branch operations could not be loaded.</p><Button type="button" variant="outline" onClick={() => void read.refetch()}>Try again</Button></div>}
    {data && panel === "stock" && <>
      <div className="grid gap-3 lg:grid-cols-2">
        <form className={formClass} onSubmit={event => recordStock(event, false)}>
          <h3 className="font-semibold">Receive stock</h3>
          <Field label="Item SKU"><Input name="sku" required maxLength={40} /></Field>
          <Field label="Item name"><Input name="name" required maxLength={100} /></Field>
          <Field label="Units received"><Input name="quantity" type="number" required min={1} max={1000000} /></Field>
          <Button disabled={busy}>Receive stock</Button>
        </form>
        <form className={formClass} onSubmit={event => recordStock(event, true)}>
          <h3 className="font-semibold">Transfer stock</h3>
          {destinations.length && data.stock.some(x => x.quantity > 0) ? <>
            <Field label="Stock item"><select required name="sku" className={inputClass} defaultValue=""><option value="">Choose an item…</option>{data.stock.filter(x => x.quantity > 0).map(x => <option value={x.sku} key={x.sku}>{x.label} ({x.quantity} available)</option>)}</select></Field>
            <Field label="Destination branch"><select required name="destination" className={inputClass} defaultValue=""><option value="">Choose a branch…</option>{destinations.map(x => <option value={x.id} key={x.id}>{x.name}</option>)}</select></Field>
            <Field label="Units to transfer"><Input name="quantity" type="number" required min={1} max={1000000} /></Field>
            <Button disabled={busy}><ArrowLeftRight aria-hidden="true" />Transfer stock</Button>
          </> : <p className="text-sm text-slate-600">You need another active branch and stock on hand to make a transfer.</p>}
        </form>
      </div>
      <div><h3 className="font-semibold">Stock on hand</h3>
        {!data.stock.length ? <p className="text-sm text-slate-600">No stock recorded yet.</p> : <ul className="mt-2 space-y-2 text-sm">
          {data.stock.map(x => <li key={x.sku} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3"><span className="min-w-0 break-words">{x.label} · {x.sku}</span><strong>{x.quantity} units</strong></li>)}
        </ul>}
      </div>
      <div><h3 className="font-semibold">Recent stock movements</h3>
        {!data.movements.length ? <p className="text-sm text-slate-600">No movements yet.</p> : <ul className="mt-2 space-y-2 text-sm">
          {data.movements.map(x => <li key={x.id} className="break-words rounded-xl border border-slate-200 p-3">
            <p className="font-medium">{x.quantity} × {x.sku} · {x.direction === "received" ? "Received" : x.direction === "in" ? `From ${x.source}` : `To ${x.destination}`}</p>
            <p className="text-slate-600">{ukDate.format(new Date(x.created_at))} UK time</p>
          </li>)}
        </ul>}
      </div>
    </>}
    {data && panel === "quality" && <>
      {customers.length > 0 ? <form className={formClass} onSubmit={event => {
        event.preventDefault();
        const form = event.currentTarget, values = new FormData(form);
        void perform(() => rpc("cleanma_record_branch_inspection", { branch, customer:values.get("customer"), site_name:values.get("site"),
          result_score:Number(values.get("score")), findings:values.get("notes") }), "Inspection recorded.", form);
      }}>
        <h3 className="font-semibold">Record a quality inspection</h3>
        <Field label="Inspection customer"><select className={inputClass} name="customer" required defaultValue=""><option value="">Choose a customer…</option>{customers.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
        <Field label="Site or area checked"><Input name="site" required maxLength={100} /></Field>
        <Field label="Quality score (0–100)"><Input name="score" type="number" required min={0} max={100} /></Field>
        <Field label="Findings and follow-up"><textarea className={inputClass} name="notes" rows={3} maxLength={2000} /></Field>
        <Button disabled={busy}>Save inspection</Button>
      </form> : <p className="text-sm text-slate-600">Assign a customer to this branch before recording an inspection.</p>}
      <h3 className="font-semibold">Recent inspections</h3>
      {!data.inspections.length && <p className="text-sm text-slate-600">No inspections recorded yet.</p>}
      <ul className="space-y-2">{data.inspections.map(x => <li key={x.id} className="space-y-1 break-words rounded-xl border border-slate-200 p-3 text-sm">
        <p className="font-semibold">{x.customer} · {x.location} · {x.score}/100</p>
        <p className="text-slate-600">{ukDate.format(new Date(x.created_at))} UK time</p>
        {x.notes && <p className="whitespace-pre-wrap">{x.notes}</p>}
      </li>)}</ul>
    </>}
    {data && panel === "territory" && <>
      <form className={formClass} onSubmit={event => {
        event.preventDefault();
        const form = event.currentTarget;
        const postcode = new FormData(form).get("postcode");
        void perform(() => rpc("cleanma_set_branch_territory", { branch, postcode, remove_district:false }), "Territory assigned.", form);
      }}>
        <h3 className="font-semibold">Assign a postcode district</h3>
        <p className="text-sm text-slate-600">Enter a UK postcode or outward district, for example SW1A 1AA or SW1A. A district can belong to only one branch.</p>
        <Field label="UK postcode or district"><Input name="postcode" required maxLength={12} placeholder="SW1A" autoComplete="off" /></Field>
        <Button disabled={busy}>Assign district</Button>
      </form>
      {!data.territories.length && <p className="text-sm text-slate-600">No postcode districts assigned.</p>}
      <ul className="space-y-2">{data.territories.map(district => <li key={district} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2">
        <strong>{district}</strong>
        <Button type="button" variant="outline" size="sm" disabled={busy} aria-label={`Remove district ${district}`}
          onClick={() => void perform(() => rpc("cleanma_set_branch_territory", { branch, postcode:district, remove_district:true }), "District removed.")}>Remove</Button>
      </li>)}</ul>
    </>}
  </section>;
}
