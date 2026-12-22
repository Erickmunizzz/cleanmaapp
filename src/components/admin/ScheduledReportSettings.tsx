import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type Settings = {enabled:boolean;saved:boolean;recipient:string|null};
type Kind = "portal_monthly" | "branch_weekly";

async function settings(kind:Kind,customer:string|null,enable:boolean|null=null,consent=false,expected:string|null=null){
  const {data,error}=await supabase.rpc("cleanma_report_settings" as never,
    {p_kind:kind,p_customer:customer,p_enable:enable,p_consent:consent,p_expected_recipient:expected} as never);
  if(error) throw error;
  return data as Settings;
}
function ReportOptIn({kind,customer}:{kind:Kind;customer:string|null}){
  const [config,setConfig]=useState<Settings|null>(null);
  const [consent,setConsent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  useEffect(()=>{
    let live=true;
    void settings(kind,customer).then(result=>{if(live)setConfig(result);},()=>{if(live)setNotice("Report delivery settings are unavailable.");});
    return()=>{live=false;};
  },[kind,customer]);
  async function save(enable:boolean){
    setBusy(true);setNotice("");
    try{
      setConfig(await settings(kind,customer,enable,consent,config?.recipient??null));
      setConsent(false);
      setNotice(enable?"Delivery preference saved. This does not send a report now.":"Automatic delivery turned off.");
    }catch{setNotice("The preference could not be saved. Check the recipient and product access.");}
    finally{setBusy(false);}
  }
  const monthly=kind==="portal_monthly";
  return <div className="space-y-2">
    {!config&&!notice&&<p role="status">Loading report delivery settings…</p>}
    {config?.recipient&&<p className="break-all text-sm text-muted-foreground">Recipient: {config.recipient}</p>}
    {config&&!config.recipient&&<p className="text-sm text-muted-foreground">{monthly?"Designate the customer’s portal signer email, have them verify that account, and issue an active portal link first.":"A verified company owner email is required."}</p>}
    {config?.saved&&<Button type="button" variant="outline" disabled={busy} onClick={()=>void save(false)}>Turn off automatic delivery</Button>}
    {config?.recipient&&!config.enabled&&<>
        <label className="flex items-start gap-2 text-sm">
          <input className="mt-1" type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} />
          <span>{monthly?"This customer agreed to receive monthly visit reports at the address shown.":"I want branch activity reports sent weekly to my verified owner email."}</span>
        </label>
        <Button type="button" disabled={!consent||busy} onClick={()=>void save(true)}>Save delivery preference</Button>
      </>}
    {notice&&<p role="status" className="text-sm">{notice}</p>}
  </div>;
}

export function ScheduledReportSettings({customers}:{customers?:{id:string;name:string}[]}){
  const [customer,setCustomer]=useState("");
  const selected=customers?.some(c=>c.id===customer)?customer:"";
  const portal=customers!==undefined;
  return <section className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-6">
    <h3 className="font-semibold">{portal?"Monthly report delivery":"Weekly branch reports"}</h3>
    <p className="text-sm text-muted-foreground">{portal?"Email a PDF of the previous month’s published visits only with the customer’s permission.":"Receive a snapshot of last week’s branch-linked jobs by scheduled date. No staff or customer details are included."} Includes only completed reporting periods, in UK time.</p>
    {portal&&<label className="block space-y-1 text-sm"><span>Report customer</span>
      <select className="block h-10 max-w-full rounded-md border bg-background px-2" value={selected} onChange={e=>setCustomer(e.target.value)}>
        <option value="">Choose a customer</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>}
    {(!portal||selected)&&<ReportOptIn key={selected||"weekly"} kind={portal?"portal_monthly":"branch_weekly"} customer={selected||null} />}
  </section>;
}
