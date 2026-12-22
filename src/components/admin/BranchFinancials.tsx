import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { BarChart3, CheckCircle2, ChevronDown, ClipboardList, Goal, Plus } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  formatGBP, formatLabour, formatMargin, londonDate, moneyInput, parseGBP, parseMarginTarget, progressPercent, reviewStatus,
  type BranchFinanceEntry, type BranchFinanceMonth, type EntryKind,
} from "@/lib/branch-financials";

const pageSize=30;
const control="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 outline-none focus-visible:border-blue-700 focus-visible:ring-2 focus-visible:ring-blue-200";
const box="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5";
const subtitle="text-sm leading-relaxed text-slate-600";
const action="min-h-10 rounded-lg";
const entryNames: Record<EntryKind,string>={revenue:"Revenue",labour:"Labour",expense:"Other cost"};
type FinanceArgs = Record<string,string|number|boolean|null>;

async function financeRPC<T>(name: string, args: FinanceArgs) {
  const { data,error }=await supabase.rpc(name as never,args as never);
  if(error) throw error;
  return data as T;
}

function Badge({row}:{row:BranchFinanceMonth}) {
  return <span className={"inline-flex w-fit rounded-full px-2.5 py-1 text-xs font-semibold "+
    (row.reviewed_at ? "bg-emerald-100 text-emerald-900" : row.entry_count ? "bg-amber-100 text-amber-950" : "bg-slate-100 text-slate-700")}>
    {reviewStatus(row)}
  </span>;
}

function Reading({name,value,detail,children}:{name:string;value:string;detail?:string;children?:ReactNode}) {
  return <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3">
    <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">{name}</p>
    <p className="mt-1.5 break-words text-xl font-bold tabular-nums text-slate-950">{value}</p>
    {detail && <p className="mt-1 text-xs leading-relaxed text-slate-600">{detail}</p>}
    {children}
  </div>;
}
function PlanReading({label,target,actual,hasActual}:{label:string;target:string|null;actual:string;hasActual:boolean}) {
  const percent=hasActual ? progressPercent(actual,target) : null;
  return <div className="min-w-0">
    <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
      <span className="font-medium text-slate-700">{label}</span>
      <span className="font-semibold tabular-nums text-slate-950">{target!==null?formatGBP(target):"Not set"}</span>
    </p>
    {percent!==null&&<div className="mt-2 h-1.5 overflow-hidden rounded-full bg-blue-100" aria-hidden="true">
      <div className="h-full rounded-full bg-blue-700" style={{width:percent+"%"}} />
    </div>}
    {target!==null&&hasActual&&<p className="mt-1 text-xs text-slate-600">{formatGBP(actual)} recorded</p>}
  </div>;
}

