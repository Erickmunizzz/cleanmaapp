import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Images } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { prepareClientIssuePhoto } from "./StandaloneClientInteractions";

const db = supabase as unknown as SupabaseClient;
const accepted = "image/jpeg,image/png,image/webp";
type Row = { id: string; title: string; scheduled_date: string; status: string };
const time = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" });
async function rpc<T>(action: string, data: Record<string,string> = {}) {
  const response = await db.rpc("cleanma_standalone_portal_" + action, data);
  if (response.error) throw response.error;
  return response.data as T;
}
export function OwnerPortalVisitPhotos({companyId,visits}: {companyId: string; visits: Row[]}) {
  const complete = visits.filter(visit => visit.status === "completed");
  const [selected,setSelected] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const current = useQuery({
    queryKey:["owner-portal-photo-pairs",companyId],enabled:!!complete.length,
    queryFn:()=>rpc<string[]>("owner_photo_pairs"),
  });
  if (!complete.length) return null;
  const isPublished = !!current.data?.includes(selected);
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !selected) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const before = fields.get("before");
    const after = fields.get("after");
    if (!(before instanceof File) || !(after instanceof File) || !before.size || !after.size) {
      setMessage("Choose both photos before sharing.");
      return;
    }
    setBusy(true);setMessage("");
    try {
      const before_photo = await prepareClientIssuePhoto(before);
      const after_photo = await prepareClientIssuePhoto(after);
      if (!await rpc<boolean>("publish_photos",{visit:selected,before_photo,after_photo})) throw new Error();
      await current.refetch();
      form.reset();
      setMessage("Before and after photos shared with the customer.");
    } catch { setMessage("Photos could not be shared. Choose two small JPG, PNG or WebP images."); }
    finally { setBusy(false); }
  }
  async function hidePair() {
    if (!selected || busy) return;
    setBusy(true);setMessage("");
    try {
      if (!await rpc<boolean>("remove_photos",{visit:selected})) throw new Error();
      await current.refetch();setMessage("Photos removed from the customer’s portal.");
    } catch { setMessage("Photos could not be removed."); }
    finally { setBusy(false); }
  }
  return <section className="space-y-3 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:p-5" aria-label="Share before and after photos">
    <h3 className="flex items-center gap-2 font-semibold text-slate-950"><Images className="size-5 text-blue-700" aria-hidden="true" /> Before &amp; after photos</h3>
    <p className="text-sm text-slate-600">Choose a completed visit and share two approved photos with that customer. Private Cleaner photos are not shared automatically.</p>
    <label className="block text-sm font-medium">Completed portal visit
      <select className="mt-1 block w-full rounded-xl border bg-white px-3 py-2" value={selected} disabled={busy}
        onChange={event=>{setSelected(event.target.value);setMessage("");}}>
        <option value="">Select a visit</option>
        {complete.map(visit=><option key={visit.id} value={visit.id}>{visit.title} · {time.format(new Date(visit.scheduled_date))}</option>)}
      </select>
    </label>
    {selected && <form key={selected} className="grid gap-3 rounded-xl bg-blue-50/70 p-3 sm:grid-cols-2" onSubmit={event=>void upload(event)}>
      <label className="text-sm font-medium">Before photo<Input type="file" name="before" accept={accepted} required /></label>
      <label className="text-sm font-medium">After photo<Input type="file" name="after" accept={accepted} required /></label>
      <Button type="submit" disabled={busy}>{isPublished?"Replace shared photos":"Share both photos"}</Button>
      {isPublished && <Button type="button" variant="outline" disabled={busy} onClick={()=>void hidePair()}>Remove shared photos</Button>}
    </form>}
    {message && <p className="text-sm" role="status">{message}</p>}
  </section>;
}

export function ClientPortalVisitPhotos({token,visits}:{token:string;visits:Row[]}) {
  const [open,setOpen]=useState("");
  const ids=useQuery({queryKey:["client-portal-photo-pairs",token],queryFn:()=>rpc<string[]|null>("client_photo_pairs",{access_token:token}),refetchInterval:30_000});
  const available=!ids.isError && !!ids.data?.includes(open);
  const pair=useQuery({
    queryKey:["client-portal-photo-pair",token,open], enabled:!!open&&available,
    queryFn:()=>rpc<{before:string;after:string}|null>("read_photos",{access_token:token,visit:open}),gcTime:0,
    refetchInterval:30_000, retry:false,
  });
  const matching=visits.filter(visit=>ids.data?.includes(visit.id));
  if (!matching.length || ids.isError) return null;
  return <section className="space-y-3 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:p-5" aria-label="Before and after photos">
    <h3 className="flex items-center gap-2 font-semibold text-slate-950"><Images className="size-5 text-blue-700" aria-hidden="true" /> Before &amp; after photos</h3>
    <div className="space-y-3">{matching.map(visit=><div key={visit.id} className="rounded-xl border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><p>{visit.title} · {time.format(new Date(visit.scheduled_date))}</p>
        <Button type="button" size="sm" variant="outline" aria-expanded={open===visit.id}
          onClick={()=>setOpen(open===visit.id?"":visit.id)}>{open===visit.id?"Hide comparison":"Compare photos"}</Button></div>
      {open===visit.id && available && !pair.isError && pair.data && <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {(["before","after"] as const).map(stage=><figure key={stage} className="overflow-hidden rounded-xl border bg-slate-50">
          <img className="aspect-[4/3] w-full object-contain" src={"data:image/jpeg;base64,"+pair.data![stage]} alt={stage==="before"?"Before the cleaning":"After the cleaning"} />
          <figcaption className="p-2 text-center text-sm font-medium capitalize">{stage}</figcaption>
        </figure>)}
      </div>}
      {open===visit.id && pair.isPending && <p role="status" className="mt-2 text-sm">Loading photos…</p>}
      {open===visit.id && (pair.isError || pair.data===null) && <p role="status" className="mt-2 text-sm">Photos are no longer available.</p>}
    </div>)}</div>
  </section>;
}
