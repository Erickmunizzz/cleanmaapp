import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Building2, GitCompareArrows, MapPinned, ChartNoAxesCombined } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { type RouteStop, suggestBranchRoute } from "@/lib/branch-route-planning";

type Branch = { id:string; name:string; teams:number; completed:number; attended:number; upcoming:number;
  scheduled_minutes:number; unknown_duration:number };
const box="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6";
const muted="text-sm leading-relaxed text-muted-foreground";
const selector="min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm";
const londonDate=new Intl.DateTimeFormat("sv-SE",{dateStyle:"short",timeZone:"Europe/London"});
const londonTime=new Intl.DateTimeFormat("en-GB",{timeStyle:"short",timeZone:"Europe/London"});
const number=new Intl.NumberFormat("en-GB",{maximumFractionDigits:1});
async function rpc<T>(name:string,args?:Record<string,unknown>){
  const result=await supabase.rpc(name as never,args as never);
  if(result.error)throw new Error(result.error.message);
  return result.data as T;
}

export function BranchControlCentre({companyId}:{companyId:string}){
  const [view,setView]=useState<"overview"|"comparison"|"routes"|"franchise">("overview");
  const [branch,setBranch]=useState("");
  const result=useQuery({queryKey:["cleanma-branch-control",companyId],queryFn:()=>rpc<Branch[]>("cleanma_branch_control_overview"),refetchInterval:60_000,retry:false});
  const rows=Array.isArray(result.data)?result.data:[];
  const selected=rows.some(row=>row.id===branch)?branch:rows[0]?.id??"";
  const totals=rows.reduce((acc,row)=>({upcoming:acc.upcoming+row.upcoming,minutes:acc.minutes+row.scheduled_minutes,
    unknown:acc.unknown+row.unknown_duration,completed:acc.completed+row.completed,attended:acc.attended+row.attended}),
    {upcoming:0,minutes:0,unknown:0,completed:0,attended:0});
  const tabs=[
    ["overview","Overview",ChartNoAxesCombined],["comparison","Compare branches",GitCompareArrows],
    ["routes","Route planning",MapPinned],["franchise","Franchises",Building2],
  ] as const;
  return <section id="branch-control" aria-label="Branch control centre" className={box+" space-y-4 scroll-mt-6"}>
    <header><span className="inline-flex rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">Advanced Multi-branch</span>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">Branch control centre</h2>
      <p className={muted}>See how each branch is doing, plan visits and keep franchise agreements in one place.</p></header>
    <nav aria-label="Control centre views" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {tabs.map(([key,label,Icon])=><Button key={key} type="button" variant={view===key?"default":"outline"} aria-pressed={view===key}
        className="min-h-11 justify-start gap-2 whitespace-normal text-left" onClick={()=>setView(key)}><Icon aria-hidden="true" className="size-4 shrink-0"/>{label}</Button>)}
    </nav>
    {result.isPending?<p role="status" className={muted}>Loading branches…</p>:result.isError?<p role="alert">Could not load branch metrics.</p>
    :!rows.length?<p className="rounded-xl border border-dashed border-input p-4 text-sm">No enabled branches yet. Set up a branch to see activity here.</p>:<>
      {view==="overview"&&<>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {[
            ["Enabled branches",rows.length],["Upcoming visits",totals.upcoming],
            ["Known scheduled hours",number.format(totals.minutes/60)],["Visits marked complete",totals.completed],
          ].map(([label,value])=><div key={label} className="rounded-xl border border-primary/15 bg-primary-soft p-3">
            <p className="text-xs font-medium text-muted-foreground">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums text-foreground sm:text-2xl">{value}</p>
          </div>)}
        </div>
        <p className={muted}>Upcoming: today and the next six UK dates, from now. Completions: the previous seven full UK dates.
          {totals.unknown>0 ? " "+totals.unknown+" upcoming visits have no duration recorded." : ""}</p>
        <p className={muted}>{totals.attended} completed visits have both recorded attendance times. This is not a quality score.</p>
      </>}
      {view==="comparison"&&<div className="space-y-3"><h3 className="font-semibold">Operational comparison</h3>
        <p className={muted}>The same London date windows are applied to each enabled branch. Recorded attendance is shown separately from completion.</p>
        {rows.length===1&&<p className={muted}>Only one branch is enabled. Another enabled branch will appear here when available.</p>}
        <div className="grid gap-3 sm:grid-cols-2">{rows.map(row=><article className="min-w-0 rounded-xl border p-4" key={row.id}>
          <h4 className="break-words font-semibold text-primary">{row.name}</h4>
          <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
            {[
              ["Teams",row.teams],["Upcoming",row.upcoming],["Marked complete",row.completed],["Attendance recorded",row.attended],
              ["Scheduled hours",number.format(row.scheduled_minutes/60)],["Missing duration",row.unknown_duration],
            ].map(([label,value])=><div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="font-semibold tabular-nums">{value}</dd></div>)}
          </dl>
        </article>)}</div>
      </div>}
      {(view==="routes"||view==="franchise")&&<label className="block max-w-sm text-sm font-medium">Working branch
        <select className={selector} value={selected} onChange={e=>setBranch(e.target.value)}>
          {rows.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
        </select></label>}
      {view==="routes"&&selected&&<BranchRoutes key={selected} branch={selected}/>}
      {view==="franchise"&&selected&&<BranchFranchise key={selected} branch={selected}/>}
    </>}
  </section>;
}

function BranchRoutes({branch}:{branch:string}){
  const now=new Date(), max=new Date(now.getTime()+29*86400000);
  const [day,setDay]=useState(londonDate.format(now));
  const [staff,setStaff]=useState("");
  const result=useQuery({queryKey:["cleanma-branch-route",branch,day],enabled:!!day,queryFn:()=>rpc<{over_limit:boolean;stops:RouteStop[]}>("cleanma_branch_route_stops",{target_branch:branch,route_day:day}),retry:false});
  const stops=result.data?.stops??[];
  const cleaners=[...new Map(stops.map(stop=>[stop.staff_id,stop.cleaner])).entries()];
  const chosen=cleaners.some(([id])=>id===staff)?staff:cleaners[0]?.[0];
  const route=suggestBranchRoute(stops.filter(stop=>stop.staff_id===chosen));
  return <div className="space-y-3"><h3 className="font-semibold">Route planning</h3>
    <p className={muted}>Preview a shorter straight-line stop order for a cleaner. It is not a road route, a travel time estimate or a change to bookings. Confirm appointment windows before reordering anything.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-medium">Service date (UK)<Input type="date" min={londonDate.format(now)} max={londonDate.format(max)} value={day}
        onChange={e=>{setDay(e.target.value);setStaff("");}}/></label>
      {!!cleaners.length&&<label className="text-sm font-medium">Cleaner<select className={selector} value={chosen} onChange={e=>setStaff(e.target.value)}>
        {cleaners.map(([id,name])=><option key={id} value={id}>{name}</option>)}
      </select></label>}
    </div>
    {result.isError?<p role="alert">Could not load route stops.</p>:result.isPending&&day?<p role="status">Loading scheduled stops…</p>
      :result.data?.over_limit?<p>Too many stops for this date. Open the branch schedule for details.</p>
      :!route.ordered.length?<p className={muted}>No scheduled stops on this date.</p>
      :<div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border p-3"><h4 className="font-medium">Current rota</h4>
          <ol className="ml-4 list-decimal space-y-2 pt-2 text-sm">{route.ordered.map(stop=><li key={stop.id} className="break-words">
            {londonTime.format(new Date(stop.scheduled_date))} · {stop.customer}: {stop.title}
          </li>)}</ol></div>
        <div className="rounded-xl border border-primary/15 bg-primary-soft p-3"><h4 className="font-medium">Geographic suggestion</h4>
          {route.missing.length?<p className={muted}>{route.missing.length} stops lack site coordinates. No order was suggested.</p>
          :!route.suggested?<p className={muted}>{route.ordered.length<3?"At least three located stops are needed.":"No shorter order was found."}</p>
          :<><p className={muted}>{number.format(route.comparison.baseline)} km → {number.format(route.comparison.estimate)} km estimate</p>
            <ol className="ml-4 list-decimal space-y-2 pt-2 text-sm">{route.suggested.map(stop=><li key={stop.id} className="break-words">{stop.customer}: {stop.title}</li>)}</ol></>}
        </div>
      </div>}
  </div>;
}

type Agreement={operator_name:string;agreement_ref:string;monthly_fee_pence:number|null;royalty_basis_points:number|null;agreement_status:"proposed"|"active"|"ended";effective_from:string};
function BranchFranchise({branch}:{branch:string}){
  const query=useQuery({queryKey:["cleanma-franchise",branch],queryFn:()=>rpc<Agreement|null>("cleanma_branch_franchise_read",{target_branch:branch}),retry:false});
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState("");
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault(); if(busy)return;
    const values=new FormData(event.currentTarget);
    const fee=String(values.get("fee")??"").trim(), royalty=String(values.get("royalty")??"").trim();
    setNotice("");setBusy(true);
    try{
      const saved=await rpc<boolean>("cleanma_branch_franchise_save",{target_branch:branch,
        operator_name:values.get("operator"),agreement_ref:values.get("ref"),
        monthly_fee_pence:fee?Math.round(Number(fee)*100):null,royalty_basis_points:royalty?Math.round(Number(royalty)*100):null,
        agreement_status:values.get("status"),effective_from:values.get("start")});
      if(!saved)throw new Error(); await query.refetch(); setNotice("Agreement saved. No charge was made.");
    }catch{setNotice("Could not save the agreement. Check the entered terms.");}finally{setBusy(false);}
  }
  const row=query.data;
  return <div className="space-y-3"><h3 className="font-semibold">Franchise register</h3>
    <p className={muted}>Record a branch’s operator and agreed GBP fees or royalty rate. This does not invoice, charge or grant a franchisee access.</p>
    {query.isPending?<p role="status">Loading agreement…</p>:query.isError?<p role="alert">Could not read the franchise register.</p>:<form
      key={JSON.stringify(row)} className="grid gap-3 rounded-xl bg-muted/50 p-3 sm:grid-cols-2" onSubmit={e=>void save(e)}>
      <label className="text-sm font-medium">Operator name<Input name="operator" defaultValue={row?.operator_name??""} maxLength={120} required/></label>
      <label className="text-sm font-medium">Agreement reference<Input name="ref" defaultValue={row?.agreement_ref??""} maxLength={120}/></label>
      <label className="text-sm font-medium">Monthly fee (£)<Input name="fee" type="number" step=".01" min="0" max="1000000" defaultValue={row?.monthly_fee_pence!=null?row.monthly_fee_pence/100:""}/></label>
      <label className="text-sm font-medium">Royalty rate (%)<Input name="royalty" type="number" step=".01" min="0" max="100" defaultValue={row?.royalty_basis_points!=null?row.royalty_basis_points/100:""}/></label>
      <label className="text-sm font-medium">Effective from<Input name="start" type="date" defaultValue={row?.effective_from??""} required/></label>
      <label className="text-sm font-medium">Agreement status<select name="status" className={selector} defaultValue={row?.agreement_status??"proposed"}>
        <option value="proposed">Proposed</option><option value="active">Active</option><option value="ended">Ended</option></select></label>
      <Button disabled={busy}>Save agreement</Button>
    </form>}
    {notice&&<p role="status" className={muted}>{notice}</p>}
  </div>;
}