export function BranchFinancials({ companyId }: { companyId: string }) {
  const today=londonDate();
  const [month,setMonth]=useState(()=>today.slice(0,7));
  const [branchId,setBranchId]=useState("");
  const [page,setPage]=useState(0);
  const cache=useQueryClient();
  const key=useMemo(()=>["branch-financials",companyId,month] as const,[companyId,month]);
  const overview=useQuery({queryKey:[...key,"overview"],queryFn:()=>financeRPC<BranchFinanceMonth[]>("cleanma_branch_financial_overview",{p_month:month+"-01"})});
  const rows=overview.data??[];
  const row=rows.find(r=>r.branch_id===branchId)??rows[0];
  const entries=useQuery({
    queryKey:[...key,"ledger",row?.branch_id,page],enabled:!!row,
    queryFn:()=>{
      if(!row) throw new Error("Choose an active branch.");
      return financeRPC<BranchFinanceEntry[]>("cleanma_branch_financial_entries",{p_branch:row.branch_id,p_month:month+"-01",p_offset:page*pageSize});
    },
  });
  const [pending,setPending]=useState(false);
  const [notice,setNotice]=useState<{error:boolean;message:string}|null>(null);
  const inFlight=useRef(false);
  async function save(name:string,args:FinanceArgs,success:string) {
    if(inFlight.current) return false;
    inFlight.current=true;setPending(true);setNotice(null);
    try{
      const result=await financeRPC<unknown>(name,args);
      if(name==="cleanma_branch_financial_void"&&result===false) throw new Error("Entry was not found");
      await cache.invalidateQueries({queryKey:key});
      setNotice({error:false,message:success});
      return true;
    }catch{
      setNotice({error:true,message:"This change could not be saved. Check it and try again."});
      return false;
    }finally{inFlight.current=false;setPending(false);}
  }
  function selectBranch(id: string) {
    setBranchId(id);setPage(0);setNotice(null);
  }
  return <section aria-labelledby="branch-financials-title" className="space-y-4 rounded-3xl border border-blue-100 bg-[#f3f7ff] p-3 text-slate-950 sm:p-5">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-blue-900"><BarChart3 className="size-4" aria-hidden="true" /> Owner only</p>
        <h3 id="branch-financials-title" className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">Branch financials</h3>
        <p className={"mt-1 max-w-2xl "+subtitle}>Compare recorded GBP revenue, labour and other costs. Monthly budgets and targets never count as actuals.</p>
      </div>
      <label className="grid w-44 max-w-full gap-1 text-sm font-semibold">
        Reporting month
        <input type="month" aria-label="Reporting month" className={control} value={month} min="2000-01" max="2199-12" disabled={pending}
          onChange={e=>{if(/^\d{4}-\d{2}$/.test(e.target.value)){setMonth(e.target.value);setPage(0);setNotice(null);}}} />
      </label>
    </header>
    {overview.isPending?<p role="status" className={box}>Loading branch financials…</p>:overview.isError?
      <div className={box}><p role="alert">Branch financials could not load.</p><Button variant="outline" className={"mt-3 "+action} onClick={()=>void overview.refetch()}>Try again</Button></div>
      :!row?<p className={box}>Add an active branch before recording its financials.</p>:<>
        <div className={box}>
          <h4 className="font-semibold">Compare branches</h4>
          <p className={"mt-1 "+subtitle}>Choose a branch to see its budget, targets and entries. Net and margin appear only after the records are reviewed.</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map(item=><button key={item.branch_id} type="button" aria-pressed={item.branch_id===row.branch_id} disabled={pending}
              className={"min-w-0 rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 "+
                (item.branch_id===row.branch_id?"border-blue-600 bg-blue-50":"border-slate-200 bg-white hover:border-blue-400")}
              onClick={()=>selectBranch(item.branch_id)}>
              <span className="block break-words font-semibold">{item.branch_name}</span>
              <span className="mt-1 block"><Badge row={item}/></span>
              <span className="mt-2 block break-words text-xs leading-relaxed text-slate-700">
                Revenue <strong>{item.revenue_count||item.reviewed_at?formatGBP(item.revenue_pence):"—"}</strong>
                {" · "} Costs <strong>{item.labour_count||item.expense_count||item.reviewed_at?formatGBP(item.cost_pence):"—"}</strong>
              </span>
              <span className="mt-1 block break-words text-xs text-slate-700">Net <strong>{formatGBP(item.net_pence)}</strong> · Margin <strong>{formatMargin(item.margin_bps)}</strong></span>
            </button>)}
          </div>
        </div>
        <div role="region" className={box} aria-label={"Financial overview for "+row.branch_name}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="break-words text-lg font-bold">{row.branch_name}</h4><Badge row={row}/>
          </div>
          <p className={"mt-1 "+subtitle}>Enter revenue, actual labour time and its hourly cost, and other non-labour costs. No figures are imported from schedules, payroll or Stripe.</p>
          <div className="mt-4 grid grid-cols-1 gap-2 min-[390px]:grid-cols-2 xl:grid-cols-4">
            <Reading name="Recorded revenue" value={row.revenue_count||row.reviewed_at?formatGBP(row.revenue_pence):"—"} />
            <Reading name="Recorded costs" value={row.labour_count||row.expense_count||row.reviewed_at?formatGBP(row.cost_pence):"—"}
              detail={"Labour "+(row.labour_count||row.reviewed_at?formatGBP(row.labour_pence):"—")+" · Other "+(row.expense_count||row.reviewed_at?formatGBP(row.expense_pence):"—")} />
            <Reading name="Recorded net" value={formatGBP(row.net_pence)}
              detail={row.reviewed_at?"Revenue less recorded costs.":"Review actuals to calculate net."}/>
            <Reading name="Recorded margin" value={formatMargin(row.margin_bps)}
              detail={row.reviewed_at?(BigInt(row.revenue_pence)>0n?"Net divided by revenue.":"Not applicable with no revenue."):"Review actuals to calculate margin."}/>
          </div>
          <div className="mt-4 grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-3">
            <PlanReading label="Monthly cost budget" target={row.cost_budget_pence} actual={row.cost_pence} hasActual={!!(row.labour_count||row.expense_count||row.reviewed_at)}/>
            <PlanReading label="Monthly revenue target" target={row.revenue_target_pence} actual={row.revenue_pence} hasActual={!!(row.revenue_count||row.reviewed_at)}/>
            <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm"><span className="font-medium text-slate-700">Margin target</span><strong>{row.margin_target_bps!==null?formatMargin(row.margin_target_bps):"Not set"}</strong></p>
          </div>
        </div>

        {notice&&<p role={notice.error?"alert":"status"} className={"rounded-xl border p-3 text-sm "+(notice.error?"border-red-200 bg-red-50 text-red-900":"border-emerald-200 bg-emerald-50 text-emerald-950")}>{notice.message}</p>}
        <div className="grid items-start gap-3 lg:grid-cols-2">
          <RecordEntry key={row.branch_id+month} branch={row.branch_id} month={month} today={today} disabled={pending} save={save}/>
          <SavePlan key={row.branch_id+month+"-plan"} row={row} month={month} disabled={pending} save={save}/>
        </div>
        <ReviewActuals key={row.branch_id+month+"-review"} row={row} month={month} today={today} disabled={pending} save={save}/>
        <Ledger rows={entries.data??[]} loading={entries.isPending} failed={entries.isError} onRetry={()=>void entries.refetch()}
          branch={row.branch_id} page={page} count={row.entry_count} onPage={setPage} disabled={pending||entries.isFetching} save={save}/>
      </>}
  </section>;
}

type Save = (name:string,args:FinanceArgs,success:string)=>Promise<boolean>;

function Panel({title,icon,children}:{title:string;icon:ReactNode;children:ReactNode}) {
  return <details className={box}>
    <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 font-semibold text-blue-950 [&::-webkit-details-marker]:hidden">
      {icon}<span className="flex-1">{title}</span><ChevronDown className="size-4" aria-hidden="true"/>
    </summary>
    <div className="mt-3">{children}</div>
  </details>;
}
function inputValue(data:FormData,name:string) { return String(data.get(name)??""); }
function Field({name,label,children}:{name:string;label:string;children:ReactNode}) {
  return <label htmlFor={name} className="grid min-w-0 gap-1 text-sm font-medium text-slate-800">{label}{children}</label>;
}
function RecordEntry({branch,month,today,disabled,save}:{branch:string;month:string;today:string;disabled:boolean;save:Save}) {
  const [kind,setKind]=useState<EntryKind>("revenue");
  const [error,setError]=useState("");
  const token=useRef<{signature:string;id:string}|null>(null);
  const future=month>today.slice(0,7);
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();setError("");
    const form=e.currentTarget;
    const values=new FormData(form);
    try{
      const date=inputValue(values,"date"), note=inputValue(values,"note").trim();
      if(!date.startsWith(month+"-")||date>today||!note)throw new Error("Enter a title and an actual date in the selected month.");
      let amount:number|null=null,rate:number|null=null,minutes:number|null=null;
      if(kind==="labour"){
        const hours=Number(inputValue(values,"hours")),minutePart=Number(inputValue(values,"minutes")||"0");
        if(!Number.isInteger(hours)||hours<0||!Number.isInteger(minutePart)||minutePart<0||minutePart>59)
          throw new Error("Enter whole hours and 0–59 additional minutes.");
        minutes=hours*60+minutePart;rate=parseGBP(inputValue(values,"rate"),1000000n);
        if(minutes<1||minutes>100000||!rate||Math.round(minutes*rate/60)<1)throw new Error("Enter positive labour time and hourly cost.");
      }else{
        amount=parseGBP(inputValue(values,"amount"));
        if(!amount)throw new Error("Enter a positive amount in GBP.");
      }
      const payload={p_branch:branch,p_date:date,p_kind:kind,p_note:note,p_direct_pence:amount,p_labour_minutes:minutes,p_hourly_rate_pence:rate};
      const signature=JSON.stringify(payload);
      if(token.current?.signature!==signature)token.current={signature,id:crypto.randomUUID()};
      if(await save("cleanma_branch_financial_record",{...payload,p_entry:token.current.id},"Recorded entry saved.")){
        token.current=null;form.reset();
      }
    }catch(e){setError(e instanceof Error?e.message:"Enter valid recorded figures.");}
  }
  return <Panel title="Record actual revenue or cost" icon={<Plus className="size-4" aria-hidden="true"/>}>
    {future?<p className={subtitle}>You can plan future months, but actuals can only be recorded for a date that has already occurred.</p>:<form className="grid gap-3" onSubmit={submit}>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field name="branch-finance-kind" label="Entry type"><select id="branch-finance-kind" className={control} value={kind} onChange={e=>{setKind(e.target.value as EntryKind);setError("");}}>
          <option value="revenue">Revenue</option><option value="labour">Labour cost</option><option value="expense">Other cost</option>
        </select></Field>
        <Field name="branch-finance-date" label="Date"><input required id="branch-finance-date" name="date" type="date" className={control}
          defaultValue={month===today.slice(0,7)?today:month+"-01"} min={month+"-01"} max={today}/></Field>
      </div>
      <Field name="branch-finance-note" label="Description"><input required id="branch-finance-note" name="note" maxLength={160} className={control} placeholder="e.g. Weekly office cleaning"/></Field>
      {kind==="labour"?<>
        <div className="grid gap-2 sm:grid-cols-2">
          <Field name="branch-finance-hours" label="Hours worked"><input required id="branch-finance-hours" name="hours" type="number" min="0" max="1666" defaultValue="0" step="1" className={control}/></Field>
          <Field name="branch-finance-minutes" label="Extra minutes"><input id="branch-finance-minutes" name="minutes" type="number" min="0" max="59" step="1" className={control}/></Field>
        </div>
        <Field name="branch-finance-rate" label="Actual hourly labour cost (£)"><input required id="branch-finance-rate" name="rate" inputMode="decimal" className={control} placeholder="0.00"/></Field>
      </>:<Field name="branch-finance-amount" label="Actual amount (£)"><input required id="branch-finance-amount" name="amount" inputMode="decimal" className={control} placeholder="0.00"/></Field>}
      {error&&<p role="alert" className="text-sm text-red-900">{error}</p>}
      <Button disabled={disabled} className={action} type="submit">Save recorded entry</Button>
    </form>}
  </Panel>;
}
function SavePlan({row,month,disabled,save}:{row:BranchFinanceMonth;month:string;disabled:boolean;save:Save}) {
  const [error,setError]=useState("");
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setError("");
    const d=new FormData(e.currentTarget);
    try{
      await save("cleanma_branch_financial_plan",{
        p_branch:row.branch_id,p_month:month+"-01",p_cost_budget_pence:parseGBP(inputValue(d,"cost")),
        p_revenue_target_pence:parseGBP(inputValue(d,"revenue")),p_margin_target_bps:parseMarginTarget(inputValue(d,"margin")),
      },"Monthly plan saved.");
    }catch(e){setError(e instanceof Error?e.message:"Enter valid GB pound or percentage values.");}
  }
  return <Panel title="Set monthly budget and targets" icon={<Goal className="size-4" aria-hidden="true"/>}>
    <form onSubmit={submit} className="grid gap-3">
      <p className={subtitle}>These are planned figures. Leave a field empty to remove that target.</p>
      <Field name="branch-finance-cost-budget" label="Total monthly cost budget (£)"><input id="branch-finance-cost-budget" name="cost" inputMode="decimal" defaultValue={moneyInput(row.cost_budget_pence)} className={control}/></Field>
      <Field name="branch-finance-revenue-target" label="Monthly revenue target (£)"><input id="branch-finance-revenue-target" name="revenue" inputMode="decimal" defaultValue={moneyInput(row.revenue_target_pence)} className={control}/></Field>
      <Field name="branch-finance-margin-target" label="Margin target (%)"><input id="branch-finance-margin-target" name="margin" inputMode="decimal" defaultValue={moneyInput(row.margin_target_bps)} className={control}/></Field>
      {error&&<p role="alert" className="text-sm text-red-900">{error}</p>}
      <Button disabled={disabled} className={action} type="submit">Save monthly plan</Button>
    </form>
  </Panel>;
}
function ReviewActuals({row,month,today,disabled,save}:{row:BranchFinanceMonth;month:string;today:string;disabled:boolean;save:Save}) {
  const [confirmed,setConfirmed]=useState(false);
  const future=month>today.slice(0,7);
  async function change(complete:boolean) {
    if(complete&&!confirmed)return;
    if(await save("cleanma_branch_financial_review",{p_branch:row.branch_id,p_month:month+"-01",p_complete:complete},complete?"Actuals reviewed. Net and margin are now available.":"Review reopened."))setConfirmed(false);
  }
  return <div className={box}>
    <h4 className="flex items-center gap-2 font-semibold"><CheckCircle2 className="size-4 text-blue-800" aria-hidden="true"/> Review recorded actuals</h4>
    <p className={"mt-1 "+subtitle}>Only mark actuals reviewed after checking all revenue and costs, including any category that genuinely has no entries. Adding or removing an entry reopens the review.</p>
    {row.reviewed_at ? <Button variant="outline" className={"mt-3 "+action} disabled={disabled} onClick={()=>void change(false)}>Reopen review</Button>
    :future?<p className={"mt-2 "+subtitle}>Future months can be planned, not reviewed as actuals.</p>:<>
      <label className="mt-3 flex items-start gap-2 text-sm text-slate-800">
        <input type="checkbox" className="mt-0.5 size-4 accent-blue-700" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} />
        I have checked that all actual revenue and costs for this branch and month are recorded.
      </label>
      <Button variant="outline" className={"mt-3 "+action} disabled={disabled||!confirmed} onClick={()=>void change(true)}>Mark actuals reviewed</Button>
    </>}
  </div>;
}
function Ledger({rows,loading,failed,onRetry,branch,page,count,onPage,disabled,save}:{
  rows:BranchFinanceEntry[];loading:boolean;failed:boolean;onRetry:()=>void;branch:string;page:number;
  count:number;onPage:(page:number)=>void;disabled:boolean;save:Save;
}) {
  const [voidId,setVoidId]=useState("");
  return <div className={box}>
    <h4 className="flex items-center gap-2 font-semibold"><ClipboardList className="size-4 text-blue-800" aria-hidden="true"/> Recorded entries</h4>
    {loading?<p role="status" className={"mt-2 "+subtitle}>Loading entries…</p>:failed?<div className="mt-2"><p role="alert">Entries could not load.</p>
      <Button variant="outline" className={"mt-2 "+action} onClick={onRetry}>Try again</Button></div>
      :!rows.length?<p className={"mt-2 "+subtitle}>No recorded entries on this page.</p>:<ul className="mt-3 divide-y divide-slate-200">
      {rows.map(e=><li key={e.id} className="flex flex-wrap justify-between gap-2 py-3">
        <div className="min-w-0">
          <p className="break-words font-semibold">{e.note}</p>
          <p className={subtitle}>{e.entry_date} · {entryNames[e.kind]}{e.kind==="labour"&&e.labour_minutes!==null?
            " · "+formatLabour(e.labour_minutes)+" × "+formatGBP(e.hourly_rate_pence)+"/hr":""}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <strong className="tabular-nums">{formatGBP(e.amount_pence)}</strong>
          {voidId===e.id?<><Button size="sm" variant="destructive" disabled={disabled} onClick={async()=>{
            if(await save("cleanma_branch_financial_void",{p_branch:branch,p_entry:e.id},"Entry removed from actuals.")){
              setVoidId("");if(rows.length===1&&page>0)onPage(page-1);
            }
          }}>Confirm removal</Button><Button size="sm" variant="ghost" onClick={()=>setVoidId("")}>Keep entry</Button></>:
            <Button size="sm" variant="ghost" disabled={disabled} onClick={()=>setVoidId(e.id)} aria-label={"Remove "+e.note}>Remove</Button>}
        </div>
      </li>)}
    </ul>}
    {(page>0||count>(page+1)*pageSize)&&<div className="mt-3 flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" disabled={disabled||page===0} onClick={()=>{setVoidId("");onPage(page-1);}}>Previous</Button>
      <span className={subtitle}>Page {page+1}</span>
      <Button variant="outline" size="sm" disabled={disabled||count<=(page+1)*pageSize} onClick={()=>{setVoidId("");onPage(page+1);}}>Next</Button>
    </div>}
  </div>;
}
